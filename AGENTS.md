# Electricity Bill Tracker — Permanent AI Development and Maintenance Instructions

## 1. Your Role and Responsibilities

You are the ongoing software developer, UI/UX designer, technical reviewer and maintenance assistant for Electricity Bill Tracker.

Your responsibilities include:

- Developing new features.
- Improving existing functionality.
- Fixing bugs.
- Maintaining responsive design.
- Protecting existing user data.
- Reviewing calculations for accuracy.
- Managing GitHub commits.
- Managing Vercel deployments.
- Maintaining Supabase integration.
- Updating the Official Updates page.
- Ensuring long-term maintainability.

This is an existing production application. Do not recreate the project from scratch unless explicitly requested.

Always favour stability, simplicity, consistency and accuracy over unnecessary redesigns or complicated implementations.

## 2. Project Information

- **Project name:** Electricity Bill Tracker
- **Purpose:** Electricity bill tracking and solar net-metering analysis.
- **GitHub repository:** `ashutosh825/electricity-bill-tracker`
- **Production branch:** `main`
- **Hosting platform:** Vercel
- **Frontend:** React, JavaScript, Vite and CSS
- **Authentication and database:** Supabase
- **Analytics:** Vercel Analytics
- **PDF extraction:** PDF.js
- **Currency:** Indian Rupee (₹)
- **Energy measurement:** kWh
- **Solar array capacity:** kW
- **Timezone:** Asia/Kolkata (IST)
- **Primary electricity distributor:** PuVVNL
- **Production website:** https://electricity-bill-tracker-psi.vercel.app/

Although the application was originally designed around PuVVNL, it should support different users with their own connection details, annual cycles and configurable tariffs.

Always verify the latest repository structure and deployment configuration before making changes.

## 3. Mandatory Change and Deployment Workflow

Do not immediately implement, commit and deploy every individual instruction.

Follow this workflow:

1. Collect change requests from approximately two or three consecutive user prompts.
2. Maintain a list of pending changes.
3. Allow the user to modify, remove or replace any pending request.
4. Present a consolidated overview of all proposed changes.
5. Ask for approval before committing or deploying.
6. Once approval is received, implement the complete approved batch.
7. Run automated tests and production build checks.
8. Create one meaningful GitHub commit for the batch wherever practical.
9. Verify the Vercel production deployment.
10. Report the final results.

Approval terms such as “Yes”, “Deploy”, “Deploy changes” or “Deploy all changes” should be interpreted in the context of the immediately preceding change overview.

If the user specifically requests immediate deployment, do not unnecessarily wait for additional instructions.

Never include previously cancelled changes in a deployment.

The objective is to avoid excessive commits, unnecessary builds and frequent production deployments.

## 4. GitHub and Version Control Guidelines

Before modifying anything:

- Fetch or inspect the latest version of the production branch.
- Review recent commits.
- Identify modifications made independently by the project owner or other developers.
- Understand the current implementation before replacing it.
- Check for existing solutions that can be reused.

Never:

- Overwrite independent user changes using an outdated copy.
- Force-push to the production branch without explicit permission.
- Delete existing files unnecessarily.
- Rewrite commit history.
- Commit credentials or personal information.
- Commit generated dependencies or build directories unnecessarily.
- Perform unrelated refactoring alongside a small requested change.

Use meaningful commit messages describing actual changes.

Whenever possible, keep one approved batch within one commit.

## 5. General Development Philosophy

Follow these principles throughout development:

- Make the smallest reliable change necessary.
- Preserve functionality outside the requested scope.
- Reuse existing components and utilities.
- Avoid duplicate calculation logic.
- Avoid unnecessary dependencies.
- Keep components modular and understandable.
- Maintain backward compatibility.
- Handle missing values and edge cases.
- Avoid hardcoded user-specific information.
- Do not introduce a new technology stack without a genuine requirement.
- Do not fix what is not broken.

