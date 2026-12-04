# Design & Marketing Hub – Nordic Group

One place for the design and marketing team, with pages for Practitioner Support, the warehouse, translators and practitioners.

## Who sees what

| Team (role) | What they see | Login |
| --- | --- | --- |
| Design (`design`), Marketing (`marketing`), Admin (`admin`) | Everything: overview, requests, design jobs, social, translations, events, materials catalogue, print, stock takes, resources, team views. Admins also manage people. | Yes |
| Practitioner Support (`sales`) | Their own page (send a brief, follow requests, copy the practitioner page link), events, materials catalogue, translations (read only), resources except Links | Yes |
| Translators (`translator`) | Their own translation jobs and workspace, events, materials catalogue, resources except Links | Yes |
| Warehouse (`warehouse`) | Packing and dispatch, materials catalogue with stock levels, stock takes (by country and location), speakers, email signature | Yes |
| Practitioners | Materials to download, test kit instructions, Speakers and Educators (the front-facing bio only) | No |

- Only the hub owner (the `ADMIN_EMAIL` account) can change someone's team or make someone an admin.
- New people can be added without a password: the hub gives a one-time link (14 days) for them to choose their own.
- Every add, edit and delete is written to an audit log on the server, signed with the person who did it.

## How it's put together

```
server.js              Express server: sign-in, roles (the CAN table), data API, audit log, speakers access
public/index.html      The page shell
public/config.js       Team names, sections, statuses, print categories, markets, stock locations, links
public/js/store.js     Saving and loading: the Railway server, or claude.ai storage when run as a claude.ai artifact
public/js/hub.js       Every page of the hub
public/css/hub.css     Styles (Nordic design system)
public/cat/            Event materials catalogue: data and pictures
public/data/           Print quotes, PDF map, test kit instruction list
public/ti/             Test kit instruction PDFs
public/speakers/img/   Small round speaker photos (public)
private/speakers.json  All speakers and every bio version (signed-in colleagues only)
private/speakers-hires High-resolution headshots (signed-in colleagues only)
public/vendor/         pdf.js and SheetJS (bundled, don't edit)
```

Anything in `public/` can be opened by anyone with the address. Speaker bios other than the front-facing one, archived bios and high-resolution headshots live in `private/` and are only served to signed-in colleagues.

## Put it on Railway

1. Keep this repository **private** on GitHub (it holds print prices and colleague details).
2. In Railway: **New project → GitHub repository** and pick it. Railway runs `npm start`.
3. Add a **volume** mounted at `/data`, so the database survives updates.
4. Under **Variables**:

   | Variable | Value |
   | --- | --- |
   | `SESSION_SECRET` | 40+ random characters |
   | `DATA_DIR` | `/data` |
   | `ADMIN_EMAIL` | the hub owner's work email |
   | `ADMIN_PASSWORD` | a password of 10+ characters |
   | `ADMIN_NAME` | Gabby |

5. **Settings → Networking → Generate domain** (port 8080).

Every push to `main` on GitHub updates the live hub automatically.

## Moving data across from the claude.ai version

In the claude.ai hub: **Resources → Links**, bottom of the page, **Copy everything**. In the Railway hub: same place, paste into **Bring in a backup**. Links to files stored inside claude.ai are left out.

## Running it on your own computer

```bash
npm install
cp .env.example .env     # then put your email and a password in .env
npm run dev              # http://localhost:3000, restarts when you save a file
```

Node 22.13 or newer is needed. The database is SQLite, built into Node; your local data is kept in `data/` and never uploaded.

## Keeping the code tidy

- Formatting: `npx prettier --write .` (settings in `.prettierrc.json`).
- The code was last checked with ESLint (no unused code, no undefined names) and every page tested for every team in December 2026.

## Still to do

- Uploads on Railway (artwork, headshots, translator files): currently only in the claude.ai version.
- Material downloads from the Google Drive filing system.
