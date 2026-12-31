/** The public roadmap. Edit the lists here; the page at /roadmap/ reads them. */
export interface RoadmapItem {
  text: string;
  /** A quiet link shown under the item, to the homepage's hosted section. */
  link?: { label: string };
}

export interface RoadmapColumn {
  name: 'Now' | 'Next' | 'Later';
  items: RoadmapItem[];
}

export const ROADMAP_LEDE =
  'What is being built now, what comes next, and what comes later. No dates, because the order matters more than the calendar.';

export const ROADMAP: RoadmapColumn[] = [
  {
    name: 'Now',
    items: [
      { text: 'Usability sessions with five designers' },
      { text: 'Your agent reads the notes on a prototype, changes what they point at, and adds the result as the next version' },
    ],
  },
  {
    name: 'Next',
    items: [
      {
        text: 'Hosted Canon: share a project with a link, and comments from people who don’t have Canon',
        link: { label: 'Join the waitlist' },
      },
      { text: 'Add a prototype from a git repository: paste its localhost address, or pick the repository and choose from its prototype branches' },
      { text: 'Keep your library in a folder you choose' },
      { text: 'Canon as a downloadable Mac app' },
    ],
  },
  {
    name: 'Later',
    items: [
      { text: 'Start a prototype’s dev server from Canon' },
      { text: 'Compare two versions side by side' },
      { text: 'Team libraries' },
      { text: 'A GitHub app: notes on pull request previews, kept in sync with the Mac app' },
    ],
  },
];

export const ISSUES_URL = 'https://github.com/jamesmadson/canon/issues/new';