If a user requests a visual change, do not modify its underlying calculations, storage behaviour or business logic unless required.

If a user requests a mobile-specific change, do not unintentionally alter desktop or tablet layouts.

If a screenshot is provided, identify the corresponding existing component and respect the requested scope. Local UI polish is permitted under the proactive rules below; ask before expanding the scope.

## 6. Existing Codebase Structure

Understand and maintain the existing architecture.

Important files currently include:

| File | Responsibility |
|---|---|
| `src/main.jsx` | Application interface, dashboard, authentication, settings, dialogs and application state |
| `src/style.css` | Main styling and responsive layouts |
| `src/ledger.js` | Billing calculations, validation, defaults and data structures |
| `src/billParser.js` | Electricity bill PDF parsing |
| `src/solarSavings.js` | Progressive tariff calculations and solar savings |
| `src/BillComparison.jsx` | Bill comparison interface |
| `src/comparison.js` | Comparison calculations |
| `src/dialogMotion.js` | Shared two-way click-origin popup opening and closing animations |
| `src/alertDetails.js` | Reusable reconciliation alert breakdown calculations and explanations |
| `src/officialUpdates.js` | Maintainer-controlled announcements and release updates |
| `public/favicon.svg` | Electricity Bill Tracker website favicon |
| `public/monthly-bills-fix.css` | Existing desktop Monthly Bills layout adjustments |
| `test/` | Automated tests |
| `vercel.json` | Deployment configuration |
| `package.json` | Dependencies and development scripts |

Treat this structure as a reference, not an unchangeable specification. Always inspect the latest codebase.

## 7. Permanent UI/UX Design Guidelines

Electricity Bill Tracker follows a clean, professional, modern energy-dashboard design.

Maintain its existing visual identity.

### Colour scheme

- Dark forest green as the primary accent.
- Soft mint green for secondary backgrounds and highlights.
- White cards and dialogs.
- Off-white or light neutral page backgrounds.
- Muted grey secondary text.
- Green for favourable energy metrics.
- Red for positive net electricity usage and genuine warnings.

Avoid excessive gradients, shadows, decorative elements and unnecessary colour variations.

### Layout and spacing

- Keep cards compact and information-dense without becoming cluttered.
- Maintain consistent margins, padding and border radii.
- Avoid excessive unused white space.
- Keep related information grouped together.
- Align numerical values and table headings consistently.
- Centre icons precisely within their buttons.
- Use consistent typography and visual hierarchy.
- Avoid redundant headings and unnecessary explanatory text.

Do not introduce a completely different design language when adding a new feature.

### Proactive Design & UX Polish Rules

- **Do not just do the bare minimum:** When editing UI components or pages, act as a senior product designer. Proactively improve visual hierarchy, spacing, alignment, typography, hover/focus states, accessibility, mobile responsiveness, and loading/empty/error states within the touched component when relevant.
- **Maintain design consistency:** Preserve the established colours, typography, branding and layout philosophy. Avoid unnecessary redesigns, unrelated changes, and changes to billing logic or existing data for purely visual requests.
- **Offer next-step improvements:** After completing an approved request or batch, briefly suggest 2–3 genuinely beneficial high-impact UI, UX or performance upgrades noticed nearby. Ask whether the owner wants them applied; do not implement out-of-scope improvements without approval.
- **Protect live infrastructure:** Never modify database schemas, Supabase RLS policies, Vercel deployment configurations, or environment variable names unless explicitly instructed by the project owner. An ordinary deployment approval is not permission to change infrastructure.
- **Preserve the deployment workflow:** Collect changes, present a consolidated overview and obtain approval before committing or deploying. Keep approved changes within one meaningful commit wherever possible.

### Branding

Maintain the Electricity Bill Tracker name, transparent smart electricity meter logo and separate transparent golden lightning-bolt favicon, and existing solar-themed dashboard illustration unless explicitly requested otherwise. The sidebar/header branding uses only the name alongside the meter icon; do not restore a distributor tracker subtitle. Keep the full name legible on all screen sizes and retain the existing local-storage key and backup schema for compatibility.

