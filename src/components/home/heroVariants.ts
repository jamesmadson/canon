/** Data for the homepage hero's tabs. Text and muted tints only: no real logos and no brand colours. */

type Tint = 'sand' | 'sage' | 'clay' | 'slate' | 'lilac' | 'warm';

/**
 * The strip of tabs for the tabs hero, in order, each with the tint of its
 * small square. The first eight are the ones the loop opens with, so they have
 * readable titles, and each is one of the eight prototypes (its tint is its
 * project's: Web app slate, Marketing site sand, iPhone app sage). The rest
 * crowd in after them.
 */
export const TABS: Array<[string, Tint]> = [
  ['Pricing · Lovable', 'sand'],
  ['Dashboard · v0', 'slate'],
  ['Onboarding · Figma Make', 'sage'],
  ['localhost:5173', 'slate'],
  ['Today · Claude Code', 'sage'],
  ['Landing page · Bolt', 'sand'],
  ['settings-new.zip', 'slate'],
  ['Profile · Codex', 'sage'],
  ['Team thread · Slack', 'warm'],
  ['localhost:3000', 'warm'],
  ['Checkout · Figma Make', 'lilac'],
  ['Notes · Replit', 'lilac'],
  ['Empty state copy', 'sand'],
  ['Search results v2', 'sage'],
  ['localhost:4321', 'warm'],
  ['Sign up · Lovable', 'clay'],
  ['dashboard-old.zip', 'slate'],
  ['Table view · Codex', 'lilac'],
  ['Landing hero b', 'sand'],
  ['Billing · Vercel', 'sage'],
  ['Tab bar · Netlify', 'clay'],
  ['localhost:8080', 'warm'],
  ['Profile v4 final', 'slate'],
  ['Cards test · Bolt', 'lilac'],
  ['Notes by month', 'sand'],
  ['Filters · v0', 'sage'],
  ['Onboarding (2)', 'clay'],
  ['Pricing page · Lovable', 'slate'],
  ['Invite teammate · Figma Make', 'lilac'],
  ['Share dialog · Figma Make', 'sand'],
  ['Overview · localhost:3000', 'warm'],
  ['Team page v2', 'sage'],
  ['Export flow · Claude Code', 'clay'],
  ['Empty dashboard · v0', 'slate'],
];

/**
 * Which tab each of the eight cards comes out of, in the order the cards
 * appear (Dashboard, People, Settings, Landing page, Pricing, Onboarding,
 * Today, Profile), matched to the card's source. All eight are among the first
 * eight tabs, so a phone keeps them.
 */
export const TAB_OF_CARD = [1, 3, 6, 5, 0, 2, 4, 7];

/** A phone shows this many tabs at most. */
export const PHONE_TABS = 12;
