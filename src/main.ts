import { SoundEngine } from './audio/sfx';
import {
  createDefaultSaveData,
  createGameState,
  equipItem,
  getNearestInteractable,
  sellItem,
  startNewRun,
  stepGame,
  triggerInteract,
} from './game/engine';
import { RARITY_COLORS, type GameMode, type TouchControlsMode } from './game/types';
import { InputController } from './input/controller';
import { KeyboardMouseInput } from './input/keyboardMouse';
import { TouchControls } from './input/touch';
import { CryptRenderer } from './render/renderer';
import { clearSave, loadSave, writeSave } from './storage/save';
import './styles.css';
import { HudUI } from './ui/hud';

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore SW registration failure in unsupported contexts
      });
    });
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;
  const touchRoot = document.getElementById('touch-root') as HTMLElement;
  const modalRoot = document.getElementById('modal-root') as HTMLElement;

  const initialSave = loadSave();
  let state = createGameState(initialSave);
  let previousModeBeforeOverlay: GameMode = 'playing';

  const sfx = new SoundEngine(state.settings.muted);
  const renderer = new CryptRenderer(canvas);
  renderer.initMap(state.map);

  const resize = () => renderer.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener('resize', resize);

  const persist = () => {
    writeSave(state);
  };

  let pendingQuickSkill = false;
  let pendingQuickDash = false;
  let pendingQuickPotion = false;

  const touch = new TouchControls(touchRoot, {
    onFirstGesture: () => sfx.unlock(),
  });
  touch.setMode(state.settings.touchControlsMode, false);

  const toggleInventory = () => {
    if (state.mode === 'title' || state.mode === 'defeat') return;
    if (state.mode === 'inventory') {
      state.mode = previousModeBeforeOverlay;
    } else {
      previousModeBeforeOverlay = state.mode === 'paused' ? 'playing' : state.mode;
      state.mode = 'inventory';
      kb.clearHeld();
    }
    touch.refreshVisibility(state.mode === 'playing' || state.mode === 'victory');
  };

  const togglePause = () => {
    if (state.mode === 'title' || state.mode === 'defeat') return;
    if (state.mode === 'inventory') {
      state.mode = previousModeBeforeOverlay;
    } else if (state.mode === 'paused') {
      state.mode = previousModeBeforeOverlay;
    } else {
      previousModeBeforeOverlay = state.mode;
      state.mode = 'paused';
      kb.clearHeld();
    }
    touch.refreshVisibility(state.mode === 'playing' || state.mode === 'victory');
  };

  const kb = new KeyboardMouseInput(canvas, {
    onFirstGesture: () => sfx.unlock(),
    onToggleInventory: toggleInventory,
    onTogglePause: togglePause,
    onCanvasInteract: (wx, wy) => {
      if (state.mode === 'playing' || state.mode === 'victory') {
        triggerInteract(state, { x: wx, y: wy });
      }
    },
    screenToWorld: (cx, cy) => renderer.screenToWorld(cx, cy),
  });

  const inputController = new InputController(kb, touch);

  const hud = new HudUI(hudRoot, modalRoot, {
    onStartRun: () => {
      sfx.unlock();
      startNewRun(state);
      touch.setMode(state.settings.touchControlsMode, true);
      persist();
    },
    onToggleInventory: () => {
      sfx.unlock();
      toggleInventory();
    },
    onTogglePause: () => {
      sfx.unlock();
      togglePause();
    },
    onToggleMute: () => {
      sfx.unlock();
      state.settings.muted = !state.settings.muted;
      sfx.setMuted(state.settings.muted);
      persist();
      hud.forceRefreshModal(state);
    },
    onEquipItem: (itemId) => {
      sfx.unlock();
      equipItem(state, itemId);
      hud.forceRefreshModal(state);
    },
    onSellItem: (itemId) => {
      sfx.unlock();
      sellItem(state, itemId);
      hud.forceRefreshModal(state);
    },
    onSetTouchMode: (mode: TouchControlsMode) => {
      state.settings.touchControlsMode = mode;
      touch.setMode(mode, state.mode === 'playing' || state.mode === 'victory');
      persist();
      hud.forceRefreshModal(state);
    },
    onResetSave: () => {
      clearSave();
      state = createGameState(createDefaultSaveData());
      sfx.setMuted(state.settings.muted);
      touch.setMode(state.settings.touchControlsMode, false);
      renderer.initMap(state.map);
      hud.forceRefreshModal(state);
    },
    onQuickAction: (action) => {
      sfx.unlock();
      if (action === 'skill') pendingQuickSkill = true;
      else if (action === 'dash') pendingQuickDash = true;
      else if (action === 'potion') pendingQuickPotion = true;
      else if (action === 'interact') triggerInteract(state);
    },
  });

  // Unlock audio on first pointer interaction anywhere
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // Auto-save safely when leaving / hiding tab (important on iOS Safari PWA)
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      persist();
    }
  });
  window.addEventListener('pagehide', () => persist());

  registerServiceWorker();

  let lastFrame = performance.now();

  const frame = (now: number) => {
    const rawDt = (now - lastFrame) / 1000;
    lastFrame = now;

    const input = inputController.sample();
    if (pendingQuickSkill) {
      input.skillPressed = true;
      pendingQuickSkill = false;
    }
    if (pendingQuickDash) {
      input.dashPressed = true;
      pendingQuickDash = false;
    }
    if (pendingQuickPotion) {
      input.potionPressed = true;
      pendingQuickPotion = false;
    }

    stepGame(state, input, rawDt);

    // Process emitted game events for audio & persistence
    if (state.events.length > 0) {
      let shouldSave = false;
      for (const evt of state.events) {
        if (evt.type === 'save_needed') {
          shouldSave = true;
        } else {
          sfx.play(evt.type);
        }
      }
      state.events.length = 0;
      if (shouldSave) persist();
    }

    const playingOrVictory = state.mode === 'playing' || state.mode === 'victory';
    touch.refreshVisibility(playingOrVictory);

    const nearby = playingOrVictory ? getNearestInteractable(state, 42) : null;
    touch.updateHud(
      state.hero.skillCooldown,
      state.hero.skillMaxCooldown,
      state.hero.resource,
      state.hero.dashCooldown,
      state.hero.dashMaxCooldown,
      state.hero.potions,
      nearby
    );

    hud.update(
      state,
      nearby?.label ?? null,
      nearby?.rarity ? RARITY_COLORS[nearby.rarity] : null,
      touch.isVisible()
    );

    renderer.render(state);
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
