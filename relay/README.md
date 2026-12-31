# Canon review relay

Review links for Canon's demo (D-165). From the sample project in Canon's
hosted app, a person shares one prototype as a link. Anyone with the link
opens it in a browser, with no install and no account, and pins comments
on it. Canon pulls the comments back in as notes.

It is one Cloudflare Worker with no runtime dependencies.

## What it stores

- **Files** in R2 (`canon-review-files`): the stored copy of the shared
  prototype, under the link's id.
- **Links** in D1 (`canon-review`): name, entry page, width, the notes
  shared with it, sizes, when it was made and when it ends, and the
  SHA-256 of the owner key. The owner key itself is kept only in the
  person's Canon.
- **Comments** in D1: the reviewer's name, the text, where on the page it
  sits (`px` from 0 to 1 across, `py` in pixels down, and the anchor
  element when there is one), the page, and when.

- **Rate counts** in D1: one row for each link made or comment posted,
  under a SHA-256 of the caller's address and a secret salt. The address
  itself is never stored, and the daily sweep drops rows after a day.

Nothing else: no accounts, cookies or analytics. A reviewer's
name stays in their own browser's localStorage between visits.

## Limits

| What | Limit |
| --- | --- |
| Link id, owner key | 128 random bits each |
| One link | 50 MB and 2000 files |
| All live links together | 5 GB, then new links get 507 |
| New links from one network | 10 an hour and 30 a day, then 429 with `Retry-After` |
| Comment text | 1 to 2000 characters |
| Reviewer name | 1 to 60 characters |
| Comments | 60 a minute on each link, and 30 a minute from one network across links |
| Link life | 30 days, then a daily sweep removes it with its files and comments |

The API answers Canon's app origins only: `https://jamesmadson.github.io`
and `http://localhost` on any port. The review page posts from its own
origin. Shared files are served with a sandbox policy, so a prototype's
own scripts run on an opaque origin and can't read the review page. The
policy also keeps them to their own folder: a shared page loads and sends
nothing outside `/r/<id>/files/`, so fonts or scripts from another site
do not load. It can still follow a link away. Every answer says
`nosniff`, and a file path with `..`, a leading slash, a backslash or a
control character is refused.

## API

- `POST /api/links`: multipart, a `manifest` part (JSON: `name`, `entry`,
  `width`, `notes`) and one `file:<path>` part per file. Answers
  `{ id, ownerKey, url }`.
- `GET /api/links/:id`: name, entry, width, notes, created, expires.
- `GET /api/links/:id/comments?since=<iso>` and `POST` with
  `{ name, text, px, py, anchor?, page? }`.
- `DELETE /api/links/:id` with `Authorization: Bearer <ownerKey>`.
- `GET /r/:id/`: the review page. `GET /r/:id/files/<path>`: a file.

An ended or deleted link answers 410 or 404, and its page says the link
has ended.

## Deploy

Once, to sign in to Cloudflare:

```sh
npx wrangler login
```

Then, from this folder:

```sh
npm run deploy
```

Set the salt for address hashes once, with any long random value:

```sh
openssl rand -hex 32 | npx wrangler secret put IP_SALT
```

Without it, as in local development, the Worker makes a salt and keeps it
in D1. A network is one IPv4 address or one IPv6 /64.

Wrangler creates the R2 bucket and the D1 database on the first deploy,
and the Worker creates its tables on its first request. The address is
`https://canon-review.<your-subdomain>.workers.dev`. If it differs from
the default in Canon, change `RELAY_URL` in `src/app/lib/review.ts`, or
build the site with `PUBLIC_RELAY_URL` set to the address.

## Develop

```sh
npm install
npm run dev     # wrangler dev --local, with local R2 and D1
npm test        # vitest: the API on in-memory R2 and D1 (sql.js), the review page in jsdom
```

To try it end to end, build the site with
`PUBLIC_RELAY_URL=http://localhost:8787 npx astro build`, open the app,
choose Try the sample project, and use Share for review in the More menu.
`scripts/e2e.mjs` does that run in Chrome and saves screenshots. It needs
a playwright-core folder in `PLAYWRIGHT_CORE`, and before each picture it
waits for animations to end and fails if any pin is faint or small.
