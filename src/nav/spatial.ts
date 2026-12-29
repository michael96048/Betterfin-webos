export type Direction = "left" | "right" | "up" | "down";

interface Box {
  el: HTMLElement;
  cx: number;
  cy: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function visibleFocusables(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-focusable]")).filter((el) => {
    if (el.hasAttribute("disabled") || el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function boxes(elements: HTMLElement[]): Box[] {
  return elements.map((el) => {
    const rect = el.getBoundingClientRect();
    return {
      el,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
    };
  });
}

export function moveFocus(root: ParentNode, direction: Direction): HTMLElement | null {
  const items = boxes(visibleFocusables(root));
  if (!items.length) return null;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const current = items.find((item) => item.el === active) ?? items[0];
  if (!active || !items.some((item) => item.el === active)) {
    current.el.focus();
    return current.el;
  }

  let best: Box | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const item of items) {
    if (item.el === current.el) continue;
    const dx = item.cx - current.cx;
    const dy = item.cy - current.cy;
    if (direction === "left" && dx >= -8) continue;
    if (direction === "right" && dx <= 8) continue;
    if (direction === "up" && dy >= -8) continue;
    if (direction === "down" && dy <= 8) continue;
    const primary = direction === "left" || direction === "right" ? Math.abs(dx) : Math.abs(dy);
    const overlaps =
      direction === "left" || direction === "right"
        ? item.top < current.bottom && item.bottom > current.top
        : item.left < current.right && item.right > current.left;
    const secondary = overlaps
      ? 0
      : direction === "left" || direction === "right"
        ? Math.abs(dy)
        : Math.abs(dx);
    const score = primary + secondary * 2;
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }
  if (!best) return current.el;
  best.el.focus();
  best.el.scrollIntoView({ block: "nearest", inline: "nearest" });
  return best.el;
}

export function focusFirst(root: ParentNode, preferred?: string): void {
  const preferredEl = preferred ? root.querySelector<HTMLElement>(preferred) : null;
  const first = preferredEl ?? visibleFocusables(root)[0];
  first?.focus();
}

export function bindPointerFocus(root: HTMLElement): void {
  root.addEventListener("mouseover", (event) => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-focusable]");
    if (target && root.contains(target)) target.focus();
  });
}

export function isTextField(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}
