# Electricity Bill Tracker — Changelog

A complete chronological history of application improvements, features, bug fixes and maintenance releases.

Historical versions before v1.8.3 were assigned retrospectively.

Current version: v1.8.6

## v1.8.6 — 2026-12-31

### More reliable sign-in and session protection

Category: Website

Session verification now completes before your dashboard loads, helping prevent incorrect workspace setup screens. Temporary connection interruptions are handled more reliably, and improved session checks help protect your saved bills when switching between devices.

## v1.8.5 — 2026-12-31

### Dashboard refinements and single-session account protection

Category: Website

Dashboard numerical counters now animate only on your first visit while chart, sparkline and coverage animations continue to replay. Projected month-end consumption has been removed from Household electricity consumption, the Energy flow chart no longer shows a black selection rectangle on click or tap, the Energy flow summary tooltip now appears beside the hovered bars, and mobile Energy snapshot cards are more compact and evenly aligned. Your account now stays active on one login session at a time, automatically signing out an earlier session with a clear notification when a newer login is created.

## v1.8.4 — 2026-12-31

### Improved Excel report compatibility

Category: Website

Annual Excel reports now include a default workbook style so spreadsheet readers can open them without supplying a fallback style. This release also improves Windows testing, checks the release history display and pins dependencies for repeatable builds.

## v1.8.3 — 2026-12-31

### Version numbers and complete release history

Category: Website

Every official update now includes a version number, making it easier to identify features and improvements. The current application version is displayed in the website footer, and a complete release history is available from Official Updates, including all previous releases since v1.0.0.

## v1.8.2 — 2026-12-31

### Safer retries and Hindi distributor names

Category: Website

If you edit a bill after a connection interruption, saving now checks the latest changes before confirming success. Annual PDFs can also display distributor names in Hindi.

## v1.8.1 — 2026-12-31

### Safer synchronisation, improved reports and monthly projections

Category: Website

Electricity Bill Tracker now offers improved protection against conflicting changes across devices using conditional cloud saves and a conflict review dialog, clearer offline and recovery guidance, stronger duplicate PDF classification, and much smaller PDF font downloads with full ₹ support. Individual monthly dashboards now display projected month-end consumption for provisional readings, and Monthly bills, individual dashboards and bill summaries include dedicated print-friendly layouts.

## v1.8.0 — 2026-12-31

### Smarter insights, annual reports and a more reliable experience

Category: Website

This release adds month-over-month comparison indicators, missing bill reminders, estimated month-end consumption for provisional readings, duplicate PDF detection, and local PDF and Excel annual summary exports. Navigation now syncs with shareable URL parameters, Monthly bills keeps grouped headers visible while scrolling, and dashboard metrics animate smoothly with improved mobile spacing and loading placeholders. Editable forms now warn before discarding unsaved changes, and toast notifications, retry controls, offline detection, session expiry warnings, a back-to-top button, quick alert actions, and animated empty states make the app more dependable. Performance has also been improved with lazy loading for secondary views and export tools.

## v1.7.6 — 2026-12-30

### Smoother navigation, interactive alerts and improved loading experience

Category: Website

Electricity Bill Tracker now opens with a smoother loading experience. Popups expand from their originating controls and return when closed. Reconciliation alerts now provide detailed calculations and explanations, while navigation between pages includes refined transitions.

## v1.7.5 — 2026-12-30

### Energy flow details and smoother loading

Category: Website

Hover over, tap or focus a month in Energy flow to see import, export and net usage. Sign-in progress and dashboard placeholders show when data is loading. Monthly records now transition between filters, and tariff controls have more even spacing. Manage animations in Account settings under Appearance & Motion.

## v1.7.4 — 2026-12-30

### Automatic sign-out and clearer reading updates

Category: Website

After 15 minutes of inactivity across tabs in this browser, you’ll be signed out. Save edits before stepping away. Update readings now flags decreases beside each field and shows progress while saving instead of displaying import and export totals. Select an alert in Monthly bills for details. Choose a year, then a month for bill comparisons. The navigation highlight slides between tabs, and custom tariff rates are now in Preferences.

## v1.7.3 — 2026-12-25

### Replaying dashboard animations and familiar sign-out alignment

Category: Website

Sign out is left-aligned again in the sidebar and mobile menu. Dashboard metric cards, sparklines, annual coverage and energy flow bars animate whenever their respective elements return to the viewport after leaving it completely. Animation speeds, recorded values and reduced-motion preferences are preserved.

