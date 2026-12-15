// Sample data for the test copy. Every name, product and note here is made up.
// Fieldwork is an imaginary research tool built by an imaginary studio.
// Captures are drawings of the pages, rendered at 1280 by 800, with a tablet and a phone version of each.
const C = (n) => `caps/${n}.jpg`;

export const projects = [
  { id: 'fw', name: 'Fieldwork' },
  { id: 'fw-web', name: 'Web app', parent: 'fw' },
  { id: 'fw-site', name: 'Marketing site', parent: 'fw' },
  { id: 'ds', name: 'Design system' },
];

// at is where the note sits on the capture, as a percentage across and down.
const note = (screen, who, name, when, text, at) => ({ screen, who, name, when, text, at });

export const protos = [
  // ---------------- Fieldwork / Web app ----------------
  {
    id: 'checkout', title: 'Checkout', project: 'fw-web', kind: 'web', source: 'localhost:5173', branch: 'prototype-checkout', size: [1280, 800],
    versions: 3, starred: true, cap: C('checkout-c'),
    screens: [{ id: 'pay', title: 'Checkout', text: 'Pay for a team plan. Card form beside an order summary, total of 48 dollars.', cap: C('checkout-c'), col: 0, row: 0 }],
    links: [], flows: [],
    notes: [
      note('pay', 'MC', 'Maya', 'today', 'The pay button should repeat the total. Keep it, it reads well.', [52, 65]),
      note('pay', 'SO', 'Sam', 'yesterday', 'Card number placeholder looks like real input. Make it lighter.', [31, 43]),
      note('pay', 'PR', 'Priya', '3 days ago', 'Version b put the summary first. It made the form feel like an afterthought.', [80, 36]),
    ],
  },
  {
    id: 'dashboard', title: 'Dashboard', project: 'fw-web', kind: 'web', source: 'v0.app/chat/…', branch: 'prototype-dashboard', size: [1280, 800],
    versions: 1, cap: C('dashboard'),
    screens: [
      { id: 'overview', title: 'Overview', text: 'This week in the field. Active studies, sessions and a bar chart of sessions by week.', cap: C('dashboard'), col: 0, row: 0 },
      { id: 'profile', title: 'Profile', text: 'Name, email and three notification switches.', cap: C('settings'), col: 1, row: 0 },
    ],
    links: [['overview', 'profile', 'Profile']], flows: [{ name: 'Check your settings', path: ['overview', 'profile'] }],
    notes: [
      note('overview', 'PR', 'Priya', 'today', 'The chart needs a label on the y axis before we show it to the studio.', [24, 50]),
      note('overview', 'SO', 'Sam', 'last week', 'Active studies should link to the list.', [26, 24]),
    ],
  },
  {
    id: 'search', title: 'Search', project: 'fw-web', kind: 'web', source: 'lovable.app/…', branch: 'prototype-search', size: [1280, 800],
    versions: 2, cap: C('search-v2'),
    screens: [{ id: 'results', title: 'Results', text: 'Search across studies for parking near the clinic, with filters and a result count.', cap: C('search-v2'), col: 0, row: 0 }],
    links: [], flows: [],
    notes: [note('results', 'MC', 'Maya', '2 days ago', 'The result count in version 2 helps. Add how many sessions each study has.', [23, 32])],
  },

  // ---------------- Fieldwork / Marketing site ----------------
  {
    id: 'pricing', title: 'Pricing', project: 'fw-site', kind: 'web', source: 'localhost:4000', branch: 'prototype-pricing', size: [1280, 800],
    versions: 1, starred: true, cap: C('pricing'),
    screens: [
      { id: 'plans', title: 'Plans', text: 'Pick a plan for your team. Solo, Team and Studio, with an annual switch.', cap: C('pricing'), col: 0, row: 0 },
      { id: 'buy', title: 'Checkout', text: 'The Team plan checkout, three seats.', cap: C('checkout-a'), col: 1, row: 0 },
    ],
    links: [['plans', 'buy', 'Choose Team']], flows: [{ name: 'Buy the Team plan', path: ['plans', 'buy'] }],
    notes: [
      note('plans', 'SO', 'Sam', 'today', 'Highlight the Team card more. It is the one most people should pick.', [50, 45]),
      note('plans', 'PR', 'Priya', 'yesterday', 'Annual toggle needs a clearer on state.', [54, 31]),
    ],
  },

  // ---------------- Design system ----------------
  {
    id: 'settings', title: 'Settings form', project: 'ds', kind: 'web', source: 'fieldwork-settings.zip', branch: 'prototype-settings', size: [1280, 800],
    versions: 1, cap: C('settings'),
    screens: [{ id: 'profile', title: 'Profile', text: 'A settings page pattern. Side list, text fields and switches.', cap: C('settings'), col: 0, row: 0 }],
    links: [], flows: [],
    notes: [note('profile', 'MC', 'Maya', '4 days ago', 'Switch labels should sit closer to their switches.', [62, 66])],
  },
  {
    id: 'summary', title: 'Order summary', project: 'ds', kind: 'web', source: 'localhost:5173', branch: 'prototype-order-summary', size: [1280, 800],
    versions: 1, cap: C('checkout-b'),
    screens: [{ id: 'sum', title: 'Summary first', text: 'The order summary on the left with the payment form on the right.', cap: C('checkout-b'), col: 0, row: 0 }],
    links: [], flows: [],
    notes: [note('sum', 'PR', 'Priya', 'last week', 'Tax line is too quiet. Use the muted text token.', [28, 40])],
  },
  {
    id: 'tour', title: 'Welcome tour', project: 'ds', kind: 'web', source: 'localhost:5173', branch: 'prototype-tour', size: [1280, 800],
    versions: 1, cap: C('tour'),
    screens: [{ id: 'welcome', title: 'Welcome', text: 'Welcome to Fieldwork. A centered card with three steps and a skip link.', cap: C('tour'), col: 0, row: 0 }],
    links: [], flows: [], notes: [],
  },
];

