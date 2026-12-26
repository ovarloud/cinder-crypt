export interface KeyboardMouseCallbacks {
  onFirstGesture: () => void;
  onToggleInventory: () => void;
  onTogglePause: () => void;
  onCanvasInteract: (worldX: number, worldY: number) => void;
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
}

export class KeyboardMouseInput {
  private keys = new Set<string>();
  private mouseLeftHeld = false;
  private mouseWorldX = 0;
  private mouseWorldY = 0;
  private mouseClientX = 0;
  private mouseClientY = 0;
  private mouseActive = false;

  private skillQueued = false;
  private dashQueued = false;
  private potionQueued = false;
  private interactQueued = false;
  private interactTarget: { x: number; y: number } | null = null;

  private canvas: HTMLCanvasElement;
  private cb: KeyboardMouseCallbacks;

  constructor(canvas: HTMLCanvasElement, cb: KeyboardMouseCallbacks) {
    this.canvas = canvas;
    this.cb = cb;

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseLeftHeld = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.cb.onFirstGesture();
    const code = e.code;

    // Prevent browser scrolling / tab focus loss during play
    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;
    this.keys.add(code);

    if (code === 'Space') this.skillQueued = true;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') this.dashQueued = true;
    else if (code === 'KeyQ' || code === 'KeyH' || code === 'KeyR' || code === 'Digit1') {
      this.potionQueued = true;
    } else if (code === 'KeyE') {
      this.interactQueued = true;
    } else if (code === 'KeyI' || code === 'Tab') {
      this.cb.onToggleInventory();
    } else if (code === 'Escape') {
      this.cb.onTogglePause();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.mouseActive = true;
    const world = this.cb.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = world.x;
    this.mouseWorldY = world.y;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.cb.onFirstGesture();
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.mouseActive = true;
    const world = this.cb.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = world.x;
    this.mouseWorldY = world.y;

    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.interactTarget = { x: world.x, y: world.y };
      this.cb.onCanvasInteract(world.x, world.y);
    } else if (e.button === 2) {
      this.skillQueued = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseLeftHeld = false;
    }
  };

  public clearHeld(): void {
    this.keys.clear();
    this.mouseLeftHeld = false;
  }

  public sample() {
    let moveX = 0;
    let moveY = 0;

    // Using KeyboardEvent.code guarantees AZERTY (ZQSD) and QWERTY (WASD) work identically
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    if (this.mouseActive) {
      const world = this.cb.screenToWorld(this.mouseClientX, this.mouseClientY);
      this.mouseWorldX = world.x;
      this.mouseWorldY = world.y;
    }

    const res = {
      moveX,
      moveY,
      aimWorldX: this.mouseWorldX,
      aimWorldY: this.mouseWorldY,
      aimActive: this.mouseActive && this.mouseLeftHeld,
      attackHeld: this.mouseLeftHeld,
      skillPressed: this.skillQueued,
      dashPressed: this.dashQueued,
      potionPressed: this.potionQueued,
      interactPressed: this.interactQueued,
      interactTargetWorld: this.interactTarget,
    };

    this.skillQueued = false;
    this.dashQueued = false;
    this.potionQueued = false;
    this.interactQueued = false;
    this.interactTarget = null;
    return res;
  }
}
