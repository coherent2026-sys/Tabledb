# India Buyer Ecosystem Intelligence Platform — Database

A web view of the CMI **India Target Buyer Database** (150 entries) in Coherent Market Insights branding.

- One tab per sheet: **End Users (67)**, **EPC / Engineering Firms (45)**, **OEMs / System Integrators (28)**, **Channel Partners (10)**
- Every column from the workbook, with the same grouped headers
- Search across all fields, filter by priority (P1/P2/P3), sort any column (click a header)
- Click a row to open the full record: contact, why a fit, pitch, next action, notes, all fields
- Export the rows shown to CSV

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

## Data file (not in git)

The source workbook contains personal contact details, so it is **not committed** to this repository
(`*.xlsx` and `data/` are git-ignored). Before running or building:

1. Create a `data/` folder in the project root.
2. Copy the CMI workbook into it as `data/source.xlsx`. Keep the same sheet names and header layout.
3. Run `npm run dev` or `npm run build`. Both re-read the Excel file automatically.

## Build and deploy

```bash
npm run build      # outputs a static site to dist/
```

Because the workbook is not in the repo, **build locally** (with `data/source.xlsx` in place) and upload the
`dist/` folder. Connecting the repo to a host's automatic build won't work on its own: the build stops with
"Workbook not found". `dist/` is a plain static site, so any static host works:

| Host | Settings |
|---|---|
| **Netlify** | Drag and drop the `dist/` folder at app.netlify.com/drop, or `npx netlify deploy --prod --dir=dist` |
| **Vercel** | `npx vercel deploy dist --prod` |
| **Cloudflare Pages** | Upload `dist/` with "Direct Upload" |
| **Any web server / IIS / Nginx / cPanel** | Upload the contents of `dist/` |

> **Note:** The site has no login, so anyone with the URL can see the contact details (names, emails, phone numbers).
> Search engines are told not to index it (`robots.txt` and a `noindex` meta tag), but that doesn't stop direct access.

## Project structure

```
data/source.xlsx          Source workbook (git-ignored, add manually)
scripts/build-data.mjs    Excel → public/data/buyers.json (runs on dev/build)
src/                      React app (App, DataTable, DetailDrawer)
public/                   Logo, favicon, robots.txt
```