// ---------------- A stress test for a big project ----------------
// Open /try/?many=35 to add 35 more made-up prototypes to Fieldwork / Web app (up to 200), to see how
// the project view, Fit, Cmd K and the Move to menu hold up with a lot in one place. Without the flag the
// sample stays as it is. The captures are reused from the prototypes above.
const EXTRA_NAMES = ['Onboarding', 'Invite teammates', 'Billing history', 'Study list', 'New study', 'Participant profile', 'Session notes', 'Consent form',
  'Calendar', 'Recruit screener', 'Insights board', 'Tag manager', 'Export report', 'Empty states', 'Sign in', 'Password reset', 'Team settings',
  'Notifications', 'Audit log', 'Integrations', 'API keys', 'Upgrade prompt', 'Usage limits', 'Search filters', 'Saved views', 'Activity feed',
  'File upload', 'Video player', 'Transcript editor', 'Highlight reel', 'Share dialog', 'Comments panel', 'Keyboard shortcuts', 'Help centre',
  'Status page', 'Mobile nav', 'Dark mode toggle', 'Command menu', 'Data table', 'Date picker'];
const EXTRA_CAPS = ['checkout-a', 'dashboard', 'pricing', 'search-v1', 'settings', 'tour', 'checkout-b', 'search-v2', 'checkout-c'];
const EXTRA_PEOPLE = [['MC', 'Maya'], ['SO', 'Sam'], ['PR', 'Priya']];
const EXTRA_WHEN = ['today', 'yesterday', '2 days ago', 'last week'];
export function manyProtos(n, project = 'fw-web') {
  const count = Math.max(0, Math.min(200, Math.floor(Number(n) || 0)));
  return Array.from({ length: count }, (_, i) => {
    const base = EXTRA_NAMES[i % EXTRA_NAMES.length], round = Math.floor(i / EXTRA_NAMES.length);
    const title = round ? `${base} ${round + 1}` : base, slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const cap = C(EXTRA_CAPS[i % EXTRA_CAPS.length]), [who, name] = EXTRA_PEOPLE[i % 3];
    return {
      id: `extra-${i + 1}`, title, project, kind: 'web', source: 'localhost:5173', branch: `prototype-${slug}`, size: [1280, 800],
      versions: 1 + (i % 3), age: i % 4, starred: i % 11 === 4, cap,
      screens: [{ id: 'main', title, text: `${title}, a made-up screen for the stress test.`, cap, col: 0, row: 0 }],
      links: [], flows: [],
      notes: i % 4 === 1 ? [note('main', who, name, EXTRA_WHEN[i % EXTRA_WHEN.length], `A note on ${title}.`, [40, 40])] : [],
    };
  });
}
