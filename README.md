<div align="center">
  <img src="public/meter-logo.svg" width="72" alt="">
  <h1>Electricity Bill Tracker</h1>
  <p>Track electricity bills, follow solar exports and check how much energy credit carries into next month.</p>
  <p>
    <strong><a href="https://electricity-bill-tracker-psi.vercel.app/">Open the app</a></strong> ·
    <a href="#explore-the-app">Screenshots</a> ·
    <a href="#run-locally">Local setup</a> ·
    <a href="CHANGELOG.md">Release history</a>
  </p>
</div>

![Annual dashboard showing ten recorded months, grid imports and exports, surplus, household consumption and estimated solar savings](docs/screenshots/dashboard.png)

*All screenshots use fictional readings from a 3 kW rooftop solar installation. No original bills, account credentials or personal records are included.*

## Explore the app

Electricity Bill Tracker, formerly **Solar Ledger**, helps households with net metering reconcile their monthly bills. Choose your electricity distributor, set the first month of your annual cycle and enter your tariff settings. You can start with a single bill.

### Where did the surplus go?

In the example above, the household imported **2,450 kWh** and exported **2,944 kWh** over ten recorded months. With no opening credit or adjustments, that leaves **494 kWh** to carry forward.

![Energy Flow chart with monthly imports in green and exports in gold. June imports exceed exports and January and February have no bills.](docs/screenshots/flow.png)

June tells a different story. The household imported 405 kWh and exported 292 kWh, using **113 kWh of earlier credit**. Hover over a month or tap its bars to see the readings. A dash means the bill is missing, so January and February do not count as zero consumption.

| What you want to check | Where to look |
| --- | --- |
| How much electricity did my home use, including solar? | **Dashboard** combines grid readings with solar generation and shows estimated energy-charge savings. |
| Can I check this month before the bill arrives? | **Monthly bills** accepts provisional meter readings. An asterisk marks figures that include them. |
| Why did my bill change? | **Bill comparison** puts two final bills from the same annual cycle side by side, including energy, surplus and charges. |
| Does the utility's closing balance add up? | **Alerts** shows the calculation behind a discrepancy so you can check the reported readings. |
| How do I keep a yearly record? | **Monthly bills** lets you print records or export reports as PDF or Excel. Use a JSON backup to restore the ledger later. |

<details>
<summary><strong>Monthly bills · Enter readings, review imports and export records</strong></summary>

Select **Add New Bill** for manual entry or **Upload PDF** for a supported text-based bill. Check every extracted value before saving. Select a recorded month to open its dashboard.

![Monthly bills with current readings, bill entry, monthly records, filters and export controls](docs/screenshots/bills.png)

</details>

<details>
<summary><strong>Bill comparison · Compare energy use and charges</strong></summary>

The example compares November and December. December's grid imports rose while exports fell, so the household added fewer units to its surplus.

![November and December comparison showing changes in imports, exports, net usage and actual bill amount](docs/screenshots/compare.png)

</details>

<details>
<summary><strong>Mobile dashboard · Check the annual balance on a phone</strong></summary>

<p align="center">
  <img src="docs/screenshots/mobile.png" width="330" alt="Phone dashboard with import, export, net usage and surplus cards above the month-over-month comparison">
</p>

</details>

## How the tracker calculates your balance

All energy figures below are in kWh. Opening surplus is the credit carried into the billing month.

| Measure | Calculation |
| --- | --- |
| Net grid usage | `import − export` |
| Household consumption | `import + solar generation − export` |
| Estimated billable units | `max(0, import − export − opening surplus)` |
| Expected closing surplus | `max(0, opening surplus + export − import)` |

A negative net usage figure means you exported more than you imported. The tracker keeps the utility's reported balance separate from the calculated balance. Estimated solar savings compare energy charges with and without solar.

These calculations help reconcile a bill. Your utility determines the actual tariff, credit resets and settlement. The tracker uses your configured rates and payout estimates over 12 consecutive months starting in your chosen month.

## Data and privacy

- **Local mode** stores records in the current browser by default. Avoid entering private bills on a shared browser. Export a JSON backup before clearing browser data or changing devices.
- **Cloud mode** uses Supabase authentication and row-level security. One application session per account can access the ledger at a time. A new sign-in replaces the previous session. Cloud saves require an active connection, so wait for confirmation before closing the page. Simultaneous editing across devices is unsupported.
- **PDF imports** run in the browser. The app does not store the original PDF. Extraction depends on the layout, requires manual review and cannot read image-only scans.

The app was rebuilt independently of ChatGPT Sites. The original Sites source code and database are not included. To move from Sites, restore a compatible JSON backup or enter the records manually. To move from local mode to cloud storage, export a JSON backup first, then sign in and restore it. Local records are not imported automatically.

## Run locally

Install **Node.js 22 or newer**. No Supabase account is required for local mode.

```sh
git clone https://github.com/ashutosh825/electricity-bill-tracker.git
cd electricity-bill-tracker
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm install` when intentionally updating dependencies and the lockfile.

### Test and build

```sh
npm test
npm run changelog:check
npm run build
```

The production build goes into `dist/`. For browser checks, install Playwright, PyMuPDF and openpyxl in a Python environment, then run the following after building in local mode.

```sh
python -m pip install playwright pymupdf openpyxl
python -m playwright install chromium
python tests/responsive_smoke.py
python tests/maintenance.py
python tests/session_regression.py
```

The session suite simulates authentication and network responses. Verify real sign-in and Realtime notifications separately when configuring a Supabase project.

## Deploy to Vercel

Import the GitHub repository into Vercel and select **Vite**. Use `npm run build` as the build command and `dist` as the output directory. Without Supabase environment variables, each browser keeps its own local ledger.

### Optional private cloud storage

For a **new Supabase project**, use the SQL Editor and follow the order below. The base schema alone does not provide the session functions required by the current app.

1. Run [the ledger schema](supabase/schema.sql), then [prepare the session registry and functions](supabase/migrations/20261231_01_single_session_prepare.sql). Review the migration before use, especially if your project already uses a schema named `private`.
2. Enable email authentication and add the deployment URL and any local development URLs to the Supabase Auth redirect allowlist. Configure Google OAuth separately if needed.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel and your local `.env`, following [the example](.env.example). Use only a publishable or anon key. **Never expose a service-role key to the browser.**
4. Redeploy or restart Vite. Sign in with a test account using email and password or an enabled email link. Verify session registration and confirm the test ledger loads and saves.
5. Run [the session enforcement migration](supabase/migrations/20261231_02_single_session_enforce.sql) before opening the app to users. Sign in from a separate browser profile with the same test account. Verify that the earlier session loses access and the new session can still save.

For an existing installation, check which migrations have already run. Do not rerun the base schema or apply rollback scripts as setup steps.

## Official updates and release history

The read-only **Official Updates** feed comes from [the release registry](src/officialUpdates.js). Personal update records in older backups are retained for compatibility and stay out of the public feed.

To publish a release, add one entry with a unique ID, version, ISO date, title, category and notes. Include a source URL if relevant. Synchronise `package.json` and `package-lock.json`, run `npm run changelog`, then run the tests and build checks above. Commit the approved changes together to the production branch. Vercel publishes the updated feed on deployment.

Browse the [complete changelog](CHANGELOG.md) or [open release history in the app](https://electricity-bill-tracker-psi.vercel.app/?tab=updates&history=all).