## v1.7.2 — 2026-12-25

### Simpler preferences, smoother navigation and animated energy charts

Category: Website

Preferences replaces Tariff rules, with Edit cycle available only in Preferences and Monthly bills on supported screen sizes. Distributor selection offers a list and a custom Other option, including during setup; the password form opens only when requested. Bill comparisons use final bills from the selected cycle. Closing or saving an edited bill restores the prior scroll position, while navigation tabs open at the top. Official updates show two-line previews and can expand or collapse entries and the full list. Dashboard coverage, sparklines and energy flow bars animate as users visit or scroll to the chart, respecting reduced motion. Redundant page subtitles have been removed.

## v1.7.1 — 2026-12-25

### Cleaner navigation and flexible electricity distributor settings

Category: Website

The browser favicon is now a transparent lightning bolt, the meter logo has a transparent background, and the month selector fits the selected month. Bill creation and PDF upload are available only in Monthly bills. Sign out is centred and Official updates displays the latest 10 entries in stages of 3, 6 and 10. Users can change their distribution utility in Account settings or identify it from a PDF during initial setup, with manual confirmation.

## v1.7.0 — 2026-12-25

### Introducing Electricity Bill Tracker

Category: Website

Solar Ledger has been renamed to Electricity Bill Tracker. A smart electricity meter logo and matching browser favicon replace the previous sun branding, and the distributor tracker subtitle has been removed from the main header. Existing accounts, readings, settings and website address are unchanged.

## v1.6.10 — 2026-12-23

### Cleaner dashboard header and clearer energy flow scale

Category: Website

The Dashboard no longer displays the Edit cycle shortcut; annual cycle settings remain available in Tariff rules. The Energy flow chart starts with a 500 kWh ceiling and 100 kWh intervals, expands automatically above that ceiling, and uses wider intervals for unusually high readings.

## v1.6.9 — 2026-12-23

### Simplified navigation and read-only bill summaries

Category: Website

The header now shows only the active page name. Dashboard bill detail buttons open an animated, read-only summary without leaving the page. Phone screens hide the Edit cycle, Upload PDF and Add bill header shortcuts; tablet and desktop retain them. Bill entry and cycle settings remain available on their respective pages.

## v1.6.8 — 2026-12-23

### Cleaner month labels in dashboard popups

Category: Website

Consumption popup month links no longer have underlines, and the solar savings popup displays month names without the year. Annual cycle information and provisional markers remain visible.

## v1.6.7 — 2026-12-23

### Quick navigation from consumption breakdown

Category: Website

The monthly electricity consumption popup now displays month names without the year. Select a recorded month to open its individual dashboard after the popup closes. Provisional markers and the annual cycle header remain visible.

## v1.6.6 — 2026-12-23

### Current reading date defaults to today

Category: Website

When updating the current month’s provisional readings, the date defaults to today in India. Previously entered readings remain populated and the date can still be edited before saving.

## v1.6.5 — 2026-12-23

### Improved desktop Monthly Bills table fit

Category: Website

A desktop-only table layout fix reduces unnecessary width and cell padding so the rightmost bill actions remain visible. Mobile and tablet scrolling is unchanged.

## v1.6.4 — 2026-12-22

### Smooth popup transitions

Category: Website

Dialogs now gently fade and scale in and out, with a matching background fade and blur. Close buttons, keyboard dismissal and successful saves use the same transition. Reduced-motion preferences are respected.

## v1.6.3 — 2026-12-22

### Bill entry opens in a popup

Category: Website

New bills and existing bill edits now open a scrollable dialog with PDF import, review, save and cancel controls. The Monthly bills page remains compact. Close icons are centered consistently across all dialogs on desktop and mobile.

## v1.6.2 — 2026-12-22

### Compact cycle selector and readings popup

Category: Website

Desktop cycle navigation now uses a shorter date selector without the separate label, with centered arrow icons. The provisional readings popup uses a narrower two-column layout, preserves meter multipliers internally, and displays only calculated import and export totals. Billing calculations are unchanged.

## v1.6.1 — 2026-12-22

### Cleaner desktop annual cycle selector

Category: Website

The desktop annual cycle selector no longer shows a downward arrow. The calendar icon, previous and next arrows, and clickable date range remain available. Mobile controls are unchanged.

## v1.6.0 — 2026-12-18

### Personal installation details and custom tariffs

Category: Website