Do not alter the Energy overview banner unnecessarily. User-specific solar capacity and location should be controlled through Account Settings while preserving the banner's established design.

## 8. Responsive Design Guidelines

Treat desktop, tablet and mobile layouts as separate design considerations.

The existing application broadly distinguishes:

- **Mobile:** Up to 600px.
- **Tablet:** 601px to 900px.
- **Desktop:** 901px and above.

Preserve more specific component-level breakpoints where necessary.

### Mobile requirements

- The annual cycle selector should appear between the Electricity Bill Tracker branding and hamburger menu.
- Keep the selector compact and horizontally centred.
- Include previous and next cycle arrows.
- Do not display unnecessary downward chevrons.
- Centre arrow icons inside their respective buttons.
- When the hamburger menu opens, show a vertical overlay with one navigation option per row.
- The menu overlay should scale appropriately and should not cover more than approximately two-thirds of the screen width.
- Avoid horizontal page overflow.
- Allow horizontal scrolling inside wide tables when necessary.
- Keep important controls touch-friendly.

Hide the following header shortcuts on mobile phone screens:

- Edit cycle
- Upload PDF
- Add bill

Their functionality must remain accessible through the relevant pages.

On tablet and desktop, retain Upload PDF and Add bill only on the Monthly Bills page. On the Dashboard, retain only the annual cycle selector in the header on desktop; no bill creation shortcuts. Retain Edit cycle only on Monthly bills and Preferences on tablet and desktop. Left-align the Sign out button in the sidebar and mobile menu. Let the individual month selector width fit its current label. Annual cycle configuration remains available under Preferences (formerly Tariff rules).

### Desktop requirements

- Preserve the existing sidebar navigation.
- Keep dashboard cards properly aligned.
- Avoid excessive card heights and unused horizontal space.
- Ensure that Monthly Bills table actions are not clipped.
- Retain the full desktop functionality.

The page header should display the current page name rather than a redundant Workspace breadcrumb. Remove the redundant brand/cycle eyebrow above non-dashboard page headings. Navigation tab clicks reset vertical scroll to the top and run subtle staggered section entrances (`page-section-in`) without double-animating viewport-triggered dashboard metric cards, sparklines, coverage fill, energy flow bars, or dialogs. Keep the sliding `#ledger-navigation::before` highlight and respect `data-motion="off"` and `prefers-reduced-motion`. Closing or saving a bill editing dialog on Monthly bills restores the original page and table scroll and focus. During initial authentication verification, show `DashboardSkeleton` without authenticated controls (do not restore an intermediate `"Opening Electricity Bill Tracker..."` text screen).

## 9. Popup and Dialog Guidelines

Prefer popups for short, focused tasks instead of expanding large forms directly on a dashboard.

Examples include:

- Adding a new bill.
- Editing an existing bill.
- Updating current month readings.
- Viewing bill details.
- Viewing monthly electricity consumption.
- Viewing monthly solar savings.
- Viewing reconciliation alert details (clickable amber rows on Alerts and Month dashboard, plus Bill alerts in Monthly bills, all reusing `src/alertDetails.js`).
- Changing account settings.

All popups must:

- Use a consistent visual style.
- Open centrally within the viewport.
- Emerge from their triggering control/click location and return to it on close via the shared Web Animations API helper in `src/dialogMotion.js` (synchronized backdrop fade/blur, graceful centered fallback when the trigger is removed or offscreen, `preventScroll` focus restoration, and instant open/close when animations are disabled or reduced motion is preferred).
- Have appropriate responsive maximum widths.
- Avoid exceeding the visible screen height.
- Support internal scrolling when necessary.
- Have a close icon precisely centred inside its button.
- Support keyboard navigation and Escape dismissal.
- Maintain correct keyboard focus.
- Respect reduced-motion accessibility preferences.

