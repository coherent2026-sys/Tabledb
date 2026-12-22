# India Buyer Ecosystem Intelligence Platform — Database

A web view of the CMI **India Target Buyer Database** (150 entries) in Coherent Market Insights branding.

- One tab per sheet: **End Users (67)**, **EPC / Engineering Firms (45)**, **OEMs / System Integrators (28)**, **Channel Partners (10)**
- Every column from the workbook, with the same grouped headers
- Search across all fields, filter by priority (P1/P2/P3), sort any column (click a header)
- Click a row to open the full record: contact, why a fit, pitch, next action, notes, all fields
- Export the rows shown to CSV

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

## Update the data

1. Replace `data/source.xlsx` with the new workbook. Keep the same sheet names and header layout.
2. Commit and push. The host rebuilds automatically, and `npm run build` re-reads the Excel file.

## Build and deploy

```bash
npm run build      # outputs a static site to dist/
```

`dist/` is a plain static site. Hosts that build from GitHub (Vercel, Netlify, Cloudflare Pages, etc.):

| Setting | Value |
|---|---|
| Framework | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 20 or newer (`.nvmrc` pins 22) |

You can also upload `dist/` to any web server.

> **Note:** This repository is public and includes `data/source.xlsx`, and the site has no login, so the
> contact details (names, emails, phone numbers) can be seen by anyone with the repo or site URL.
> Search engines are told not to index the site (`robots.txt` and a `noindex` meta tag).

## Project structure

```
data/source.xlsx          Source workbook
scripts/build-data.mjs    Excel → public/data/buyers.json (runs on dev/build)
src/                      React app (App, DataTable, DetailDrawer)
public/                   Logo, favicon, robots.txt
```
