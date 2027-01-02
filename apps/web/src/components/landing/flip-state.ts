export interface FlipCardState {
  readonly isFlipped: boolean;
  readonly openedByHover: boolean;
}

export const INITIAL_FLIP_STATE: FlipCardState = {
  isFlipped: false,
  openedByHover: false,
};

export function onFlipPointerEnter(state: FlipCardState, pointerType: string): FlipCardState {
  if (pointerType !== "mouse" || state.isFlipped) return state;
  return { isFlipped: true, openedByHover: true };
}

export function onFlipPointerLeave(state: FlipCardState, pointerType: string): FlipCardState {
  if (pointerType !== "mouse" || !state.openedByHover) return state;
  return { isFlipped: false, openedByHover: false };
}

export function onFlipClick(state: FlipCardState): FlipCardState {
  return { isFlipped: !state.isFlipped, openedByHover: false };
}