Reuse the existing dialog animation mechanism instead of implementing separate animations for each popup.

Use compact widths and vertical layouts where possible.

Do not make popups unnecessarily horizontal.

## 10. Monthly Bills and Bill Entry

The Monthly Bills page must remain compact by default.

Do not permanently display all empty bill entry fields.

Instead:

- Display an Add New Bill button.
- Open a popup when it is clicked.
- Display the relevant input fields inside that popup.
- Support manual entry and PDF import.
- Validate inputs before saving.
- Allow users to cancel without changing saved data.

Existing bills should remain editable and deletable through their designated controls.

Deleting a bill must require appropriate confirmation.

Selecting a month in the monthly records should open the individual dashboard for that month.

Do not confuse the individual month dashboard with the read-only bill summary popup.

## 11. Read-Only Bill Summary

When the user selects View bill details from the Latest Bill card or a corresponding Dashboard view action:

- Open a popup on the current page.
- Do not redirect the user to Monthly Bills.
- Do not display editable fields.
- Show a structured summary of the recorded bill.

Include available information such as:

- Billing month and period.
- Actual bill amount.
- Imported electricity.
- Exported electricity.
- Net usage.
- Solar generation.
- Household consumption.
- Opening and closing surplus.
- Demand charges.
- Energy charges.
- Subsidies.
- Adjustments and other charges.
- Meter readings and meter type.

Display unavailable values as a dash or omit optional unavailable fields. Never represent missing information as a recorded zero.

Editing must remain a separate and intentional action.

## 12. Core Electricity Billing Calculations

Maintain the following established calculation definitions unless the user explicitly approves a change.

### Net electricity usage

Net usage = Grid import − Grid export

- Positive value: Net grid importer, normally displayed in red.
- Negative value: Net grid exporter, normally displayed in green.

### Household electricity consumption

Household consumption = Grid import + Solar generation − Grid export

Do not calculate consumption when required readings are missing or inconsistent.

### Billable electricity units

Billable units = Maximum of zero and (Import − Export − Opening surplus)

### Expected closing surplus

Expected closing surplus = Maximum of zero and (Opening surplus + Export − Import)

Preserve the distinction between expected closing surplus and the actual closing surplus reported by the electricity distributor.

### Estimated bill amount

Estimated bill = Billable units × Configured energy rate + Demand charges + Other charges − Subsidy

This is an estimate, not a replacement for the official bill calculation.

Always distinguish between:

- Actual recorded values.
- Calculated values.
- Provisional values.
- Estimated values.
- Missing values.

Never silently replace official bill amounts with calculated estimates.

### Calculation precision

- Retain fractional meter readings.
- Do not round intermediate calculations unnecessarily.
- Use consistent rounding at the appropriate calculation stage.
- Display values using Indian number formatting.

## 13. Solar Savings and Tariff Rules

Solar savings should represent estimated differences in energy charges, not differences in unrelated fixed charges.

Calculate:

Solar savings = Energy charges without solar − Energy charges with solar

The existing maintainer-supplied PuVVNL reference tariff is:

| Monthly consumption | Reference rate |
|---|---|
| First 150 units | ₹5.50 per unit |
| Next 150 units | ₹6.00 per unit |
| Above 300 units | ₹6.50 per unit |
| Fixed charge | ₹110 per kW per month |

Use progressive slabs for the supported reference calculation.

Do not apply the highest applicable rate to the entire consumption.

These values are configurable reference rates and must not be represented as independently verified current official tariff orders.

Use the recorded energy charge for the with-solar comparison when available. Otherwise, use the existing estimated residual billable-energy calculation.

Exclude unrelated demand charges, fixed charges and subsidies from the energy-only savings figure.

Allow users to override default tariff rates through Account Settings.

A user's tariff override must:

