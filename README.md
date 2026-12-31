# Electricity Bill Tracker

Electricity Bill Tracker (formerly Solar Ledger) is a responsive electricity bill and solar net-metering tracker, rebuilt independently of ChatGPT Sites. It supports configurable distributors, energy analytics and automatic bill extraction with manual review. No original bills, credentials or personal records are included.

## Development
- Install Node.js 22 or newer.
- Run `npm install`, then `npm run dev`.
- Run `npm test` and `npm run build`.

## Deploy to Vercel
Import this GitHub repository in Vercel, select Vite, use `npm run build` and output directory `dist`. The default application uses local browser storage. Do not enter private bills on a shared browser.

## Optional private cloud storage
Create a Supabase project, run `supabase/schema.sql` in its SQL editor, and configure Email authentication. Add the variables shown in `.env.example` to Vercel and your local .env file. Use only the publishable/anon key, never a service-role key. Add the deployment URL to the Supabase Auth redirect allowlist. Sign in using an email link. Cloud records are scoped by row-level security to the signed-in user. With cloud enabled, local data is not automatically imported: export a JSON backup from local mode and restore it after login. Cloud saves require an active connection and explicit success confirmation; simultaneous editing on different devices is not supported.

## Calculation assumptions
Monthly billable energy estimate = max(0, import - export - opening surplus). Expected closing surplus = max(0, opening surplus + export - import). This is an arithmetic reconciliation, not an authoritative tariff calculation. Rates and any payout rate are user-supplied estimates. Annual cycle is 12 consecutive months starting at the selected month; reset behavior and actual settlement are determined by the utility. PDF text extraction is heuristic, requires manual review, and cannot read image-only scans. Uploaded PDFs are processed in the browser; original PDFs are not stored.

The original ChatGPT Sites source code and database are not included. Existing data must be migrated separately using a compatible JSON backup or manual entries.

## Official updates
The read-only announcements shown to every user are maintained in `src/officialUpdates.js`. To publish a website change, add an entry with a unique ID, version, ISO date, title, category and notes (optionally a source URL), update `package.json`, run `npm run changelog`, then commit to the production branch. The Vercel deployment publishes the new feed. Existing personal update records in ledger backups are retained for compatibility but are not displayed as official announcements.

## Release History

See the [complete changelog](CHANGELOG.md) for the history of features, improvements and maintenance releases.
