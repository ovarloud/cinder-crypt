import { compareItems, formatCritPercent } from '../game/stats';
import {
  RARITY_COLORS,
  RARITY_LABELS,
  SLOT_LABELS,
  type EquipSlot,
  type GameState,
  type Item,
  type TouchControlsMode,
} from '../game/types';
import { getSpriteSheet } from '../render/sprites';

export interface HudCallbacks {
  onStartRun: () => void;
  onToggleInventory: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onEquipItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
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
  private iconDataUrls: Record<EquipSlot, string>;

  private selectedItemId: string | null = null;
  private confirmReset = false;
  private lastModalKey = '';

  // Cached HUD element refs for smooth 60 FPS updates without rebuilding DOM
  private hudWaveEl!: HTMLElement;
  private hudGoldEl!: HTMLElement;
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
  private dashSlotCdEl!: HTMLElement;
  private potionSlotCountEl!: HTMLElement;
  private bannerEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private interactPromptEl!: HTMLElement;
  private victoryBarEl!: HTMLElement;
  private hudBarTop!: HTMLElement;
  private hudBottom!: HTMLElement;

  constructor(hudRoot: HTMLElement, modalRoot: HTMLElement, cb: HudCallbacks) {
    this.hudRoot = hudRoot;
    this.modalRoot = modalRoot;
    this.cb = cb;

    const sprites = getSpriteSheet();
    this.iconDataUrls = {
      weapon: sprites.icons.weapon.toDataURL(),
      armor: sprites.icons.armor.toDataURL(),
      ring: sprites.icons.ring.toDataURL(),
    };

    this.buildStaticHud();
  }

  private buildStaticHud(): void {
    this.hudRoot.innerHTML = `
      <header class="hud-top" id="hud-top">
        <div class="hud-stats-group">
          <div class="hud-pill" id="hud-wave">Vague 1/3</div>
          <div class="hud-pill hud-gold"><span class="coin-dot"></span><span id="hud-gold">0</span></div>
          <div class="hud-pill hud-lvl">Niv. <span id="hud-level">1</span></div>
        </div>
        <div class="hud-btns-group">
          <button type="button" class="hud-icon-btn" id="hud-btn-mute" title="Son" aria-label="Activer ou couper le son">♪</button>
          <button type="button" class="hud-icon-btn hud-bag-btn" id="hud-btn-bag" title="Inventaire (I)" aria-label="Ouvrir l'inventaire">
            <span>Sac</span>
            <span class="bag-count" id="hud-bag-count">0</span>
          </button>
          <button type="button" class="hud-icon-btn" id="hud-btn-pause" title="Pause (Échap)" aria-label="Pause et paramètres">☰</button>
        </div>
      </header>

      <div class="boss-bar-wrap" id="boss-bar-wrap" hidden>
        <div class="boss-name" id="boss-name">Seigneur des Cendres</div>
        <div class="boss-track">
          <div class="boss-fill" id="boss-fill"></div>
          <span class="boss-hp-text" id="boss-hp-text"></span>
        </div>
      </div>

      <div class="wave-banner" id="wave-banner" hidden></div>
      <div class="toast-banner" id="toast-banner" hidden></div>

      <div class="victory-bar" id="victory-bar" hidden>
        <div class="victory-title">Crypte purifiée !</div>
        <div class="victory-sub">Ramassez votre butin puis relancez une descente.</div>
        <button type="button" class="btn-gothic btn-primary" id="btn-next-run">Nouvelle descente</button>
      </div>

      <button type="button" class="interact-prompt" id="interact-prompt" hidden></button>

      <footer class="hud-bottom" id="hud-bottom">
        <div class="orb orb-hp" aria-label="Points de vie">
          <div class="orb-liquid orb-liquid-hp" id="hp-fill"></div>
          <div class="orb-glass"></div>
          <div class="orb-value" id="hp-text">110/110</div>
          <span class="orb-label">PV</span>
        </div>

        <div class="hud-center-deck">
          <div class="pc-slots">
            <button type="button" class="action-slot" id="slot-skill" title="Onde de Cendre (Espace / Clic droit)">
              <span class="slot-key">Espace</span>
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
          <div class="orb-value" id="res-text">60</div>
          <span class="orb-label">Cendre</span>
        </div>
      </footer>
    `;

    this.hudBarTop = this.hudRoot.querySelector('#hud-top')!;
    this.hudBottom = this.hudRoot.querySelector('#hud-bottom')!;
    this.hudWaveEl = this.hudRoot.querySelector('#hud-wave')!;
    this.hudGoldEl = this.hudRoot.querySelector('#hud-gold')!;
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
    this.dashSlotCdEl = this.hudRoot.querySelector('#slot-dash-cd')!;
    this.potionSlotCountEl = this.hudRoot.querySelector('#slot-potion-count')!;
    this.bannerEl = this.hudRoot.querySelector('#wave-banner')!;
    this.toastEl = this.hudRoot.querySelector('#toast-banner')!;
    this.interactPromptEl = this.hudRoot.querySelector('#interact-prompt')!;
    this.victoryBarEl = this.hudRoot.querySelector('#victory-bar')!;

    this.hudRoot.querySelector('#hud-btn-bag')!.addEventListener('click', () => this.cb.onToggleInventory());
    this.hudRoot.querySelector('#hud-btn-pause')!.addEventListener('click', () => this.cb.onTogglePause());
    this.hudMuteBtn.addEventListener('click', () => this.cb.onToggleMute());
    this.hudRoot.querySelector('#btn-next-run')!.addEventListener('click', () => this.cb.onStartRun());
    this.hudRoot.querySelector('#slot-skill')!.addEventListener('click', () => this.cb.onQuickAction('skill'));
    this.hudRoot.querySelector('#slot-dash')!.addEventListener('click', () => this.cb.onQuickAction('dash'));
    this.hudRoot.querySelector('#slot-potion')!.addEventListener('click', () => this.cb.onQuickAction('potion'));
    this.interactPromptEl.addEventListener('click', () => this.cb.onQuickAction('interact'));
  }