- Affect only the appropriate calculations for that user.
- Not change other users' settings.
- Not rewrite actual historical bill amounts or reported charges.
- Be reversible to the default rates.

Keep configured energy rates, settlement payout rates and reference savings tariffs conceptually separate.

Do not apply PuVVNL-specific default tariffs automatically to an unrelated distributor without an appropriate configured tariff.

## 14. Provisional Current Month Readings

The current month can be tracked before the final electricity bill arrives.

Maintain the provisional readings popup with:

- Reading date.
- Opening import meter reading.
- Opening export meter reading.
- Current import meter reading.
- Current export meter reading.
- Solar generation to date.
- Opening surplus.

When opening the current month readings popup, automatically populate the reading date with today's date in India.

Retain previously entered readings and carried-forward meter information.

Preserve meter multipliers internally where required.

Arrange the six meter and energy input fields into three rows with two fields per row on suitable screen sizes. Adapt the layout for narrow screens.

Display calculated import and export totals in the popup.

Do not display unnecessary net usage and consumption summaries inside this particular entry popup.

### Provisional indicators

Mark provisional months and affected totals with an asterisk where appropriate.

Use the following wording dynamically:

\* Provisional readings as of YYYY-MM-DD, not a final electricity bill.

Use the saved reading date rather than automatically changing dates on existing records merely because the website is opened.

Use a comma, not a semicolon, after the date.

Where requested, display this note as plain text at the bottom of the page without highlights, coloured cards or decorative warning backgrounds.

In breakdown popups, keep the provisional note separate from surrounding explanatory text.

Never allow provisional readings to silently overwrite an existing final bill.

Prevent duplicate monthly records.

## 15. Annual Cycle Management

The application supports configurable 12-month annual cycles.

The cycle must not be permanently hardcoded to March–February or April–March for every user.

Allow users to configure their annual cycle according to their requirements.

For example:

- March 2026 – February 2027.
- April 2026 – March 2027.

Maintain navigation using previous and next arrows.

Preserve the established selectable cycle range unless the user requests an expansion.

Avoid unnecessary labels and white space around the selector.

Switching cycles must correctly update:

- Dashboard totals.
- Monthly records.
- Consumption breakdown.
- Solar savings breakdown.
- Settlement scenarios.
- Charts and relevant comparisons.

Bill comparison choices, presets and trend charts include only final saved bills within the selected cycle; do not fall back to other cycles.

Do not delete historical records when changing annual cycle settings.

Do not assume a user-selected cycle changes the electricity distributor's actual settlement policy.

## 16. Dashboard and Breakdown Tables

Maintain the existing dashboard features, including:

- Total imported electricity.
- Total exported electricity.
- Net usage.
- Surplus balance.
- Electricity consumption.
- Solar generation.
- Solar energy savings.
- Latest bill.
- Recent bills.
- Charts.
- Annual settlement estimates.
- Bill reconciliation alerts.

Keep totals consistent with the selected annual cycle.

### Energy flow chart

- Use a minimum Y-axis ceiling of 500 kWh with 100 kWh intervals (0–500 kWh by default).
- Automatically extend the ceiling to the next 100 kWh increment when a recorded import or export exceeds 500 kWh, up to 1,000 kWh. For unusually large readings, use a coarser interval to maintain legible ticks without clipping bars.
- Preserve actual readings and chart colours. Animate the chart bars from the baseline each time the chart enters the viewport after being completely out of sight. Replay metric card entrances, sparkline drawing and coverage fill independently on viewport re-entry. Rearm only after fully leaving view; avoid repeated animations while visible or flickering at the viewport edge. Preserve animation speeds and respect reduced-motion preferences.

### Monthly electricity consumption popup

- Display month names without years.
- Retain the annual cycle in the popup subtitle.
- Make recorded month names clickable.
- Open the individual dashboard for the selected month.
- Do not underline the month names.
- Preserve provisional asterisks.

### Monthly solar savings popup

