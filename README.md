# ShowBook

Show planning for Ortiz&Co.: shows, tasks, teams, floor plans, contracts and a calendar, shared by everyone who signs in.

The site runs on Vercel with its own database and Microsoft 365 sign-in, set up the same way as Contract Builder. The earlier drafts inside Claude are separate and do not share data with it.

## Set up

1. **Database.** In the Vercel project, open Storage, add Neon (Postgres) and connect it to this project. That fills in `DATABASE_URL`. The tables are created on first use.
2. **Sign-in.** In the Microsoft Entra admin center, register an app for this organization only, with the Web redirect address `https://showbook.ortizandco.com/api/auth/callback`, then create a client secret.
3. **Settings.** In Vercel, under Settings, Environment Variables, add:

| Name | Value |
| --- | --- |
| `ENTRA_TENANT_ID` | Directory (tenant) ID, not the domain name |
| `ENTRA_CLIENT_ID` | Application (client) ID |
| `ENTRA_CLIENT_SECRET` | The secret's Value. Mark it Sensitive |
| `ADMIN_EMAILS` | Microsoft sign-in addresses of the administrators, separated by commas |

4. **Redeploy**, sign in as an administrator, open Data and import the data file.

Until every setting is there, the site shows a setup page and nothing else.

## Who can do what

Anyone who can sign in to the organization's Microsoft 365 can see, change and delete shows and files. Administrators can also import data and download backups. To limit who can sign in, turn on "Assignment required" for the app in Entra.

## Where things are

| Path | What it is |
| --- | --- |
| `index.html` | The app |
| `merge.js` | Combines two people's changes to one show. Used by the page and the server |
| `middleware.js` | Blocks every page and file until someone signs in |
| `api/` | Sign-in, reading, saving, files, import and backup |
| `lib/` | Sessions, database and the sign-in screen (`screen.js`) |
| `import/` | The Data page |
| `pdf.min.js`, `pdf.worker.min.js` | pdf.js 4.10.38 (legacy build, Apache 2.0), unchanged |

- The site is always light, whatever the device is set to.
- Never commit a data file or backup: they hold client details. `.gitignore` skips the usual names.
- Earlier versions of shows (at most one an hour) and every deleted show are kept in the `doc_history` table.
- Uploaded files are kept in the database (`file_parts`), up to 25 MB each. They are not in the backup file, and removing a file from a show does not delete it from the database.
- Changing the client secret signs everyone out. Microsoft secrets expire, so note the date.

## Design changes from Claude

Design changes are tried out in the "ShowBook design" artifact in Claude: the same page as the live site, with made-up shows. Nothing changed there is live until the site owner asks for it to be pushed.

1. Get the artifact's current `index.html` and run `python3 design/sync.py in <that file>`. It stops if the two pages no longer line up.
2. Read the diff. Check that saving, sign-in and existing shows still work, and add any server changes a new feature needs (`isDoc` in `lib/db.js` checks the shape of a show).
3. Show the site owner what will change. Push to `main` only after a yes.
4. After changing the live page any other way, run `python3 design/sync.py out <folder>` and update the artifact, so the two match. First check the artifact for changes that are not live yet, so nothing is lost.
