export const KEY = {
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  ENTER: 13,
  ESC: 27,
  BACK: 461,
  BACKSPACE: 8,
  PLAY: 415,
  PAUSE: 19,
  PLAYPAUSE: 10252,
  STOP: 413,
  REWIND: 412,
  FF: 417,
} as const;

export function isBackKey(event: KeyboardEvent): boolean {
  return event.keyCode === KEY.BACK || event.keyCode === KEY.ESC || event.key === "BrowserBack" || event.key === "GoBack";
}

export function isEnterKey(event: KeyboardEvent): boolean {
  return event.keyCode === KEY.ENTER || event.key === "Enter";
}
