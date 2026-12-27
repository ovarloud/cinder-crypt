import type { NearbyInteractable, TouchControlsMode } from '../game/types';

export interface TouchCallbacks {
  onFirstGesture: () => void;
}

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const touchPoints = navigator.maxTouchPoints > 0;
  return coarse || touchPoints;
}

export class TouchControls {
  private root: HTMLElement;
  private cb: TouchCallbacks;
  private mode: TouchControlsMode = 'auto';
  private isTouchHardware: boolean;
  private visible = false;

  // Virtual joystick state (independent pointerId)
  private joyZone: HTMLElement;
  private joyBase: HTMLElement;
  private joyThumb: HTMLElement;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private moveX = 0;
  private moveY = 0;

  // Action buttons
  private btnAttack: HTMLButtonElement;
  private btnSkill: HTMLButtonElement;
  private btnDash: HTMLButtonElement;
  private btnPotion: HTMLButtonElement;
  private btnInteract: HTMLButtonElement;
  private skillCdEl: HTMLElement;
  private dashCdEl: HTMLElement;
  private potionCountEl: HTMLElement;
  private interactLabelEl: HTMLElement;

  private attackPointers = new Set<number>();
  private skillQueued = false;
  private dashQueued = false;
  private potionQueued = false;
  private interactQueued = false;

  constructor(root: HTMLElement, cb: TouchCallbacks) {
    this.root = root;
    this.cb = cb;
    this.isTouchHardware = detectTouchDevice();

    this.root.innerHTML = `
      <div class="touch-joy-zone" id="touch-joy-zone" aria-label="Joystick de déplacement">
        <div class="touch-joy-base" id="touch-joy-base">
          <div class="touch-joy-thumb" id="touch-joy-thumb"></div>
        </div>
      </div>
      <div class="touch-actions" id="touch-actions">
        <button type="button" class="touch-btn touch-btn-interact" id="touch-btn-interact" hidden>
          <span class="touch-btn-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 9-8 9-8-9z" fill="currentColor" fill-opacity="0.25"/></svg></span>
          <span class="touch-btn-label" id="touch-interact-label">Prendre</span>
        </button>
        <button type="button" class="touch-btn touch-btn-potion" id="touch-btn-potion" aria-label="Boire une potion">
          <span class="touch-btn-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none"><path d="M10 3h4v4l4.5 7.5A4 4 0 0 1 15 20H9a4 4 0 0 1-3.5-5.5L10 7V3z" fill="#c92a2a" stroke="#f2d6b3" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 3h6" stroke="#f2d6b3" stroke-width="1.8" stroke-linecap="round"/><circle cx="10.5" cy="14.5" r="1.2" fill="#ff9f9f"/></svg></span>
          <span class="touch-btn-badge" id="touch-potion-count">3</span>
        </button>
        <button type="button" class="touch-btn touch-btn-dash" id="touch-btn-dash" aria-label="Esquive">
          <span class="touch-btn-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7l5 5-5 5M13 7l5 5-5 5"/></svg></span>
          <span class="touch-btn-label">Dash</span>
          <span class="touch-cd" id="touch-dash-cd"></span>
        </button>
        <button type="button" class="touch-btn touch-btn-skill" id="touch-btn-skill" aria-label="Onde de Cendre">
          <span class="touch-btn-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2z" fill="currentColor" fill-opacity="0.28"/></svg></span>
          <span class="touch-btn-label">Onde</span>
          <span class="touch-cd" id="touch-skill-cd"></span>
        </button>
        <button type="button" class="touch-btn touch-btn-attack" id="touch-btn-attack" aria-label="Attaquer">
          <span class="touch-btn-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"/></svg></span>
          <span class="touch-btn-label">Frapper</span>
        </button>
      </div>
    `;

    this.joyZone = root.querySelector('#touch-joy-zone')!;
    this.joyBase = root.querySelector('#touch-joy-base')!;
    this.joyThumb = root.querySelector('#touch-joy-thumb')!;
    this.btnAttack = root.querySelector('#touch-btn-attack')!;
    this.btnSkill = root.querySelector('#touch-btn-skill')!;
    this.btnDash = root.querySelector('#touch-btn-dash')!;
    this.btnPotion = root.querySelector('#touch-btn-potion')!;
    this.btnInteract = root.querySelector('#touch-btn-interact')!;
    this.skillCdEl = root.querySelector('#touch-skill-cd')!;
    this.dashCdEl = root.querySelector('#touch-dash-cd')!;
    this.potionCountEl = root.querySelector('#touch-potion-count')!;
    this.interactLabelEl = root.querySelector('#touch-interact-label')!;

    this.bindEvents();
    this.refreshVisibility(false);
  }

