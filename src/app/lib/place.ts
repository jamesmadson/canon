/**
 * Where a popover opens so all of it is on screen: right of the pin and a
 * little above it, flipped to the left or upward when there is no room,
 * then held inside the view.
 */
export interface PlaceIn { x: number; y: number; w: number; h: number; viewW: number; viewH: number; gap?: number; lift?: number; margin?: number }

export function placePopover({ x, y, w, h, viewW, viewH, gap = 16, lift = 20, margin = 12 }: PlaceIn): { left: number; top: number } {
  let left = x + gap;
  if (left + w > viewW - margin) left = x - gap - w;
  let top = y - lift;
  if (top + h > viewH - margin) top = y + lift - h;
  const hold = (v: number, size: number, view: number) => Math.max(margin, Math.min(v, view - size - margin));
  return { left: hold(left, w, viewW), top: hold(top, h, viewH) };
}