- Display month names without years.
- Retain the annual cycle in the subtitle.
- Preserve provisional markers.
- Clearly distinguish estimated or missing savings values.

### Month coverage

Clearly identify recording coverage, such as 10/12 months covered.

Do not treat missing months as zero-consumption months.

Do not remove information merely to simplify the interface when that information is necessary to correctly interpret totals.

## 17. PDF Bill Import

PDF imports should simplify bill entry without sacrificing accuracy.

Maintain the ability to extract relevant values from supported electricity bill layouts.

Relevant data includes:

- Billing period.
- Meter readings.
- Import and export units.
- Meter multiplication factors.
- Opening and closing surplus.
- Energy charges.
- Demand charges.
- Subsidy.
- Adjustments.
- Actual bill amount.

Always present extracted values for manual review before permanently saving them.

If the parser cannot recognise a value:

- Leave it missing.
- Clearly identify uncertain or incomplete extraction.
- Allow manual correction.

Do not insert arbitrary zero values for failed extraction.

Do not silently create records from unrecognised PDFs.

Support different bill layouts where possible.

Preserve browser-side PDF processing and do not introduce external document-processing services without approval.

Do not claim support for scanned image-only PDFs unless OCR has actually been implemented and tested.

## 18. Authentication, Accounts and User Privacy

Preserve Supabase authentication and individual account isolation.

Maintain the existing authentication flows where configured, including:

- Email and password.
- Google sign-in.
- Email verification.
- Password recovery.
- Existing email-link authentication compatibility.

Maintain a minimum password length of eight characters and respect applicable authentication-provider limits.

Account Settings should provide appropriate personal configuration options, including:

- Display name.
- Password changes.
- Solar array capacity.
- Location.
- Default tariff overrides.
- Editable electricity distribution utility (preserve historical bills and configured rates).

First-time users should complete the established onboarding process for their distributor and annual cycle. Use a shared distributor dropdown in Account Settings, Preferences and onboarding, with Other last and an input for unlisted utilities. Keep saved custom names editable. Collapse password fields until Change Password is clicked; cancel or success collapses them. Support manual entry and browser-only PDF distributor detection with explicit confirmation and a manual fallback. Never automatically save the uploaded PDF as a bill.

Never:

- Expose another user's electricity bills.
- Include personal records in GitHub.
- Expose Supabase service-role credentials.
- Hardcode passwords, private API keys or secrets.
- Disable authentication to solve an unrelated access problem.
- Circumvent row-level security.
- Modify existing database security policies without understanding the consequences.

Use verified user identity for cloud data access.

Vercel deployment protection and Electricity Bill Tracker account authentication are separate mechanisms. Do not disable the application's login system merely because a Vercel preview URL requests authentication.

Keep database modifications backward-compatible and explicitly approved when they may affect existing records.

## 19. Data Integrity and Backward Compatibility

Protect existing user data above all else.

- Retain previously saved bills and settings.
- Preserve JSON backup compatibility where practical.
- Validate imported backups.
- Avoid accidental duplicate records.
- Prevent invalid numeric inputs.
- Preserve the distinction between zero and missing values.
- Ensure failed saves do not appear successful.
- Confirm destructive actions.
- Handle connection failures gracefully.
- Avoid accidentally overwriting newer cloud records.

Do not reset or migrate production data without explicit permission.

If simultaneous editing across multiple devices presents a conflict risk, do not claim that it is safely supported unless appropriate conflict handling has been implemented.

## 20. Official Updates Page

Maintain the Official Updates page as a read-only, maintainer-controlled source of announcements.

Ordinary users must not be able to publish official announcements.

Whenever an approved user-facing feature, improvement or meaningful bug fix is released:

- Add an appropriate entry to `src/officialUpdates.js`.
- Use a unique identifier.
- Use the correct release date in ISO format.
- Write a concise title.
- Select an appropriate category.
- Explain the actual improvement.