  private bindEvents(): void {
    // Left-half dynamic floating virtual joystick
    this.joyZone.addEventListener('pointerdown', (e) => {
      this.cb.onFirstGesture();
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      this.joyZone.setPointerCapture(e.pointerId);

      const rect = this.joyZone.getBoundingClientRect();
      this.joyOriginX = e.clientX;
      this.joyOriginY = e.clientY;
      this.joyBase.style.left = `${e.clientX - rect.left}px`;
      this.joyBase.style.top = `${e.clientY - rect.top}px`;
      this.joyBase.classList.add('active');
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.moveX = 0;
      this.moveY = 0;
      this.joyThumb.style.transform = 'translate(-50%, -50%)';
      this.joyBase.classList.remove('active');
    };
    this.joyZone.addEventListener('pointerup', releaseJoy);
    this.joyZone.addEventListener('pointercancel', releaseJoy);

    // Holdable Attack button supporting multi-touch pointer IDs
    this.btnAttack.addEventListener('pointerdown', (e) => {
      this.cb.onFirstGesture();
      e.preventDefault();
      this.attackPointers.add(e.pointerId);
      this.btnAttack.classList.add('pressed');
      this.btnAttack.setPointerCapture(e.pointerId);
    });
    const releaseAttack = (e: PointerEvent) => {
      this.attackPointers.delete(e.pointerId);
      if (this.attackPointers.size === 0) {
        this.btnAttack.classList.remove('pressed');
      }
    };
    this.btnAttack.addEventListener('pointerup', releaseAttack);
    this.btnAttack.addEventListener('pointercancel', releaseAttack);

    const bindTap = (btn: HTMLButtonElement, fn: () => void) => {
      btn.addEventListener('pointerdown', (e) => {
        this.cb.onFirstGesture();
        e.preventDefault();
        btn.classList.add('pressed');
        fn();
      });
      const up = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    };

    bindTap(this.btnSkill, () => {
      this.skillQueued = true;
    });
    bindTap(this.btnDash, () => {
      this.dashQueued = true;
    });
    bindTap(this.btnPotion, () => {
      this.potionQueued = true;
    });
    bindTap(this.btnInteract, () => {
      this.interactQueued = true;
    });
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const maxRadius = 46;
    const deadzone = 8;
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);

    if (dist <= deadzone) {
      this.moveX = 0;
      this.moveY = 0;
      this.joyThumb.style.transform = 'translate(-50%, -50%)';
      return;
    }

    const clamped = Math.min(dist, maxRadius);
    const nx = dx / dist;
    const ny = dy / dist;
    const strength = clamped / maxRadius;
    this.moveX = nx * strength;
    this.moveY = ny * strength;

    this.joyThumb.style.transform = `translate(calc(-50% + ${nx * clamped}px), calc(-50% + ${ny * clamped}px))`;
  }

  public setMode(mode: TouchControlsMode, playingNow: boolean): void {
    this.mode = mode;
    this.refreshVisibility(playingNow);
  }

  public refreshVisibility(playingNow: boolean): void {
    const shouldShow =
      playingNow &&
      (this.mode === 'always' || (this.mode === 'auto' && this.isTouchHardware));
    this.visible = shouldShow;
    this.root.classList.toggle('visible', shouldShow);
    this.root.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
    if (!shouldShow) {
      this.joyPointerId = null;
      this.moveX = 0;
      this.moveY = 0;
      this.attackPointers.clear();
      this.joyBase.classList.remove('active');
      this.btnAttack.classList.remove('pressed');
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public updateHud(
    skillCd: number,
    skillMaxCd: number,
    resource: number,
    dashCd: number,
    dashMaxCd: number,
    potions: number,
    interactable: NearbyInteractable | null,
    skillLabel = 'Onde'
  ): void {
    if (!this.visible) return;

    const skillTextEl = this.btnSkill.querySelector('.touch-btn-label');
    if (skillTextEl && skillTextEl.textContent !== skillLabel) {
      skillTextEl.textContent = skillLabel;
    }

    const skillPct = skillCd > 0 ? Math.round((skillCd / skillMaxCd) * 100) : 0;
    this.skillCdEl.style.height = `${skillPct}%`;
    this.skillCdEl.textContent = skillCd > 0 ? skillCd.toFixed(1) : '';
    this.btnSkill.classList.toggle('ready', skillCd <= 0 && resource >= 30);
    this.btnSkill.classList.toggle('depleted', resource < 30 && skillCd <= 0);

    const dashPct = dashCd > 0 ? Math.round((dashCd / dashMaxCd) * 100) : 0;
    this.dashCdEl.style.height = `${dashPct}%`;
    this.dashCdEl.textContent = dashCd > 0 ? dashCd.toFixed(1) : '';

    this.potionCountEl.textContent = String(potions);
    this.btnPotion.classList.toggle('empty', potions <= 0);

    if (interactable) {
      this.btnInteract.hidden = false;
      this.interactLabelEl.textContent =
        interactable.kind === 'chest'
          ? 'Ouvrir'
          : interactable.kind === 'portal'
            ? 'Portail'
            : interactable.kind === 'altar'
              ? 'Autel'
              : 'Prendre';
    } else {
      this.btnInteract.hidden = true;
    }
  }

  public sample() {
    const res = {
      moveX: this.moveX,
      moveY: this.moveY,
      attackHeld: this.attackPointers.size > 0,
      skillPressed: this.skillQueued,
      dashPressed: this.dashQueued,
      potionPressed: this.potionQueued,
      interactPressed: this.interactQueued,
    };
    this.skillQueued = false;
    this.dashQueued = false;
    this.potionQueued = false;
    this.interactQueued = false;
    return res;
  }
}
