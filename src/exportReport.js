import {
 calculate,
 defaultInstallation,
 defaultTariff,
 energyReading,
 householdConsumption,
 monthNames,
 num,
 round
} from './ledger.js';
import { isPuvvnl, monthlySolarSavings } from './solarSavings.js';

const SHORT_MONTHS = monthNames.map(m => m.slice(0, 3));

/**
 * Neutralize spreadsheet formula injection payloads.
 * Any string beginning with =, +, -, @, tab, or carriage return gets a leading apostrophe.
 */
export function sanitizeSpreadsheetText(value) {
 const str = value == null ? '' : String(value);
 if (!str) return '';
 if (/^[=+\-@\t\r]/.test(str)) return `'${str}`;
 return str;
}

export function exportFilename(months, ext) {
 const cleanExt = ext === 'pdf' ? 'pdf' : 'xlsx';
 if (!Array.isArray(months) || months.length < 12) {
  return `Electricity-Bill-Tracker-Report.${cleanExt}`;
 }
 const fmt = m => `${SHORT_MONTHS[Number(m.slice(5)) - 1]}-${m.slice(0, 4)}`;
 return `Electricity-Bill-Tracker-${fmt(months[0])}-${fmt(months[11])}.${cleanExt}`;
}

function presentNum(value) {
 if (value == null || (typeof value === 'string' && !value.trim())) return null;
 const n = Number(value);
 return Number.isFinite(n) ? n : null;
}

function sumPresent(items) {
 const valid = items.filter(v => v !== null && v !== undefined && Number.isFinite(v));
 return valid.length ? round(valid.reduce((a, b) => a + b, 0)) : null;
}

/**
 * Build a unified, audit-safe annual report structure consumed by both PDF and Excel exporters.
 * - Excludes provisional values from final-only totals.
 * - Never converts missing values to zero.
 * - Never sums opening/closing surplus balances as annual energy totals.
 */
export function buildAnnualExportData({
 months = [],
 rows = [],
 settings = {},
 distributor = 'PuVVNL',
 cycleLabel = '',
 generatedAt = ''
}) {
 const byMonth = new Map(rows.filter(Boolean).map(b => [b.month, b]));
 const customRates = settings.tariffOverride || null;
 const activeTariff = customRates ?? defaultTariff;
 const showSavings = !!customRates || isPuvvnl(distributor);

 const tableRows = months.map(month => {
  const b = byMonth.get(month) || null;
  const label = `${monthNames[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}${b?.provisional ? '*' : ''}`;
  if (!b) {
   return {
    month,
    label,
    status: 'Not recorded',
    provisional: false,
    readingDate: null,
    import: null,
    export: null,
    generation: null,
    consumption: null,
    net: null,
    opening: null,
    closing: null,
    billable: null,
    demand: null,
    subsidy: null,
    amount: null,
    savings: null,
    savingsEstimated: false
   };
  }
  const imp = energyReading(b.import);
  const exp = energyReading(b.export);
  const gen = energyReading(b.generation);
  const cons = householdConsumption(b);
  const net = imp !== null && exp !== null ? round(imp - exp) : null;
  const opening = energyReading(b.opening);
  const calc = imp !== null && exp !== null && opening !== null ? calculate(b, settings) : null;
  const closing = b.provisional ? (calc?.closing ?? null) : energyReading(b.closing);
  const demand = b.provisional ? null : presentNum(b.demand);
  const subsidy = b.provisional ? null : presentNum(b.subsidy);
  const amount = b.provisional ? null : presentNum(b.amount);
  const savResult = showSavings ? monthlySolarSavings(b, activeTariff) : null;
  return {
   month,
   label,
   status: b.provisional ? `Provisional (${b.readingDate || ''})` : 'Final bill',
   provisional: !!b.provisional,
   readingDate: b.readingDate || null,
   import: imp,
   export: exp,
   generation: gen,
   consumption: cons,
   net,
   opening,
   closing,
   billable: calc?.billable ?? null,
   demand,
   subsidy,
   amount,
   savings: savResult?.savings ?? null,
   savingsEstimated: savResult?.source === 'estimated'
  };
 });

 const finalRows = tableRows.filter(r => r.status === 'Final bill');
 const provisionalRows = tableRows.filter(r => r.provisional);
 const recordedFinalCount = finalRows.length;

 // Final-only annual totals (never includes provisional or sums surplus balances!)
 const finalTotals = {
  import: sumPresent(finalRows.map(r => r.import)),
  export: sumPresent(finalRows.map(r => r.export)),
  generation: sumPresent(finalRows.map(r => r.generation)),
  consumption: sumPresent(finalRows.map(r => r.consumption)),
  net: sumPresent(finalRows.map(r => r.net)),
  billable: sumPresent(finalRows.map(r => r.billable)),
  demand: sumPresent(finalRows.map(r => r.demand)),
  subsidy: sumPresent(finalRows.map(r => r.subsidy)),
  amount: sumPresent(finalRows.map(r => r.amount)),
  savings: showSavings ? sumPresent(finalRows.map(r => r.savings)) : null
 };

 // Opening balance of earliest recorded final month & closing balance of latest final month
 const firstFinalWithOpening = finalRows.find(r => r.opening !== null);
 const lastFinalWithClosing = [...finalRows].reverse().find(r => r.closing !== null);

 const footnotes = [
  '— indicates missing or unavailable data; missing months are not treated as zero.',
  'Final-bill annual totals exclude provisional (*) readings. Opening and closing surplus balances are not summed as energy totals.',
  showSavings
   ? (customRates
    ? 'Estimated solar savings use your custom tariff rates saved in Preferences (energy charges only; fixed charges excluded).'
    : 'Estimated solar savings use the maintainer-supplied PuVVNL reference slabs (energy charges only; not independently verified official orders).')
   : 'Solar savings are omitted because no reference tariff is configured for this distributor.'
 ];
 for (const p of provisionalRows) {
  footnotes.push(`* Provisional readings as of ${p.readingDate || 'recorded date'}, not a final electricity bill.`);
 }

 return {
  title: 'Electricity Bill Tracker',
  subtitle: 'Annual Energy & Solar Net-Metering Summary',
  cycleLabel,
  distributor: distributor || '—',
  solarCapacity: num(settings.solarCapacity ?? defaultInstallation.solarCapacity),
  location: settings.location ?? defaultInstallation.location,
  generatedAt: generatedAt || new Date().toISOString().slice(0, 10),
  showSavings,
  recordedFinalCount,
  provisionalCount: provisionalRows.length,
  rows: tableRows,
  finalTotals,
  openingSurplusStart: firstFinalWithOpening?.opening ?? null,
  closingSurplusEnd: lastFinalWithClosing?.closing ?? null,
  footnotes
 };
}
