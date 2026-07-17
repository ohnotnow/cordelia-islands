// Keyboard state. Held keys are tracked continuously; "pressed" keys are
// edge-triggered and consumed once per physics step via readInput().

export type InputState = {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  firePressed: boolean;
  mutePressed: boolean;
  kitschPressed: boolean;
};

const JUMP_KEYS = ["KeyZ", "Space", "ArrowUp"];
const FIRE_KEYS = ["KeyX"];
const CAPTURED = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyZ", "KeyX", "KeyM", "KeyK"]);

const held = new Set<string>();
const pressed = new Set<string>();

export function attachInput(signal: AbortSignal) {
  window.addEventListener(
    "keydown",
    (e) => {
      if (CAPTURED.has(e.code)) e.preventDefault();
      if (!e.repeat && !held.has(e.code)) pressed.add(e.code);
      held.add(e.code);
    },
    { signal },
  );
  window.addEventListener("keyup", (e) => held.delete(e.code), { signal });
  window.addEventListener("blur", () => held.clear(), { signal });
}

export function readInput(): InputState {
  const state = {
    left: held.has("ArrowLeft"),
    right: held.has("ArrowRight"),
    jumpHeld: JUMP_KEYS.some((k) => held.has(k)),
    jumpPressed: JUMP_KEYS.some((k) => pressed.has(k)),
    firePressed: FIRE_KEYS.some((k) => pressed.has(k)),
    mutePressed: pressed.has("KeyM"),
    kitschPressed: pressed.has("KeyK"),
  };
  pressed.clear();
  return state;
}
