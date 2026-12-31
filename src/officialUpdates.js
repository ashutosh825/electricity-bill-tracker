// Published by the site maintainer through GitHub. Never read announcements
// from individual user ledgers. Add a new entry whenever releasing a feature.
// Dates are ISO calendar dates; entries with the same date retain file order.
export const officialUpdates = [
  {"id":"save-recovery-hindi-2026-12-31","date":"2026-12-31","title":"Safer retries and Hindi distributor names","category":"Website","notes":"If you edit a bill after a connection interruption, saving now checks the latest changes before confirming success. Annual PDFs can also display distributor names in Hindi."},
  {"id":"safer-sync-reports-monthly-projections-2026-12-31","date":"2026-12-31","title":"Safer synchronisation, improved reports and monthly projections","category":"Website","notes":"Electricity Bill Tracker now offers improved protection against conflicting changes across devices using conditional cloud saves and a conflict review dialog, clearer offline and recovery guidance, stronger duplicate PDF classification, and much smaller PDF font downloads with full ₹ support. Individual monthly dashboards now display projected month-end consumption for provisional readings, and Monthly bills, individual dashboards and bill summaries include dedicated print-friendly layouts."},
  {"id":"smarter-insights-annual-reports-reliability-2026-12-31","date":"2026-12-31","title":"Smarter insights, annual reports and a more reliable experience","category":"Website","notes":"This release adds month-over-month comparison indicators, missing bill reminders, estimated month-end consumption for provisional readings, duplicate PDF detection, and local PDF and Excel annual summary exports. Navigation now syncs with shareable URL parameters, Monthly bills keeps grouped headers visible while scrolling, and dashboard metrics animate smoothly with improved mobile spacing and loading placeholders. Editable forms now warn before discarding unsaved changes, and toast notifications, retry controls, offline detection, session expiry warnings, a back-to-top button, quick alert actions, and animated empty states make the app more dependable. Performance has also been improved with lazy loading for secondary views and export tools."},
  {"id":"smooth-loading-origin-dialogs-interactive-alerts-nav","date":"2026-12-30","title":"Smoother navigation, interactive alerts and improved loading experience","category":"Website","notes":"Electricity Bill Tracker now opens with a smoother loading experience. Popups expand from their originating controls and return when closed. Reconciliation alerts now provide detailed calculations and explanations, while navigation between pages includes refined transitions."},
  {"id":"motion-chart-and-loading-feedback","date":"2026-12-30","title":"Energy flow details and smoother loading","category":"Website","notes":"Hover over, tap or focus a month in Energy flow to see import, export and net usage. Sign-in progress and dashboard placeholders show when data is loading. Monthly records now transition between filters, and tariff controls have more even spacing. Manage animations in Account settings under Appearance & Motion."},
  {"id":"idle-signout-and-reading-feedback","date":"2026-12-30","title":"Automatic sign-out and clearer reading updates","category":"Website","notes":"After 15 minutes of inactivity across tabs in this browser, you’ll be signed out. Save edits before stepping away. Update readings now flags decreases beside each field and shows progress while saving instead of displaying import and export totals. Select an alert in Monthly bills for details. Choose a year, then a month for bill comparisons. The navigation highlight slides between tabs, and custom tariff rates are now in Preferences."},
  {"id":"repeat-dashboard-motion-left-sign-out","date":"2026-12-25","title":"Replaying dashboard animations and familiar sign-out alignment","category":"Website","notes":"Sign out is left-aligned again in the sidebar and mobile menu. Dashboard metric cards, sparklines, annual coverage and energy flow bars animate whenever their respective elements return to the viewport after leaving it completely. Animation speeds, recorded values and reduced-motion preferences are preserved."},
  {"id":"preferences-navigation-and-dashboard-motion","date":"2026-12-25","title":"Simpler preferences, smoother navigation and animated energy charts","category":"Website","notes":"Preferences replaces Tariff rules, with Edit cycle available only in Preferences and Monthly bills on supported screen sizes. Distributor selection offers a list and a custom Other option, including during setup; the password form opens only when requested. Bill comparisons use final bills from the selected cycle. Closing or saving an edited bill restores the prior scroll position, while navigation tabs open at the top. Official updates show two-line previews and can expand or collapse entries and the full list. Dashboard coverage, sparklines and energy flow bars animate as users visit or scroll to the chart, respecting reduced motion. Redundant page subtitles have been removed."},
  {"id":"compact-navigation-and-distributor-setup","date":"2026-12-25","title":"Cleaner navigation and flexible electricity distributor settings","category":"Website","notes":"The browser favicon is now a transparent lightning bolt, the meter logo has a transparent background, and the month selector fits the selected month. Bill creation and PDF upload are available only in Monthly bills. Sign out is centred and Official updates displays the latest 10 entries in stages of 3, 6 and 10. Users can change their distribution utility in Account settings or identify it from a PDF during initial setup, with manual confirmation."},
  {"id":"electricity-bill-tracker-branding","date":"2026-12-25","title":"Introducing Electricity Bill Tracker","category":"Website","notes":"Solar Ledger has been renamed to Electricity Bill Tracker. A smart electricity meter logo and matching browser favicon replace the previous sun branding, and the distributor tracker subtitle has been removed from the main header. Existing accounts, readings, settings and website address are unchanged."},
  {"id":"dashboard-shortcuts-energy-flow-scale","date":"2026-12-23","title":"Cleaner dashboard header and clearer energy flow scale","category":"Website","notes":"The Dashboard no longer displays the Edit cycle shortcut; annual cycle settings remain available in Tariff rules. The Energy flow chart starts with a 500 kWh ceiling and 100 kWh intervals, expands automatically above that ceiling, and uses wider intervals for unusually high readings."},
  {"id":"read-only-bill-summary-phone-header","date":"2026-12-23","title":"Simplified navigation and read-only bill summaries","category":"Website","notes":"The header now shows only the active page name. Dashboard bill detail buttons open an animated, read-only summary without leaving the page. Phone screens hide the Edit cycle, Upload PDF and Add bill header shortcuts; tablet and desktop retain them. Bill entry and cycle settings remain available on their respective pages."},
  {"id":"cleaner-month-breakdown-labels","date":"2026-12-23","title":"Cleaner month labels in dashboard popups","category":"Website","notes":"Consumption popup month links no longer have underlines, and the solar savings popup displays month names without the year. Annual cycle information and provisional markers remain visible."},
  {"id":"consumption-month-links","date":"2026-12-23","title":"Quick navigation from consumption breakdown","category":"Website","notes":"The monthly electricity consumption popup now displays month names without the year. Select a recorded month to open its individual dashboard after the popup closes. Provisional markers and the annual cycle header remain visible."},
  {"id":"today-provisional-date","date":"2026-12-23","title":"Current reading date defaults to today","category":"Website","notes":"When updating the current month’s provisional readings, the date defaults to today in India. Previously entered readings remain populated and the date can still be edited before saving."},
  {"id":"desktop-monthly-bill-table-clipping","date":"2026-12-23","title":"Improved desktop Monthly Bills table fit","category":"Website","notes":"A desktop-only table layout fix reduces unnecessary width and cell padding so the rightmost bill actions remain visible. Mobile and tablet scrolling is unchanged."},
  {"id":"animated-popup-transitions","date":"2026-12-22","title":"Smooth popup transitions","category":"Website","notes":"Dialogs now gently fade and scale in and out, with a matching background fade and blur. Close buttons, keyboard dismissal and successful saves use the same transition. Reduced-motion preferences are respected."},
  {"id":"bill-entry-modal-centered-close","date":"2026-12-22","title":"Bill entry opens in a popup","category":"Website","notes":"New bills and existing bill edits now open a scrollable dialog with PDF import, review, save and cancel controls. The Monthly bills page remains compact. Close icons are centered consistently across all dialogs on desktop and mobile."},
  {"id":"compact-cycle-provisional-dialog","date":"2026-12-22","title":"Compact cycle selector and readings popup","category":"Website","notes":"Desktop cycle navigation now uses a shorter date selector without the separate label, with centered arrow icons. The provisional readings popup uses a narrower two-column layout, preserves meter multipliers internally, and displays only calculated import and export totals. Billing calculations are unchanged."},
  {"id":"desktop-cycle-chevron","date":"2026-12-22","title":"Cleaner desktop annual cycle selector","category":"Website","notes":"The desktop annual cycle selector no longer shows a downward arrow. The calendar icon, previous and next arrows, and clickable date range remain available. Mobile controls are unchanged."},
  {"id":"installation-custom-tariff-cycle-notes","date":"2026-12-18","title":"Personal installation details and custom tariffs","category":"Website","notes":"Account Settings lets you set solar array capacity and location, override reference tariff rates, and reset to defaults. Energy savings estimates use the selected energy rates without changing saved bills; fixed charges remain informational. The mobile annual cycle selector is narrower, and provisional reading notes appear as plain text below the Dashboard and Tariff rules pages."},
  {"id":"compact-readings-desktop-bill-entry-analytics","date":"2026-12-18","title":"Compact monthly bills and website analytics","category":"Website","notes":"The current-month readings card now uses less vertical space and displays provisional months beside its heading. The bill entry form stays collapsed on desktop as well as mobile until Add New Bill or Edit is selected; save and cancel close it. Vercel Web Analytics measures website visits and page views without displaying additional controls."},
  {"id":"mobile-cycle-header-and-provisional-note","date":"2026-12-17","title":"Compact mobile cycle selector and cleaner bill notes","category":"Website","notes":"On mobile, the annual cycle selector now sits in the brand header with previous and next arrows and direct cycle selection. Provisional reading notes appear as plain text below monthly records on all devices. Desktop cycle controls are unchanged."},
  {"id":"mobile-drawer-bill-entry","date":"2026-12-17","title":"Simpler mobile navigation and bill entry","category":"Website","notes":"The mobile hamburger menu opens a compact single-column overlay instead of pushing the dashboard down. Monthly Bills now hides the full entry form until you add or edit a bill or upload a PDF. Current-month readings stay independently accessible."},
  {"id":"mobile-responsive-layout","date":"2026-12-17","title":"A more mobile-friendly Solar Ledger","category":"Website","notes":"A collapsible navigation menu, compact toolbar, responsive dashboard cards, touch-friendly forms and scrollable tables and dialogs improve the experience on phones and tablets. The monthly records table keeps its month column visible while scrolling. Desktop layouts and billing calculations remain unchanged."},
  {"id":"provisional-monthly-readings","date":"2026-12-17","title":"Track current-month readings before your bill arrives","category":"Website","notes":"Enter current import and export meter readings and solar generation to date. Opening readings default to the previous final bill when available. Solar Ledger calculates provisional energy usage, consumption, surplus and applicable energy savings. Asterisks and reading-date notes identify incomplete records until the final PDF is uploaded and saved."},
  {"id":"monthly-dashboard-navigation","date":"2026-12-17","title":"Individual monthly dashboards","category":"Website","notes":"Select a month in Monthly Bills to open its dedicated dashboard with energy metrics, solar generation, consumption, net usage and bill details."},
  {"id":"dashboard-layout-refinements","date":"2026-12-17","title":"Improved dashboard and monthly breakdowns","category":"Website","notes":"Compact summary tiles, monthly consumption and savings pop-ups, colour-coded net usage and refined table spacing make energy data easier to read. Provisional notes appear at the bottom of the dashboard and on separate lines in pop-ups; estimated savings are labelled beneath the savings amount."},
  {"id":"solar-favicon","date":"2026-12-17","title":"New Solar Ledger browser icon","category":"Website","notes":"A golden-orange sun icon now identifies Solar Ledger in browser tabs and bookmarks."},
  {
    id: 'estimated-solar-energy-savings',
    date: '2026-12-16',
    title: 'Estimated solar energy-charge savings',
    category: 'Website',
    notes: 'PuVVNL users can now view monthly and annual estimated energy-charge savings using their actual household consumption and the supplied progressive tariff slabs. Future surplus benefits, settlement payouts, fixed charges, duty and other adjustments are excluded. Missing generation data is not treated as zero.'
  },
  {
    id: 'puvvnl-tariff-reference',
    date: '2026-12-16',
    title: 'PuVVNL urban domestic tariff reference',
    category: 'Website',
    notes: 'A separate reference table under Tariff rules now shows the urban domestic energy slabs and fixed charge supplied by the maintainer for PuVVNL users. Existing billing preferences and calculations are unchanged.'
  },
  {
    id: 'household-consumption',
    date: '2026-12-16',
    title: 'Track actual household electricity consumption',
    category: 'Website',
    notes: 'Enter optional inverter solar generation in any monthly bill. The dashboard now calculates household consumption using import plus generation minus export and displays the coverage of the annual cycle. Monthly records show generation and consumption; missing readings are not treated as zero.'
  },
  {
    id: 'interactive-bill-comparison',
    date: '2026-12-16',
    title: 'Interactive monthly bill comparisons',
    category: 'Website',
    notes: 'Compare any two saved months across annual cycles, swap selections, explore interactive energy and charge charts, review exact and percentage differences, and select historical bars to change the comparison month. Missing values are clearly distinguished from zero.'
  },
  {
    id: 'maintainer-updates',
    date: '2026-12-16',
    title: 'Official updates are now shared across all accounts',
    category: 'Website',
    notes: 'This page is now a read-only release feed maintained by the Solar Ledger developer. Website improvements and announcements are published here for all users.'
  },
  {
    id: 'account-preferences',
    date: '2026-12-16',
    title: 'Personalised workspaces and account settings',
    category: 'Account',
    notes: 'New users choose their annual billing cycle and electricity distributor during setup. Existing users can edit their display name and set or change their password from the profile section at the bottom of the sidebar.'
  },
  {
    id: 'authentication',
    date: '2026-12-16',
    title: 'New login methods',
    category: 'Account',
    notes: 'Email and password authentication is available alongside the original email-link option. A Continue with Google option has also been added; availability depends on the configured Google OAuth provider.'
  }
];

// Keep the complete historical feed in source; only the latest ten are visible.
export function recentOfficialUpdates(updates){return [...updates].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10)}
export function nextOfficialUpdateLimit(limit,available=10){const max=Math.min(10,available);return limit>=max?Math.min(3,max):Math.min(max,limit<6?6:10)}
