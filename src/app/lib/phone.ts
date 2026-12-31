/** The two questions the app asks about the window. Both strings match the media queries in app.css. */
export const PHONE = '(max-width: 760px)';
/** A phone, or any screen used by finger, where keyboard shortcuts are out of reach. */
export const TOUCH = `${PHONE}, (pointer: coarse)`;

export const matches = (query: string): boolean => typeof matchMedia === 'function' && !!matchMedia(query)?.matches;
