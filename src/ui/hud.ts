import { isBossKind, REROLL_ENCHANT_COST } from '../game/engine';
import {
  canAffordOffer,
  canApplyEnchantment,
  ENCHANTMENTS,
  formatEnchantment,
  generateEnchantOffers,
  getMaxEnchantSlots,
} from '../game/enchantments';
import { compareItems, formatCritPercent, WEAPON_PROFILES } from '../game/stats';
import {
  OFFHAND_TYPE_LABELS,
  RARITY_COLORS,
  RARITY_LABELS,
  SLOT_LABELS,
  WEAPON_TYPE_LABELS,
  type EquipSlot,
  type GameState,
  type HeroClass,
  type InventoryTab,
  type Item,
  type TouchControlsMode,
  type WorldId,
} from '../game/types';
import { getNextWorldId, WORLD_CONFIGS, WORLD_ORDER } from '../game/worlds';
import { getSpriteSheet } from '../render/sprites';

export interface HudCallbacks {
  onStartRun: () => void;
  onAdvanceFloor: () => void;
  onSelectClass: (heroClass: HeroClass) => void;
  onSelectWorld: (worldId: WorldId) => void;
  onToggleInventory: (tab?: InventoryTab) => void;
  onSwitchInventoryTab: (tab: InventoryTab) => void;
  onTogglePause: () => void;
  onReturnToTitle: () => void;
  onToggleMute: () => void;
  onEquipItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onEnchantItem: (itemId: string, tierIndex: 0 | 1 | 2) => void;
  onRerollEnchants: () => void;
  onSetTouchMode: (mode: TouchControlsMode) => void;
  onResetSave: () => void;
  onQuickAction: (action: 'skill' | 'dash' | 'potion' | 'interact') => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class HudUI {
  private hudRoot: HTMLElement;
  private modalRoot: HTMLElement;
  private cb: HudCallbacks;
  private sprites = getSpriteSheet();
  private iconUrls: {
    weapon: Record<string, string>;
    offhand: Record<string, string>;
    armor: string;
    ring: string;
    knight: string;
    archer: string;
  };

  private selectedItemId: string | null = null;
  private enchantTargetId: string | null = null;
  private confirmReset = false;
  private lastModalKey = '';

  // Cached HUD element refs
  private hudWorldEl!: HTMLElement;
  private hudGoldEl!: HTMLElement;
  private hudEssEl!: HTMLElement;
  private hudLevelEl!: HTMLElement;
  private hudBagCountEl!: HTMLElement;
  private hudMuteBtn!: HTMLButtonElement;
  private bossBarWrap!: HTMLElement;
  private bossFillEl!: HTMLElement;
  private bossHpTextEl!: HTMLElement;
  private bossNameEl!: HTMLElement;
  private hpFillEl!: HTMLElement;
  private hpTextEl!: HTMLElement;
  private resFillEl!: HTMLElement;
  private resTextEl!: HTMLElement;
  private xpFillEl!: HTMLElement;
  private skillSlotEl!: HTMLElement;
  private skillSlotCdEl!: HTMLElement;
  private skillSlotKeyEl!: HTMLElement;
  private dashSlotCdEl!: HTMLElement;
  private potionSlotCountEl!: HTMLElement;
  private bannerEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private interactPromptEl!: HTMLElement;
  private portalBarEl!: HTMLElement;
  private portalTitleEl!: HTMLElement;
  private portalSubEl!: HTMLElement;
  private portalBtnEl!: HTMLButtonElement;
  private hudBarTop!: HTMLElement;
  private hudBottom!: HTMLElement;

  constructor(hudRoot: HTMLElement, modalRoot: HTMLElement, cb: HudCallbacks) {
    this.hudRoot = hudRoot;
    this.modalRoot = modalRoot;
    this.cb = cb;

    this.iconUrls = {
      weapon: {
        sword: this.sprites.icons.weapon.sword.toDataURL(),
        axe: this.sprites.icons.weapon.axe.toDataURL(),
        daggers: this.sprites.icons.weapon.daggers.toDataURL(),
        mace: this.sprites.icons.weapon.mace.toDataURL(),
        bow: this.sprites.icons.weapon.bow.toDataURL(),
        crossbow: this.sprites.icons.weapon.crossbow.toDataURL(),
      },
      offhand: {
        shield: this.sprites.icons.offhand.shield.toDataURL(),
        quiver: this.sprites.icons.offhand.quiver.toDataURL(),
      },
      armor: this.sprites.icons.armor.toDataURL(),
      ring: this.sprites.icons.ring.toDataURL(),
      knight: this.sprites.hero.knight.idle.toDataURL(),
      archer: this.sprites.hero.archer.idle.toDataURL(),
    };

    this.buildStaticHud();
  }

  private getItemIconUrl(item: Item): string {
    if (item.slot === 'weapon') return this.iconUrls.weapon[item.weaponType ?? 'sword'];
    if (item.slot === 'offhand') return this.iconUrls.offhand[item.offhandType ?? 'shield'];
    if (item.slot === 'armor') return this.iconUrls.armor;
    return this.iconUrls.ring;
  }

  private buildStaticHud(): void {
    this.hudRoot.innerHTML = `
      <header class="hud-top" id="hud-top">
        <div class="hud-stats-group">
          <div class="hud-pill" id="hud-world">Catacombes • 1/3</div>
          <div class="hud-pill hud-gold"><span class="coin-dot"></span><span id="hud-gold">0</span></div>
          <div class="hud-pill hud-ess" title="Essences d'Âme (pour enchanter)"><span class="ess-dot"></span><span id="hud-ess">0</span></div>
          <div class="hud-pill hud-lvl">Niv. <span id="hud-level">1</span></div>
        </div>
        <div class="hud-btns-group">
          <button type="button" class="hud-icon-btn" id="hud-btn-mute" title="Son" aria-label="Activer ou couper le son">♪</button>
          <button type="button" class="hud-icon-btn hud-bag-btn" id="hud-btn-bag" title="Sac & Enchantement (I)" aria-label="Ouvrir l'inventaire">
            <span>Sac</span>
            <span class="bag-count" id="hud-bag-count">0</span>
          </button>
          <button type="button" class="hud-icon-btn" id="hud-btn-pause" title="Pause (Échap)" aria-label="Pause et paramètres">☰</button>
        </div>
      </header>

      <div class="boss-bar-wrap" id="boss-bar-wrap" hidden>
        <div class="boss-name" id="boss-name"></div>
        <div class="boss-track">
          <div class="boss-fill" id="boss-fill"></div>
          <span class="boss-hp-text" id="boss-hp-text"></span>
        </div>
      </div>

      <div class="wave-banner" id="wave-banner" hidden></div>
      <div class="toast-banner" id="toast-banner" hidden></div>

      <div class="victory-bar" id="portal-bar" hidden>
        <div class="victory-title" id="portal-title">Étage sécurisé !</div>
        <div class="victory-sub" id="portal-sub">Récupérez votre butin ou enchantez à l'Autel.</div>
        <button type="button" class="btn-gothic btn-primary" id="btn-advance-floor">Descendre</button>
      </div>

      <button type="button" class="interact-prompt" id="interact-prompt" hidden></button>

      <footer class="hud-bottom" id="hud-bottom">
        <div class="orb orb-hp" aria-label="Points de vie">
          <div class="orb-liquid orb-liquid-hp" id="hp-fill"></div>
          <div class="orb-glass"></div>
          <div class="orb-value" id="hp-text">128/128</div>
          <span class="orb-label">PV</span>
        </div>

        <div class="hud-center-deck">
          <div class="pc-slots">
            <button type="button" class="action-slot" id="slot-skill" title="Compétence spéciale (Espace / Clic droit)">
              <span class="slot-key" id="slot-skill-key">Onde</span>
              <span class="slot-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2z" fill="currentColor" fill-opacity="0.28"/></svg></span>
              <span class="slot-cd" id="slot-skill-cd"></span>
            </button>
            <button type="button" class="action-slot" id="slot-dash" title="Esquive (Shift)">
              <span class="slot-key">Shift</span>
              <span class="slot-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7l5 5-5 5M13 7l5 5-5 5"/></svg></span>
              <span class="slot-cd" id="slot-dash-cd"></span>
            </button>
            <button type="button" class="action-slot" id="slot-potion" title="Potion de vie (Q / H)">
              <span class="slot-key">Q/H</span>
              <span class="slot-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none"><path d="M10 3h4v4l4.5 7.5A4 4 0 0 1 15 20H9a4 4 0 0 1-3.5-5.5L10 7V3z" fill="#c92a2a" stroke="#f2d6b3" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 3h6" stroke="#f2d6b3" stroke-width="1.8" stroke-linecap="round"/><circle cx="10.5" cy="14.5" r="1.2" fill="#ff9f9f"/></svg></span>
              <span class="slot-badge" id="slot-potion-count">3</span>
            </button>
          </div>
          <div class="xp-bar" title="Expérience">
            <div class="xp-fill" id="xp-fill"></div>
          </div>
        </div>

        <div class="orb orb-res" aria-label="Cendre">
          <div class="orb-liquid orb-liquid-res" id="res-fill"></div>
          <div class="orb-glass"></div>
          <div class="orb-value" id="res-text">65</div>
          <span class="orb-label">Cendre</span>
        </div>
      </footer>
    `;

    this.hudBarTop = this.hudRoot.querySelector('#hud-top')!;
    this.hudBottom = this.hudRoot.querySelector('#hud-bottom')!;
    this.hudWorldEl = this.hudRoot.querySelector('#hud-world')!;
    this.hudGoldEl = this.hudRoot.querySelector('#hud-gold')!;
    this.hudEssEl = this.hudRoot.querySelector('#hud-ess')!;
    this.hudLevelEl = this.hudRoot.querySelector('#hud-level')!;
    this.hudBagCountEl = this.hudRoot.querySelector('#hud-bag-count')!;
    this.hudMuteBtn = this.hudRoot.querySelector('#hud-btn-mute')!;
    this.bossBarWrap = this.hudRoot.querySelector('#boss-bar-wrap')!;
    this.bossFillEl = this.hudRoot.querySelector('#boss-fill')!;
    this.bossHpTextEl = this.hudRoot.querySelector('#boss-hp-text')!;
    this.bossNameEl = this.hudRoot.querySelector('#boss-name')!;
    this.hpFillEl = this.hudRoot.querySelector('#hp-fill')!;
    this.hpTextEl = this.hudRoot.querySelector('#hp-text')!;
    this.resFillEl = this.hudRoot.querySelector('#res-fill')!;
    this.resTextEl = this.hudRoot.querySelector('#res-text')!;
    this.xpFillEl = this.hudRoot.querySelector('#xp-fill')!;
    this.skillSlotEl = this.hudRoot.querySelector('#slot-skill')!;
    this.skillSlotCdEl = this.hudRoot.querySelector('#slot-skill-cd')!;
    this.skillSlotKeyEl = this.hudRoot.querySelector('#slot-skill-key')!;
    this.dashSlotCdEl = this.hudRoot.querySelector('#slot-dash-cd')!;
    this.potionSlotCountEl = this.hudRoot.querySelector('#slot-potion-count')!;
    this.bannerEl = this.hudRoot.querySelector('#wave-banner')!;
    this.toastEl = this.hudRoot.querySelector('#toast-banner')!;
    this.interactPromptEl = this.hudRoot.querySelector('#interact-prompt')!;
    this.portalBarEl = this.hudRoot.querySelector('#portal-bar')!;
    this.portalTitleEl = this.hudRoot.querySelector('#portal-title')!;
    this.portalSubEl = this.hudRoot.querySelector('#portal-sub')!;
    this.portalBtnEl = this.hudRoot.querySelector('#btn-advance-floor')!;

    this.hudRoot.querySelector('#hud-btn-bag')!.addEventListener('click', () => this.cb.onToggleInventory());
    this.hudRoot.querySelector('#hud-btn-pause')!.addEventListener('click', () => this.cb.onTogglePause());
    this.hudMuteBtn.addEventListener('click', () => this.cb.onToggleMute());
    this.portalBtnEl.addEventListener('click', () => this.cb.onAdvanceFloor());
    this.hudRoot.querySelector('#slot-skill')!.addEventListener('click', () => this.cb.onQuickAction('skill'));
    this.hudRoot.querySelector('#slot-dash')!.addEventListener('click', () => this.cb.onQuickAction('dash'));
    this.hudRoot.querySelector('#slot-potion')!.addEventListener('click', () => this.cb.onQuickAction('potion'));
    this.interactPromptEl.addEventListener('click', () => this.cb.onQuickAction('interact'));
  }

  public update(state: GameState, interactLabel: string | null, interactRarityColor: string | null, showTouch: boolean): void {
    const inRun =
      state.mode === 'playing' ||
      state.mode === 'floor_clear' ||
      state.mode === 'victory' ||
      state.mode === 'inventory' ||
      state.mode === 'paused';

    this.hudBarTop.style.display = inRun ? 'flex' : 'none';
    this.hudBottom.style.display = inRun ? 'flex' : 'none';
    this.hudBottom.classList.toggle('touch-compact', showTouch);

    if (inRun) {
      const world = WORLD_CONFIGS[state.worldId];
      const boss = state.enemies.find((e) => isBossKind(e.kind));
      const shortWorld = state.worldId === 'catacombs' ? 'Catacombes' : state.worldId === 'swamp' ? 'Marais' : 'Sanctuaire';
      this.hudWorldEl.textContent = boss
        ? `BOSS • ${shortWorld}`
        : `${shortWorld} • Ét. ${state.floor}/3`;
      this.hudWorldEl.classList.toggle('wave-boss', !!boss);
      this.hudGoldEl.textContent = String(state.gold);
      this.hudEssEl.textContent = String(state.essences);
      this.hudLevelEl.textContent = String(state.level);
      this.hudBagCountEl.textContent = `${state.inventory.length}/${state.maxInventorySize}`;
      this.hudMuteBtn.textContent = state.settings.muted ? '✕' : '♪';
      this.hudMuteBtn.classList.toggle('muted', state.settings.muted);

      if (boss && state.mode === 'playing') {
        this.bossBarWrap.hidden = false;
        const phaseTxt = boss.phase === 3 ? ' (Enragé !)' : boss.phase === 2 ? ' (Phase II)' : '';
        this.bossNameEl.textContent = `${boss.name}${phaseTxt}`;
        const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
        this.bossFillEl.style.width = `${pct}%`;
        this.bossHpTextEl.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      } else {
        this.bossBarWrap.hidden = true;
      }

      const hpPct = Math.max(0, Math.min(100, (state.hero.hp / state.hero.stats.maxHp) * 100));
      this.hpFillEl.style.height = `${hpPct}%`;
      this.hpTextEl.textContent = `${Math.max(0, Math.ceil(state.hero.hp))}/${state.hero.stats.maxHp}`;

      const resPct = Math.max(0, Math.min(100, (state.hero.resource / state.hero.maxResource) * 100));
      this.resFillEl.style.height = `${resPct}%`;
      this.resTextEl.textContent = String(Math.floor(state.hero.resource));

      const xpPct = Math.max(0, Math.min(100, (state.xp / state.xpToNext) * 100));
      this.xpFillEl.style.width = `${xpPct}%`;

      this.skillSlotKeyEl.textContent = state.hero.skillName;
      this.skillSlotEl.classList.toggle('ready', state.hero.skillCooldown <= 0 && state.hero.resource >= 30);
      this.skillSlotCdEl.style.height = `${(state.hero.skillCooldown / state.hero.skillMaxCooldown) * 100}%`;
      this.skillSlotCdEl.textContent = state.hero.skillCooldown > 0 ? state.hero.skillCooldown.toFixed(1) : '';

      this.dashSlotCdEl.style.height = `${(state.hero.dashCooldown / state.hero.dashMaxCooldown) * 100}%`;
      this.dashSlotCdEl.textContent = state.hero.dashCooldown > 0 ? state.hero.dashCooldown.toFixed(1) : '';
      this.potionSlotCountEl.textContent = String(state.hero.potions);

      if (state.waveBannerTimer > 0 && state.mode === 'playing') {
        this.bannerEl.hidden = false;
        this.bannerEl.textContent = state.waveBannerText;
      } else {
        this.bannerEl.hidden = true;
      }

      if (state.toastTimer > 0 && state.toastText) {
        this.toastEl.hidden = false;
        this.toastEl.textContent = state.toastText;
      } else {
        this.toastEl.hidden = true;
      }

      if (interactLabel && !showTouch && (state.mode === 'playing' || state.mode === 'floor_clear' || state.mode === 'victory')) {
        this.interactPromptEl.hidden = false;
        this.interactPromptEl.textContent = `[E] ${interactLabel}`;
        this.interactPromptEl.style.borderColor = interactRarityColor ?? '#b48a4e';
      } else {
        this.interactPromptEl.hidden = true;
      }

      if (state.mode === 'floor_clear') {
        this.portalBarEl.hidden = false;
        this.portalTitleEl.textContent = `Étage ${state.floor}/3 sécurisé !`;
        this.portalSubEl.textContent = `Ramassez le butin ou passez à l'Autel avant de descendre.`;
        this.portalBtnEl.textContent = `Descendre (Étage ${state.floor + 1}/3)`;
      } else if (state.mode === 'victory') {
        this.portalBarEl.hidden = false;
        const nextW = getNextWorldId(state.worldId);
        this.portalTitleEl.textContent = `${world.bossName} vaincu !`;
        this.portalSubEl.textContent = nextW
          ? `Le portail vers « ${WORLD_CONFIGS[nextW].name} » est ouvert.`
          : `Vous avez purifié tous les mondes ! Relancez une descente.`;
        this.portalBtnEl.textContent = nextW ? `Vers ${WORLD_CONFIGS[nextW].name}` : 'Nouvelle descente';
      } else {
        this.portalBarEl.hidden = true;
      }
    } else {
      this.bossBarWrap.hidden = true;
      this.bannerEl.hidden = true;
      this.toastEl.hidden = true;
      this.interactPromptEl.hidden = true;
      this.portalBarEl.hidden = true;
    }

    this.syncModal(state);
  }

  public forceRefreshModal(state: GameState): void {
    this.lastModalKey = '';
    this.syncModal(state);
  }

  private syncModal(state: GameState): void {
    const key =
      state.mode === 'inventory'
        ? `inv:${state.inventoryTab}:${this.selectedItemId}:${this.enchantTargetId}:${state.gold}:${state.essences}:${state.enchantSeed}:${state.level}:${state.inventory.map((i) => `${i.id}${i.enchantments.length}`).join(',')}:${['weapon', 'offhand', 'armor', 'ring'].map((s) => { const it = state.equipment[s as EquipSlot]; return it ? `${it.id}${it.enchantments.map((e) => e.level).join('')}` : ''; }).join('|')}`
        : state.mode === 'paused'
          ? `pause:${state.settings.muted}:${state.settings.touchControlsMode}:${this.confirmReset}`
          : state.mode === 'title'
            ? `title:${state.heroClass}:${state.worldId}:${state.level}:${state.worldsCleared.join(',')}`
            : state.mode === 'defeat'
              ? `defeat:${state.runSummary.kills}:${state.runSummary.goldEarned}`
              : 'none';

    if (key === this.lastModalKey) return;
    this.lastModalKey = key;

    if (state.mode === 'title') this.renderTitleModal(state);
    else if (state.mode === 'inventory') this.renderInventoryModal(state);
    else if (state.mode === 'paused') this.renderPauseModal(state);
    else if (state.mode === 'defeat') this.renderDefeatModal(state);
    else {
      this.confirmReset = false;
      this.modalRoot.innerHTML = '';
      this.modalRoot.classList.remove('active');
    }
  }

  private renderTitleModal(state: GameState): void {
    this.modalRoot.classList.add('active');
    const hasProgress = state.level > 1 || state.runsCompleted > 0 || state.totalKills > 0;
    const world = WORLD_CONFIGS[state.worldId];

    this.modalRoot.innerHTML = `
      <div class="title-screen">
        <div class="title-crest">⚔</div>
        <h1 class="game-title">Cinder Crypt</h1>
        <p class="game-subtitle">Édition des Ombres</p>

        <div class="picker-label">Choisissez votre classe</div>
        <div class="class-picker">
          <button type="button" class="picker-card ${state.heroClass === 'knight' ? 'selected' : ''}" data-class="knight">
            <img class="portrait-pixel" src="${this.iconUrls.knight}" alt="Chevalier" />
            <div>
              <strong>Chevalier</strong>
              <span>Mêlée • Bouclier • Onde</span>
            </div>
          </button>
          <button type="button" class="picker-card ${state.heroClass === 'archer' ? 'selected' : ''}" data-class="archer">
            <img class="portrait-pixel" src="${this.iconUrls.archer}" alt="Chasseur" />
            <div>
              <strong>Chasseur</strong>
              <span>Arc • Critique • Salve</span>
            </div>
          </button>
        </div>

        <div class="picker-label">Choisissez le monde</div>
        <div class="world-picker">
          ${WORLD_ORDER.map((wid) => {
            const w = WORLD_CONFIGS[wid];
            const cleared = state.worldsCleared.includes(wid);
            return `
              <button
                type="button"
                class="world-card ${state.worldId === wid ? 'selected' : ''}"
                data-world="${wid}"
                style="--w-accent: ${w.palette.accent}"
              >
                <div class="world-card-top">
                  <strong>${escapeHtml(w.name.replace(' des Cendres', '').replace(" d'Obsidienne", ''))}</strong>
                  ${cleared ? '<span class="world-badge cleared">✓</span>' : `<span class="world-badge">Niv.${w.recommendedLevel}+</span>`}
                </div>
                <span class="world-sub">${escapeHtml(w.subtitle)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <p class="title-desc">${escapeHtml(world.atmosphereDesc)}</p>

        <button type="button" class="btn-gothic btn-primary btn-hero" id="btn-start-game">
          ${hasProgress ? `Entrer — ${world.bossName}` : 'Entrer dans la Crypte'}
        </button>

        ${
          hasProgress
            ? `<div class="title-meta">Niv. ${state.level} • Or : ${state.gold} • Essences : ${state.essences} • Boss : ${state.bossesDefeated}</div>`
            : ''
        }
      </div>
    `;

    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-class]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onSelectClass(btn.dataset.class as HeroClass);
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onSelectWorld(btn.dataset.world as WorldId);
      });
    });
    this.modalRoot.querySelector('#btn-start-game')!.addEventListener('click', () => {
      this.cb.onStartRun();
    });
  }

  private formatBonusLines(item: Item, comparedTo: Item | null): string {
    const delta = compareItems(item, comparedTo);
    const fmtDelta = (val: number, suffix = '') => {
      if (val === 0) return '';
      const cls = val > 0 ? 'delta-up' : 'delta-down';
      const sign = val > 0 ? '+' : '';
      return `<span class="${cls}">(${sign}${val}${suffix})</span>`;
    };

    const lines: string[] = [];
    if (item.bonuses.attack || delta.attack !== 0) {
      lines.push(`<div>ATK +${item.bonuses.attack} ${fmtDelta(delta.attack)}</div>`);
    }
    if (item.bonuses.defense || delta.defense !== 0) {
      lines.push(`<div>DEF +${item.bonuses.defense} ${fmtDelta(delta.defense)}</div>`);
    }
    if (item.bonuses.maxHp || delta.maxHp !== 0) {
      lines.push(`<div>PV +${item.bonuses.maxHp} ${fmtDelta(delta.maxHp)}</div>`);
    }
    if (item.bonuses.critChance || delta.critChance !== 0) {
      lines.push(
        `<div>CRIT +${formatCritPercent(item.bonuses.critChance)} ${fmtDelta(Math.round(delta.critChance * 100), '%')}</div>`
      );
    }
    if (item.bonuses.blockChance || delta.blockChance !== 0) {
      lines.push(
        `<div>BLOC +${formatCritPercent(item.bonuses.blockChance ?? 0)} ${fmtDelta(Math.round(delta.blockChance * 100), '%')}</div>`
      );
    }
    if (item.bonuses.attackSpeed || delta.attackSpeed !== 0) {
      lines.push(
        `<div>VIT +${formatCritPercent(item.bonuses.attackSpeed ?? 0)} ${fmtDelta(Math.round(delta.attackSpeed * 100), '%')}</div>`
      );
    }
    return lines.join('') || '<div>Aucun bonus</div>';
  }

  private renderEnchantBadges(item: Item): string {
    if (!item.enchantments || item.enchantments.length === 0) return '';
    return `
      <div class="enchant-badges">
        ${item.enchantments
          .map((e) => `<span class="ench-pill">✦ ${escapeHtml(formatEnchantment(e))}</span>`)
          .join('')}
      </div>
    `;
  }

  private renderInventoryModal(state: GameState): void {
    this.modalRoot.classList.add('active');
    const tab = state.inventoryTab;

    const s = state.hero.stats;
    const allItems: Array<{ item: Item; equipped: boolean }> = [];
    for (const slot of ['weapon', 'offhand', 'armor', 'ring'] as EquipSlot[]) {
      const eq = state.equipment[slot];
      if (eq) allItems.push({ item: eq, equipped: true });
    }
    for (const it of state.inventory) {
      allItems.push({ item: it, equipped: false });
    }

    // Keep selections valid
    if (this.selectedItemId && !state.inventory.some((i) => i.id === this.selectedItemId)) {
      this.selectedItemId = state.inventory[0]?.id ?? null;
    } else if (!this.selectedItemId && state.inventory.length > 0) {
      this.selectedItemId = state.inventory[0].id;
    }
    if (!this.enchantTargetId || !allItems.some((e) => e.item.id === this.enchantTargetId)) {
      this.enchantTargetId = allItems[0]?.item.id ?? null;
    }

    let bodyHtml = '';
    if (tab === 'gear') {
      const selected = state.inventory.find((i) => i.id === this.selectedItemId) ?? null;
      const equippedSameSlot = selected ? state.equipment[selected.slot] : null;
      const bagSlotsHtml = Array.from({ length: state.maxInventorySize }, (_, idx) => {
        const item = state.inventory[idx] ?? null;
        if (!item) return `<button type="button" class="item-slot empty" disabled></button>`;
        const color = RARITY_COLORS[item.rarity];
        const ench = item.enchantments.length > 0;
        return `
          <button
            type="button"
            class="item-slot rarity-${item.rarity} ${item.id === this.selectedItemId ? 'selected' : ''} ${ench ? 'is-enchanted' : ''}"
            data-item-id="${escapeHtml(item.id)}"
            style="border-color: ${color}"
            aria-label="${escapeHtml(item.name)}"
          >
            <img class="item-pixel-icon" src="${this.getItemIconUrl(item)}" alt="" />
            ${ench ? '<span class="ench-sparkle">✦</span>' : ''}
            <span class="item-rarity-dot" style="background: ${color}"></span>
          </button>
        `;
      }).join('');

      bodyHtml = `
        <div class="inv-section-label">Équipé</div>
        <div class="inv-equipped-grid four">
          ${(['weapon', 'offhand', 'armor', 'ring'] as EquipSlot[])
            .map((slot) => {
              const eq = state.equipment[slot];
              return `
                <button type="button" class="equipped-card ${eq ? `rarity-${eq.rarity}` : ''} ${eq?.enchantments.length ? 'is-enchanted' : ''}" ${eq ? `data-goto-enchant="${escapeHtml(eq.id)}"` : 'disabled'} title="${eq ? 'Cliquer pour enchanter' : ''}">
                  <span class="equipped-slot-name">${SLOT_LABELS[slot]}</span>
                  ${
                    eq
                      ? `<img class="item-pixel-icon" src="${this.getItemIconUrl(eq)}" alt="" />
                         <div class="equipped-item-name" style="color:${RARITY_COLORS[eq.rarity]}">${eq.enchantments.length ? '✦ ' : ''}${escapeHtml(eq.name)}</div>`
                      : `<span class="equipped-empty">—</span>`
                  }
                </button>
              `;
            })
            .join('')}
        </div>

        <div class="inv-section-label">Sac (${state.inventory.length}/${state.maxInventorySize})</div>
        <div class="inv-bag-grid">${bagSlotsHtml}</div>

        <div class="inv-detail">
          ${
            selected
              ? `
                <div class="detail-head">
                  <img class="item-pixel-icon large" src="${this.getItemIconUrl(selected)}" alt="" />
                  <div>
                    <div class="detail-name" style="color:${RARITY_COLORS[selected.rarity]}">${escapeHtml(selected.name)}</div>
                    <div class="detail-meta">
                      ${selected.weaponType ? `${WEAPON_TYPE_LABELS[selected.weaponType]} (${WEAPON_PROFILES[selected.weaponType].label})` : selected.offhandType ? OFFHAND_TYPE_LABELS[selected.offhandType] : SLOT_LABELS[selected.slot]}
                      • ${RARITY_LABELS[selected.rarity]} • Niv. ${selected.level}
                    </div>
                  </div>
                </div>
                ${this.renderEnchantBadges(selected)}
                <div class="detail-bonuses">${this.formatBonusLines(selected, equippedSameSlot)}</div>
                <div class="detail-actions three">
                  <button type="button" class="btn-gothic btn-primary" id="btn-equip-item">Équiper</button>
                  <button type="button" class="btn-gothic btn-enchant" id="btn-ench-item">✦ Enchanter</button>
                  <button type="button" class="btn-gothic btn-danger-soft" id="btn-sell-item">+${selected.sellValue} or</button>
                </div>
              `
              : `<div class="detail-empty">Sélectionnez un objet du sac pour le comparer, l'équiper ou l'enchanter.</div>`
          }
        </div>
      `;
    } else {
      // TABLE D'ENCHANTEMENT (Minecraft-style 3-tier rune picker)
      const targetEntry = allItems.find((e) => e.item.id === this.enchantTargetId) ?? allItems[0] ?? null;
      const target = targetEntry?.item ?? null;
      const offers = target ? generateEnchantOffers(target, state.enchantSeed) : [];

      bodyHtml = `
        <div class="ench-strip">
          ${allItems
            .map(({ item, equipped }) => `
              <button
                type="button"
                class="ench-item-chip ${item.id === this.enchantTargetId ? 'selected' : ''} ${item.enchantments.length ? 'is-enchanted' : ''}"
                data-ench-target="${escapeHtml(item.id)}"
                style="border-color: ${RARITY_COLORS[item.rarity]}"
                title="${escapeHtml(item.name)}"
              >
                <img class="item-pixel-icon" src="${this.getItemIconUrl(item)}" alt="" />
                ${equipped ? '<span class="chip-eq">ÉQ</span>' : ''}
              </button>
            `)
            .join('')}
        </div>

        ${
          target
            ? `
              <div class="ench-target-card">
                <div class="detail-head">
                  <img class="item-pixel-icon large" src="${this.getItemIconUrl(target)}" alt="" />
                  <div>
                    <div class="detail-name" style="color:${RARITY_COLORS[target.rarity]}">${escapeHtml(target.name)}</div>
                    <div class="detail-meta">Emplacements d'enchantement : ${target.enchantments.length}/${getMaxEnchantSlots(target)}</div>
                  </div>
                </div>
                ${this.renderEnchantBadges(target) || '<div class="detail-meta">Aucun enchantement appliqué.</div>'}
              </div>

              <div class="rune-grid">
                ${offers
                  .map((offer, idx) => {
                    const def = ENCHANTMENTS[offer.enchantId];
                    const eligible = canApplyEnchantment(target, offer.enchantId, offer.level);
                    const afford = canAffordOffer(offer, state.gold, state.essences);
                    const disabled = !eligible.ok || !afford;
                    return `
                      <button
                        type="button"
                        class="rune-card tier-${offer.tier}"
                        data-apply-tier="${idx}"
                        ${disabled ? 'disabled' : ''}
                      >
                        <div class="rune-top">
                          <span class="rune-tier">${escapeHtml(offer.label)}</span>
                          <span class="rune-cost ${afford ? '' : 'cost-short'}">◈ ${offer.essenceCost} • ● ${offer.goldCost}</span>
                        </div>
                        <div class="rune-name">✦ ${escapeHtml(formatEnchantment({ id: offer.enchantId, level: offer.level }))}</div>
                        <div class="rune-desc">${escapeHtml(eligible.ok ? def.shortDesc(offer.level) : eligible.reason ?? '')}</div>
                      </button>
                    `;
                  })
                  .join('')}
              </div>

              <button type="button" class="btn-gothic full-w" id="btn-reroll-runes" ${state.gold < REROLL_ENCHANT_COST ? 'disabled' : ''}>
                ↻ Relancer les runes (${REROLL_ENCHANT_COST} or)
              </button>
            `
            : `<div class="detail-empty">Aucun objet à enchanter.</div>`
        }
      `;
    }

    this.modalRoot.innerHTML = `
      <div class="modal-card modal-inventory" role="dialog" aria-label="Inventaire et Enchantement">
        <div class="modal-header">
          <div class="modal-tabs">
            <button type="button" class="tab-btn ${tab === 'gear' ? 'active' : ''}" data-tab="gear">Équipement</button>
            <button type="button" class="tab-btn tab-enchant ${tab === 'enchant' ? 'active' : ''}" data-tab="enchant">✦ Enchantement</button>
          </div>
          <button type="button" class="btn-close" id="btn-close-modal" aria-label="Fermer">✕</button>
        </div>

        <div class="inv-stats-row six">
          <div><span>PV</span><strong>${s.maxHp}</strong></div>
          <div><span>ATK</span><strong>${s.attack}</strong></div>
          <div><span>DEF</span><strong>${s.defense}</strong></div>
          <div><span>CRIT</span><strong>${formatCritPercent(s.critChance)}</strong></div>
          <div><span>BLOC</span><strong>${formatCritPercent(s.blockChance)}</strong></div>
          <div><span>ESS</span><strong class="text-ess">${state.essences}</strong></div>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.modalRoot.querySelector('#btn-close-modal')!.addEventListener('click', () => this.cb.onToggleInventory());
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSwitchInventoryTab(btn.dataset.tab as InventoryTab));
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-item-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedItemId = btn.dataset.itemId ?? null;
        this.forceRefreshModal(state);
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-goto-enchant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.enchantTargetId = btn.dataset.gotoEnchant ?? null;
        this.cb.onSwitchInventoryTab('enchant');
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-ench-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.enchantTargetId = btn.dataset.enchTarget ?? null;
        this.forceRefreshModal(state);
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-apply-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.enchantTargetId) return;
        const tier = Number(btn.dataset.applyTier) as 0 | 1 | 2;
        this.cb.onEnchantItem(this.enchantTargetId, tier);
      });
    });

    const equipBtn = this.modalRoot.querySelector('#btn-equip-item');
    if (equipBtn && this.selectedItemId) {
      const id = this.selectedItemId;
      equipBtn.addEventListener('click', () => this.cb.onEquipItem(id));
    }
    const enchShortcut = this.modalRoot.querySelector('#btn-ench-item');
    if (enchShortcut && this.selectedItemId) {
      const id = this.selectedItemId;
      enchShortcut.addEventListener('click', () => {
        this.enchantTargetId = id;
        this.cb.onSwitchInventoryTab('enchant');
      });
    }
    const sellBtn = this.modalRoot.querySelector('#btn-sell-item');
    if (sellBtn && this.selectedItemId) {
      const id = this.selectedItemId;
      sellBtn.addEventListener('click', () => this.cb.onSellItem(id));
    }
    const rerollBtn = this.modalRoot.querySelector('#btn-reroll-runes');
    if (rerollBtn) {
      rerollBtn.addEventListener('click', () => this.cb.onRerollEnchants());
    }
  }

  private renderPauseModal(state: GameState): void {
    this.modalRoot.classList.add('active');
    const mode = state.settings.touchControlsMode;
    this.modalRoot.innerHTML = `
      <div class="modal-card modal-pause" role="dialog" aria-label="Pause et paramètres">
        <div class="modal-header">
          <h2>Pause</h2>
          <button type="button" class="btn-close" id="btn-close-modal" aria-label="Reprendre">✕</button>
        </div>

        <button type="button" class="btn-gothic btn-primary full-w" id="btn-resume">Reprendre la partie</button>
        <button type="button" class="btn-gothic full-w" id="btn-to-title">Changer de classe / monde</button>

        <div class="setting-block">
          <div class="setting-label">Effets sonores</div>
          <button type="button" class="btn-gothic" id="btn-toggle-sound">
            ${state.settings.muted ? 'Coupés (Activer)' : 'Activés (Couper)'}
          </button>
        </div>

        <div class="setting-block">
          <div class="setting-label">Contrôles tactiles</div>
          <div class="segmented">
            <button type="button" class="seg-btn ${mode === 'auto' ? 'active' : ''}" data-touch="auto">Auto</button>
            <button type="button" class="seg-btn ${mode === 'always' ? 'active' : ''}" data-touch="always">Toujours</button>
            <button type="button" class="seg-btn ${mode === 'hidden' ? 'active' : ''}" data-touch="hidden">Masqué</button>
          </div>
        </div>

        <div class="controls-cheat">
          <div><strong>PC :</strong> ZQSD / WASD / Flèches, Clic G (Attaque / Tir), Clic D / Espace (${state.hero.skillName}), Shift (Dash), Q/H (Potion), E (Coffre/Autel/Portail), I/Tab (Sac & Enchantement).</div>
          <div><strong>Tactile :</strong> Joystick gauche, boutons droits (Frapper maintenable, ${state.hero.skillName}, Dash, Potion, bouton contextuel).</div>
        </div>

        <div class="danger-zone">
          ${
            this.confirmReset
              ? `<button type="button" class="btn-gothic btn-danger full-w" id="btn-confirm-reset">Confirmer la suppression définitive</button>`
              : `<button type="button" class="btn-gothic btn-danger-soft full-w" id="btn-ask-reset">Réinitialiser la progression</button>`
          }
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#btn-close-modal')!.addEventListener('click', () => this.cb.onTogglePause());
    this.modalRoot.querySelector('#btn-resume')!.addEventListener('click', () => this.cb.onTogglePause());
    this.modalRoot.querySelector('#btn-to-title')!.addEventListener('click', () => this.cb.onReturnToTitle());
    this.modalRoot.querySelector('#btn-toggle-sound')!.addEventListener('click', () => this.cb.onToggleMute());
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSetTouchMode(btn.dataset.touch as TouchControlsMode));
    });
    const askReset = this.modalRoot.querySelector('#btn-ask-reset');
    if (askReset) {
      askReset.addEventListener('click', () => {
        this.confirmReset = true;
        this.forceRefreshModal(state);
      });
    }
    const confirmReset = this.modalRoot.querySelector('#btn-confirm-reset');
    if (confirmReset) {
      confirmReset.addEventListener('click', () => {
        this.confirmReset = false;
        this.cb.onResetSave();
      });
    }
  }

  private renderDefeatModal(state: GameState): void {
    this.modalRoot.classList.add('active');
    const r = state.runSummary;
    this.modalRoot.innerHTML = `
      <div class="modal-card modal-defeat" role="dialog" aria-label="Défaite">
        <h2 class="defeat-title">Vous êtes tombé</h2>
        <p class="defeat-sub">Votre niveau (${state.level}), or (${state.gold}), Essences (${state.essences}) et équipement sont conservés.</p>
        <div class="summary-grid">
          <div><span>Étage atteint</span><strong>${r.floorReached}/3</strong></div>
          <div><span>Ennemis / Élites</span><strong>${r.kills} / ${r.elitesKilled}</strong></div>
          <div><span>Or récupéré</span><strong>${r.goldEarned}</strong></div>
          <div><span>Essences</span><strong class="text-ess">${r.essencesEarned}</strong></div>
        </div>
        <button type="button" class="btn-gothic btn-primary full-w" id="btn-retry">Retenter la descente</button>
        <button type="button" class="btn-gothic full-w" style="margin-top:8px" id="btn-defeat-title">Changer de classe / monde</button>
      </div>
    `;
    this.modalRoot.querySelector('#btn-retry')!.addEventListener('click', () => this.cb.onStartRun());
    this.modalRoot.querySelector('#btn-defeat-title')!.addEventListener('click', () => this.cb.onReturnToTitle());
  }
}
