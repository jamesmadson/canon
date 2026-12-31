/** Random ids and hashes. */

export const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
/** 128 random bits as 32 hex digits. */
export const randomId = () => hex(crypto.getRandomValues(new Uint8Array(16)));
export const sha256 = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
