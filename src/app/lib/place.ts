/**
 * Where a popover opens so all of it is on screen: right of the pin and a
 * little above it, flipped to the left or upward when there is no room.
 * When neither side has room, the side with more of it is used, so the
 * popover covers the pin as little as it can. It is then held inside the
 * view. `viewX` and `viewY` are where the view starts, in the popover's own
 * coordinates, for a view that reaches beyond the box the popover is placed in.
 */
export interface PlaceIn { x: number; y: number; w: number; h: number; viewW: number; viewH: number; viewX?: number; viewY?: number; gap?: number; lift?: number; margin?: number }

export function placePopover({ x, y, w, h, viewW, viewH, viewX = 0, viewY = 0, gap = 16, lift = 20, margin = 12 }: PlaceIn): { left: number; top: number } {
  const minX = viewX + margin, maxX = viewX + viewW - margin;
  const minY = viewY + margin, maxY = viewY + viewH - margin;
  const right = x + gap, left = x - gap - w;
  const fitsRight = right + w <= maxX;
  const fitsLeft = left >= minX;
  const side = fitsRight || (!fitsLeft && maxX - right >= x - gap - minX) ? right : left;
  let top = y - lift;
  if (top + h > maxY) top = y + lift - h;
  const hold = (v: number, size: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi - size));
  return { left: hold(side, w, minX, maxX), top: hold(top, h, minY, maxY) };
}