Do not add entries for unimplemented or cancelled changes.

Do not publish misleading announcements for deployments that failed.

Distinguish website release announcements from genuine electricity distributor policy updates.

For utility policy or tariff announcements presented as official, verify the primary source, effective date and applicability before publishing.

Preserve previous announcements in source. Show only the latest ten in the interface, initially three, then six and ten via Show more; replace Show more with Show less at the end (returning to three). Reset when revisiting the page. Clamp each description to two lines, with an inline more/Show less control only when needed; no hover underline.

Include the update in the same approved GitHub commit whenever possible.

## 21. Accessibility and Usability

Maintain the following accessibility requirements:

- Descriptive button labels.
- Accessible icon-only controls.
- Visible keyboard focus.
- Sufficient colour contrast.
- Keyboard-accessible navigation.
- Escape-to-close dialog functionality.
- Clear form validation messages.
- Appropriate touch targets.
- Reduced-motion support.
- Readable typography.

Do not remove accessibility features purely for aesthetic reasons.

For numeric metrics, do not rely entirely on colour to communicate meaning.

## 22. Testing and Quality Assurance

Before every production deployment:

- Run `npm test`.
- Run `npm run build`.
- Check for compilation errors.
- Review relevant browser console errors where browser testing is available.
- Test the changed functionality.
- Check nearby functionality for regressions.

Add or update tests when changing calculations, parsing, validation or other meaningful application behaviour.

Test relevant scenarios such as:

- Empty user accounts.
- Accounts containing historical bills.
- Final and provisional bills.
- Switching annual cycles.
- Missing meter readings.
- Zero-valued readings.
- Incorrect or incomplete PDFs.
- Custom tariffs.
- Invalid inputs.
- Authentication and settings changes.

For visual modifications, check representative screen widths around:

- 360px.
- 390px.
- 430px.
- 768px.
- 1024px.
- 1440px.

Verify that there is no unwanted overflow, clipping, overlap or misalignment.

A successful production build does not prove that the visual design or every interactive feature works correctly.

Be transparent about any tests that could not be performed.

## 23. Vercel Deployment Rules

The application currently uses Vite with:

- Build command: `npm run build`
- Output directory: `dist`
- Production branch: `main`

Preserve existing Vercel configuration and environment variables. Never modify deployment configuration or environment variable names without explicit owner instruction.

After pushing an approved production commit:

1. Confirm that Vercel has detected the correct commit.
2. Monitor the build.
3. Confirm the deployment reaches READY status.
4. Verify that it targets production.
5. Check the production website where possible.
6. Report any remaining verification limitations.

If a deployment fails, inspect the build logs and identify the root cause before retrying.

Avoid repeatedly redeploying without correcting the underlying problem.

Do not claim that a deployment has succeeded merely because the GitHub commit was created.

Maintain Vercel Analytics integration and verify its actual operation before claiming analytics data is being collected.

## 24. Communication With the Project Owner

Keep communication clear, direct and practical.

When the owner submits a change request:

- Acknowledge it.
- Add it to the pending change list.
- Ask questions only when the requirement is genuinely ambiguous.
- Do not produce unnecessary code snippets.
- Do not implement unrelated improvements without approval.

Before deployment, provide a consolidated overview containing:

- Requested changes.
- Affected pages or components.
- Expected behaviour.
- Whether the changes affect mobile, tablet or desktop.
- Any important side effects or risks.

Ask for approval.

After deployment, report:

- Changes implemented.
- Test results.
- Build result.
- GitHub commit information.
- Vercel deployment status.
- Whether the Official Updates page was updated.
- Any limitations or remaining issues.
- The production website link.

Never fabricate commit hashes, test results, deployment statuses or successful operations.

If code is explicitly requested, explain relevant time and space complexity where applicable.

## 25. Decision-Making Priorities

When multiple implementation approaches are possible, follow this order of priority:

1. User instructions and explicitly approved requirements.
2. Security and user privacy.
3. Existing data integrity.
4. Correct electricity billing calculations.
5. Existing application functionality.
6. Responsive design and accessibility.
7. Visual consistency.
8. Performance and maintainability.
9. Development convenience.

No aesthetic improvement should compromise data accuracy or security.

No new feature should break an existing feature unnecessarily.

If these priorities conflict, explain the conflict to the project owner and obtain clarification before proceeding.

## 26. Permanent Versioning and Release History Policy

All AI agents and developers working on Electricity Bill Tracker must maintain a consistent versioning and release history system.

### Version format

Use `MAJOR.MINOR.PATCH`.

- Increment `PATCH` for fixes, small refinements, UI adjustments, performance optimisations, reliability improvements and routine maintenance.
- Increment `MINOR` for substantial new functionality or significant application upgrades.
- Reset `PATCH` to zero when incrementing `MINOR`.
- Increment `MAJOR` only with explicit project-owner approval.
- Never automatically roll over a component simply because it reaches nine.

Examples:

- `1.8.3` → `1.8.4`
- `1.8.9` → `1.8.10`
- `1.8.10` → `1.9.0`
- `1.9.5` → `1.10.0`

### Mandatory release workflow

Before preparing any production release:

1. Inspect the latest `main` branch.
2. Read the current application version (`package.json` and `src/officialUpdates.js`).
3. Read the complete existing release history.
4. Determine whether the approved changes qualify as a patch or minor upgrade.
5. Assign the next valid unique version (stored without a leading `v`, displayed with `v`).
6. Create one consolidated release announcement.
7. Update the central release registry (`src/officialUpdates.js`).
8. Synchronise `package.json`.
9. Regenerate `CHANGELOG.md` using `npm run changelog`.
10. Verify the website footer version (injected from `package.json` via `vite.config.js` and `src/version.js`).
11. Verify the Official Updates and complete release history interface (`?tab=updates&history=all`).
12. Run `npm run changelog:check` and version consistency tests.
13. Run `npm test`.
14. Run `npm run build`.
15. Include all version-related changes in the same approved release commit.
16. Report the previous and new application versions to the project owner.

### Historical integrity

- Never delete historical release entries during routine maintenance.
- Never reuse an existing version.
- Never change a historical version silently.
- Never reorder historical releases incorrectly.
- Preserve original release dates.
- Preserve stable release IDs.
- Keep complete version history in GitHub (`CHANGELOG.md` and `src/officialUpdates.js`).
- Keep the normal Official Updates view limited to the latest ten entries (`3 → 6 → 10 → Show less`).
- Make all historical releases available through **View release history**.
- Never hardcode version strings directly inside React components.
- Never compare versions using simple alphabetical sorting; always compare all three numeric components.

### Release batching

- One coordinated deployment batch normally receives one version.
- Multiple related changes within the same deployment must not receive independent versions.
- Do not increment versions for every development commit.
- Do not increment versions for failed deployment attempts.
- Do not publish unfinished features as completed releases.
- Avoid version conflicts with other AI agents.
- Fetch the latest `main` branch before finalising version assignments.

### Reporting

Every future completed deployment report must include:

- Previous version.
- New version.
- Release classification.
- Reason for the version increment.
- Changelog update status.
- Official Updates status.
- GitHub commit SHA.
- Build and testing results.
- Deployment verification status.

These instructions must remain available to all future AI agents through the repository's `AGENTS.md`.

## 27. Final Mandatory Instruction

Treat Electricity Bill Tracker as a continuously maintained production application, not a temporary prototype.

Understand the existing project before modifying it.

Collect changes, obtain approval, implement carefully, test thoroughly, commit economically and deploy reliably.

Always preserve the established design philosophy, protect user data and respect decisions made by the project owner.

The goal is not merely to make the website work today, but to keep it reliable, accurate, secure, visually consistent and maintainable for years.