  public update(state: GameState, interactLabel: string | null, interactRarityColor: string | null, showTouch: boolean): void {
    const inRun = state.mode === 'playing' || state.mode === 'victory' || state.mode === 'inventory' || state.mode === 'paused';
    this.hudBarTop.style.display = inRun ? 'flex' : 'none';
    this.hudBottom.style.display = inRun ? 'flex' : 'none';
    this.hudBottom.classList.toggle('touch-compact', showTouch);

    if (inRun) {
      const hasBoss = state.enemies.some((e) => e.kind === 'boss');
      this.hudWaveEl.textContent =
        state.mode === 'victory'
          ? 'Victoire'
          : hasBoss
            ? 'BOSS'
            : `Vague ${state.wave}/${state.totalWaves}`;
      this.hudWaveEl.classList.toggle('wave-boss', hasBoss);
      this.hudGoldEl.textContent = String(state.gold);
      this.hudLevelEl.textContent = String(state.level);
      this.hudBagCountEl.textContent = `${state.inventory.length}/${state.maxInventorySize}`;
      this.hudMuteBtn.textContent = state.settings.muted ? '✕' : '♪';
      this.hudMuteBtn.classList.toggle('muted', state.settings.muted);

      const boss = state.enemies.find((e) => e.kind === 'boss');
      if (boss && state.mode === 'playing') {
        this.bossBarWrap.hidden = false;
        this.bossNameEl.textContent = boss.phase === 2 ? `${boss.name} (Enragé)` : boss.name;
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

      this.skillSlotEl.classList.toggle('ready', state.hero.skillCooldown <= 0 && state.hero.resource >= 30);
      const skillCdPct = (state.hero.skillCooldown / state.hero.skillMaxCooldown) * 100;
      this.skillSlotCdEl.style.height = `${skillCdPct}%`;
      this.skillSlotCdEl.textContent = state.hero.skillCooldown > 0 ? state.hero.skillCooldown.toFixed(1) : '';

      const dashCdPct = (state.hero.dashCooldown / state.hero.dashMaxCooldown) * 100;
      this.dashSlotCdEl.style.height = `${dashCdPct}%`;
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

      if (interactLabel && !showTouch && (state.mode === 'playing' || state.mode === 'victory')) {
        this.interactPromptEl.hidden = false;
        this.interactPromptEl.textContent = `[E] ${interactLabel}`;
        this.interactPromptEl.style.borderColor = interactRarityColor ?? '#b48a4e';
      } else {
        this.interactPromptEl.hidden = true;
      }

      this.victoryBarEl.hidden = state.mode !== 'victory';
    } else {
      this.bossBarWrap.hidden = true;
      this.bannerEl.hidden = true;
      this.toastEl.hidden = true;
      this.interactPromptEl.hidden = true;
      this.victoryBarEl.hidden = true;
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
        ? `inv:${this.selectedItemId}:${state.gold}:${state.level}:${state.inventory.map((i) => i.id).join(',')}:${state.equipment.weapon?.id}:${state.equipment.armor?.id}:${state.equipment.ring?.id}`
        : state.mode === 'paused'
          ? `pause:${state.settings.muted}:${state.settings.touchControlsMode}:${this.confirmReset}`
          : state.mode === 'title'
            ? `title:${state.level}:${state.runsCompleted}:${state.bossesDefeated}`
            : state.mode === 'defeat'
              ? `defeat:${state.runSummary.kills}:${state.runSummary.goldEarned}`
              : 'none';

    if (key === this.lastModalKey) return;
    this.lastModalKey = key;

    if (state.mode === 'title') {
      this.renderTitleModal(state);
    } else if (state.mode === 'inventory') {
      this.renderInventoryModal(state);
    } else if (state.mode === 'paused') {
      this.renderPauseModal(state);
    } else if (state.mode === 'defeat') {
      this.renderDefeatModal(state);
    } else {
      this.confirmReset = false;
      this.modalRoot.innerHTML = '';
      this.modalRoot.classList.remove('active');
    }
  }

  private renderTitleModal(state: GameState): void {
    this.modalRoot.classList.add('active');
    const hasProgress = state.level > 1 || state.runsCompleted > 0 || state.totalKills > 0;
    this.modalRoot.innerHTML = `
      <div class="title-screen">
        <div class="title-crest">⚔</div>
        <h1 class="game-title">Cinder Crypt</h1>
        <p class="game-subtitle">Crypte des Cendres</p>
        <p class="title-desc">
          Affrontez les vagues de squelettes, cultistes et le Seigneur des Cendres.
          Récupérez un butin rare et améliorez votre Chevalier.
        </p>
        <button type="button" class="btn-gothic btn-primary btn-hero" id="btn-start-game">
          ${hasProgress ? `Continuer — Niv. ${state.level}` : 'Entrer dans la Crypte'}
        </button>
        ${
          hasProgress
            ? `<div class="title-meta">Or : ${state.gold} • Boss vaincus : ${state.bossesDefeated} • Ennemis : ${state.totalKills}</div>`
            : ''
        }
        <div class="title-controls">
          <span><strong>PC :</strong> ZQSD / WASD / Flèches • Clic G Attaquer • Espace Onde • Shift Dash • I Sac</span>
          <span><strong>Mobile & Tablette :</strong> Joystick gauche • Boutons droits • Ramasser contextuel</span>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#btn-start-game')!.addEventListener('click', () => {
      this.cb.onStartRun();
    });
  }

  private renderItemSlotHtml(item: Item | null, label: string, selected: boolean, dataId: string): string {
    if (!item) {
      return `
        <button type="button" class="item-slot empty" disabled>
          <span class="slot-empty-label">${escapeHtml(label)}</span>
        </button>
      `;
    }
    const color = RARITY_COLORS[item.rarity];
    return `
      <button
        type="button"
        class="item-slot rarity-${item.rarity} ${selected ? 'selected' : ''}"
        data-item-id="${escapeHtml(dataId)}"
        style="border-color: ${color}"
        aria-label="${escapeHtml(item.name)}"
      >
        <img class="item-pixel-icon" src="${this.iconDataUrls[item.slot]}" alt="" />
        <span class="item-rarity-dot" style="background: ${color}"></span>
      </button>
    `;
  }

  private formatBonusLines(item: Item, comparedTo: Item | null, isEquipped: boolean): string {
    const delta = isEquipped ? null : compareItems(item, comparedTo);
    const fmtDelta = (val: number, suffix = '') => {
      if (!delta || val === 0) return '';
      const cls = val > 0 ? 'delta-up' : 'delta-down';
      const sign = val > 0 ? '+' : '';
      return `<span class="${cls}">(${sign}${val}${suffix})</span>`;
    };

    const lines: string[] = [];
    if (item.bonuses.attack || (delta && delta.attack !== 0)) {
      lines.push(`<div>ATK +${item.bonuses.attack} ${delta ? fmtDelta(delta.attack) : ''}</div>`);
    }
    if (item.bonuses.defense || (delta && delta.defense !== 0)) {
      lines.push(`<div>DEF +${item.bonuses.defense} ${delta ? fmtDelta(delta.defense) : ''}</div>`);
    }
    if (item.bonuses.maxHp || (delta && delta.maxHp !== 0)) {
      lines.push(`<div>PV +${item.bonuses.maxHp} ${delta ? fmtDelta(delta.maxHp) : ''}</div>`);
    }
    if (item.bonuses.critChance || (delta && delta.critChance !== 0)) {
      lines.push(
        `<div>CRIT +${formatCritPercent(item.bonuses.critChance)} ${
          delta ? fmtDelta(Math.round(delta.critChance * 100), '%') : ''
        }</div>`
      );
    }
    return lines.join('') || '<div>Aucun bonus</div>';
  }

  private renderInventoryModal(state: GameState): void {
    this.modalRoot.classList.add('active');

    // Keep selection valid
    const allBagIds = new Set(state.inventory.map((i) => i.id));
    if (this.selectedItemId && !allBagIds.has(this.selectedItemId)) {
      this.selectedItemId = state.inventory[0]?.id ?? null;
    } else if (!this.selectedItemId && state.inventory.length > 0) {
      this.selectedItemId = state.inventory[0].id;
    }

    const selected = state.inventory.find((i) => i.id === this.selectedItemId) ?? null;
    const equippedSameSlot = selected ? state.equipment[selected.slot] : null;
    const s = state.hero.stats;

    const bagSlotsHtml = Array.from({ length: state.maxInventorySize }, (_, idx) => {
      const item = state.inventory[idx] ?? null;
      return this.renderItemSlotHtml(item, '', item?.id === this.selectedItemId, item?.id ?? '');
    }).join('');

    this.modalRoot.innerHTML = `
      <div class="modal-card modal-inventory" role="dialog" aria-label="Inventaire et Équipement">
        <div class="modal-header">
          <h2>Équipement & Sac</h2>
          <button type="button" class="btn-close" id="btn-close-modal" aria-label="Fermer">✕</button>
        </div>

        <div class="inv-stats-row">
          <div><span>PV</span><strong>${s.maxHp}</strong></div>
          <div><span>ATK</span><strong>${s.attack}</strong></div>
          <div><span>DEF</span><strong>${s.defense}</strong></div>
          <div><span>CRIT</span><strong>${formatCritPercent(s.critChance)}</strong></div>
          <div><span>OR</span><strong class="text-gold">${state.gold}</strong></div>
        </div>

        <div class="inv-section-label">Équipé</div>
        <div class="inv-equipped-grid">
          ${(['weapon', 'armor', 'ring'] as EquipSlot[])
            .map((slot) => {
              const eq = state.equipment[slot];
              return `
                <div class="equipped-card ${eq ? `rarity-${eq.rarity}` : ''}">
                  <span class="equipped-slot-name">${SLOT_LABELS[slot]}</span>
                  ${
                    eq
                      ? `<img class="item-pixel-icon" src="${this.iconDataUrls[slot]}" alt="" />
                         <div class="equipped-item-name" style="color:${RARITY_COLORS[eq.rarity]}">${escapeHtml(eq.name)}</div>`
                      : `<span class="equipped-empty">—</span>`
                  }
                </div>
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
                  <img class="item-pixel-icon large" src="${this.iconDataUrls[selected.slot]}" alt="" />
                  <div>
                    <div class="detail-name" style="color:${RARITY_COLORS[selected.rarity]}">${escapeHtml(selected.name)}</div>
                    <div class="detail-meta">${SLOT_LABELS[selected.slot]} • ${RARITY_LABELS[selected.rarity]} • Niv. ${selected.level}</div>
                  </div>
                </div>
                <div class="detail-bonuses">
                  ${this.formatBonusLines(selected, equippedSameSlot, false)}
                </div>
                <div class="detail-actions">
                  <button type="button" class="btn-gothic btn-primary" id="btn-equip-item">Équiper</button>
                  <button type="button" class="btn-gothic btn-danger-soft" id="btn-sell-item">Vendre (+${selected.sellValue} or)</button>
                </div>
              `
              : `<div class="detail-empty">Sélectionnez un objet dans le sac pour le comparer à votre équipement.</div>`
          }
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#btn-close-modal')!.addEventListener('click', () => this.cb.onToggleInventory());
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-item-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.itemId;
        if (id) {
          this.selectedItemId = id;
          this.forceRefreshModal(state);
        }
      });
    });

    const equipBtn = this.modalRoot.querySelector('#btn-equip-item');
    if (equipBtn && selected) {
      equipBtn.addEventListener('click', () => this.cb.onEquipItem(selected.id));
    }
    const sellBtn = this.modalRoot.querySelector('#btn-sell-item');
    if (sellBtn && selected) {
      sellBtn.addEventListener('click', () => this.cb.onSellItem(selected.id));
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
          <div><strong>PC :</strong> ZQSD / WASD / Flèches, Clic G (Attaque), Clic D / Espace (Onde), Shift (Dash), Q / H (Potion), E (Ramasser / Ouvrir), I / Tab (Sac), Échap (Pause).</div>
          <div><strong>Tactile :</strong> Joystick gauche (déplacement), boutons droits (attaque maintenable, Onde, Esquive, Potion, bouton contextuel).</div>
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
    this.modalRoot.querySelector('#btn-toggle-sound')!.addEventListener('click', () => this.cb.onToggleMute());

    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.touch as TouchControlsMode;
        this.cb.onSetTouchMode(val);
      });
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
        <p class="defeat-sub">Votre niveau (${state.level}), votre or (${state.gold}) et votre équipement sont conservés.</p>
        <div class="summary-grid">
          <div><span>Vague atteinte</span><strong>${r.waveReached}/${state.totalWaves}</strong></div>
          <div><span>Ennemis vaincus</span><strong>${r.kills}</strong></div>
          <div><span>Or récupéré</span><strong>${r.goldEarned}</strong></div>
          <div><span>Objets trouvés</span><strong>${r.itemsFound}</strong></div>
        </div>
        <button type="button" class="btn-gothic btn-primary full-w" id="btn-retry">Retenter la descente</button>
      </div>
    `;
    this.modalRoot.querySelector('#btn-retry')!.addEventListener('click', () => this.cb.onStartRun());
  }
}
