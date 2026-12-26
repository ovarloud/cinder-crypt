import type { InputState } from '../game/types';
import { KeyboardMouseInput } from './keyboardMouse';
import { TouchControls } from './touch';

export class InputController {
  public readonly kb: KeyboardMouseInput;
  public readonly touch: TouchControls;

  constructor(kb: KeyboardMouseInput, touch: TouchControls) {
    this.kb = kb;
    this.touch = touch;
  }

  public sample(): InputState {
    const k = this.kb.sample();
    const t = this.touch.sample();

    const moveX = Math.abs(t.moveX) > Math.abs(k.moveX) ? t.moveX : k.moveX;
    const moveY = Math.abs(t.moveY) > Math.abs(k.moveY) ? t.moveY : k.moveY;

    return {
      moveX,
      moveY,
      aimWorldX: k.aimWorldX,
      aimWorldY: k.aimWorldY,
      aimActive: k.aimActive && !t.attackHeld,
      attackHeld: k.attackHeld || t.attackHeld,
      skillPressed: k.skillPressed || t.skillPressed,
      dashPressed: k.dashPressed || t.dashPressed,
      potionPressed: k.potionPressed || t.potionPressed,
      interactPressed: k.interactPressed || t.interactPressed,
      interactTargetWorld: k.interactTargetWorld,
    };
  }
}
