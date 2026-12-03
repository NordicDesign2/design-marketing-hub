# Design & Marketing Hub – Nordic Group

One place for the design and marketing team, with pages for sales, the warehouse and practitioners.

| Who | What they see | Login |
| --- | --- | --- |
| Design team (`team`, `admin`) | Overview, Design jobs, Requests, Print, Stock, Activity, Studio tools, and every portal | Yes |
| Sales (`sales`) | Sales portal: send a brief, follow their own requests, catalogue and signature links | Yes |
| Warehouse (`warehouse`) | Packing list for event kits, shelf counts | Yes |
| Practitioners / customers | Practitioner resources page (only items ticked "Show on the practitioner page") | No |

Every add, edit, delete and note is written to an audit log **on the server**, signed with the person who was signed in. Nobody can edit the log from the browser. Deleted items keep a copy of what was deleted in the log.

## Put it on Railway

1. Put this folder in a **private** GitHub repository.
2. In Railway: **New project → Deploy from GitHub repo** and pick it. Railway finds `package.json` and runs `npm start`.
3. **Add a volume** to the service, mounted at `/data`, so the database survives redeploys.
4. Under **Variables**, add:

   | Variable | Value |
   | --- | --- |
   | `SESSION_SECRET` | 40+ random characters (Railway's "Generate" button, or a password manager) |
   | `DATA_DIR` | `/data` |
   | `ADMIN_EMAIL` | your work email |
   | `ADMIN_PASSWORD` | a strong password (10+ characters). Change it after first sign-in. |
   | `ADMIN_NAME` | Gabby |

5. **Settings → Networking → Generate domain** (or add your own, e.g. `hub.nordic-labs.com`).
6. Open the address, sign in, then go to **People and passwords** to add colleagues with the right role. Send each person their temporary password privately.

Node 22.13 or newer is needed (Railway's default is fine). The database is SQLite, built into Node, so there is nothing else to install.

## Moving your data across from the claude.ai version

1. In the claude.ai hub, open **Studio tools → Copy backup**, and paste it into a file called `backup.json`.
2. Sign in to the Railway hub as admin, open the browser console on the hub page and run:

   ```js
   fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: prompt("Paste the backup") }).then(r => r.json()).then(console.log)
   ```

   Or ask Claude to do it with you. The history from claude.ai is not copied; the log starts fresh on Railway.

## Your other tools

Edit `public/config.js` → `links`. To host the Event Materials catalogue and Signature Studio on the same Railway site, copy their folders into `public/tools/catalogue/` and `public/tools/signature/` and set the links to `/tools/catalogue/` and `/tools/signature/`. With `catalogueInMenu: true`, the catalogue then opens **inside** the hub on its own page.

Note: anything in `public/` can be opened without signing in. Put only things there that are fine to be seen by anyone with the address, or ask Claude to put a tool behind the login.

## Settings worth knowing

- `public/config.js`: team names, job sections, statuses, print categories, markets, stock locations, links.
- Roles and what each can change: the `CAN` table near the top of `server.js`.

## Running it on your own computer

```bash
npm install
SESSION_SECRET=any-long-random-text ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=choose-a-password npm start
```

Then open http://localhost:3000.