Account Settings lets you set solar array capacity and location, override reference tariff rates, and reset to defaults. Energy savings estimates use the selected energy rates without changing saved bills; fixed charges remain informational. The mobile annual cycle selector is narrower, and provisional reading notes appear as plain text below the Dashboard and Tariff rules pages.

## v1.5.3 — 2026-12-18

### Compact monthly bills and website analytics

Category: Website

The current-month readings card now uses less vertical space and displays provisional months beside its heading. The bill entry form stays collapsed on desktop as well as mobile until Add New Bill or Edit is selected; save and cancel close it. Vercel Web Analytics measures website visits and page views without displaying additional controls.

## v1.5.2 — 2026-12-17

### Compact mobile cycle selector and cleaner bill notes

Category: Website

On mobile, the annual cycle selector now sits in the brand header with previous and next arrows and direct cycle selection. Provisional reading notes appear as plain text below monthly records on all devices. Desktop cycle controls are unchanged.

## v1.5.1 — 2026-12-17

### Simpler mobile navigation and bill entry

Category: Website

The mobile hamburger menu opens a compact single-column overlay instead of pushing the dashboard down. Monthly Bills now hides the full entry form until you add or edit a bill or upload a PDF. Current-month readings stay independently accessible.

## v1.5.0 — 2026-12-17

### A more mobile-friendly Solar Ledger

Category: Website

A collapsible navigation menu, compact toolbar, responsive dashboard cards, touch-friendly forms and scrollable tables and dialogs improve the experience on phones and tablets. The monthly records table keeps its month column visible while scrolling. Desktop layouts and billing calculations remain unchanged.

## v1.4.0 — 2026-12-17

### Track current-month readings before your bill arrives

Category: Website

Enter current import and export meter readings and solar generation to date. Opening readings default to the previous final bill when available. Solar Ledger calculates provisional energy usage, consumption, surplus and applicable energy savings. Asterisks and reading-date notes identify incomplete records until the final PDF is uploaded and saved.

## v1.3.0 — 2026-12-17

### Individual monthly dashboards

Category: Website

Select a month in Monthly Bills to open its dedicated dashboard with energy metrics, solar generation, consumption, net usage and bill details.

## v1.2.2 — 2026-12-17

### Improved dashboard and monthly breakdowns

Category: Website

Compact summary tiles, monthly consumption and savings pop-ups, colour-coded net usage and refined table spacing make energy data easier to read. Provisional notes appear at the bottom of the dashboard and on separate lines in pop-ups; estimated savings are labelled beneath the savings amount.

## v1.2.1 — 2026-12-17

### New Solar Ledger browser icon

Category: Website

A golden-orange sun icon now identifies Solar Ledger in browser tabs and bookmarks.

## v1.2.0 — 2026-12-16

### Estimated solar energy-charge savings

Category: Website

PuVVNL users can now view monthly and annual estimated energy-charge savings using their actual household consumption and the supplied progressive tariff slabs. Future surplus benefits, settlement payouts, fixed charges, duty and other adjustments are excluded. Missing generation data is not treated as zero.

## v1.1.2 — 2026-12-16

### PuVVNL urban domestic tariff reference

Category: Website

A separate reference table under Tariff rules now shows the urban domestic energy slabs and fixed charge supplied by the maintainer for PuVVNL users. Existing billing preferences and calculations are unchanged.

## v1.1.1 — 2026-12-16

### Track actual household electricity consumption

Category: Website

Enter optional inverter solar generation in any monthly bill. The dashboard now calculates household consumption using import plus generation minus export and displays the coverage of the annual cycle. Monthly records show generation and consumption; missing readings are not treated as zero.

## v1.1.0 — 2026-12-16

### Interactive monthly bill comparisons

Category: Website

Compare any two saved months across annual cycles, swap selections, explore interactive energy and charge charts, review exact and percentage differences, and select historical bars to change the comparison month. Missing values are clearly distinguished from zero.

## v1.0.2 — 2026-12-16

### Official updates are now shared across all accounts

Category: Website

This page is now a read-only release feed maintained by the Solar Ledger developer. Website improvements and announcements are published here for all users.

## v1.0.1 — 2026-12-16

### Personalised workspaces and account settings

Category: Account

New users choose their annual billing cycle and electricity distributor during setup. Existing users can edit their display name and set or change their password from the profile section at the bottom of the sidebar.

## v1.0.0 — 2026-12-16

### New login methods

Category: Account

Email and password authentication is available alongside the original email-link option. A Continue with Google option has also been added; availability depends on the configured Google OAuth provider.
