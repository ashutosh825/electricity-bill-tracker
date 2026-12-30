import {calculate, energyReading, householdConsumption, monthNames, round} from './ledger.js';

const formatUnits = value => Number(value).toLocaleString('en-IN', {maximumFractionDigits: 2});
const formatKwh = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? 'Not recorded' : `${formatUnits(value)} kWh`;
const formatSignedKwh = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? 'Not recorded' : `${value > 0 ? '+' : ''}${formatUnits(value)} kWh`;
const monthLabel = month => month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? `${monthNames[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}` : 'Unknown month';

function rawNumeric(value) {
 if (value == null || (typeof value === 'string' && !value.trim()) || !['number', 'string'].includes(typeof value)) return null;
 const n = Number(value);
 return Number.isFinite(n) ? n : null;
}

export function buildAlertDetail(bill, issue, previous = null) {
 const safeBill = bill || {};
 const imp = rawNumeric(safeBill.import);
 const exp = rawNumeric(safeBill.export);
 const opening = rawNumeric(safeBill.opening);
 const closing = rawNumeric(safeBill.closing);
 const generation = energyReading(safeBill.generation);
 const prevClosing = previous ? rawNumeric(previous.closing) : null;
 const prevLabel = previous?.month ? monthLabel(previous.month) : 'Previous month';
 const text = String(issue || 'Reconciliation alert');

 // 1. Closing surplus mismatch
 if (text.startsWith('Closing surplus')) {
  const validInputs = imp !== null && imp >= 0 && exp !== null && exp >= 0 && opening !== null && opening >= 0;
  const expected = validInputs ? calculate(safeBill).closing : null;
  const diff = expected !== null && closing !== null ? round(closing - expected) : null;
  const missingFields = [
   opening === null ? 'opening surplus' : null,
   imp === null ? 'grid import' : null,
   exp === null ? 'grid export' : null,
   closing === null ? 'reported closing surplus' : null
  ].filter(Boolean);

  let reason = 'The closing surplus discrepancy could not be calculated because required readings are missing or invalid.';
  if (diff !== null) {
   if (diff > 0) reason = `The reported closing surplus exceeds the calculated closing surplus by ${formatUnits(diff)} kWh.`;
   else if (diff < 0) reason = `The reported closing surplus is lower than the calculated closing surplus by ${formatUnits(Math.abs(diff))} kWh.`;
   else reason = 'The reported closing surplus matches the calculated closing surplus.';
  } else if (missingFields.length) {
   reason = `Cannot calculate an exact difference because ${missingFields.join(', ')} is missing.`;
  }

  return {
   month: safeBill.month || '',
   monthLabel: monthLabel(safeBill.month),
   title: 'Closing surplus mismatch',
   message: text,
   uncalculable: diff === null,
   readings: [
    {label: 'Opening surplus', value: formatKwh(opening)},
    {label: 'Grid import', value: formatKwh(imp)},
    {label: 'Grid export', value: formatKwh(exp)}
   ],
   comparison: [
    {label: 'Expected closing surplus', value: formatKwh(expected)},
    {label: 'Reported closing surplus', value: formatKwh(closing)},
    {label: 'Difference', value: formatSignedKwh(diff), tone: diff === null || diff === 0 ? 'neutral' : 'warning'}
   ],
   formula: 'Expected closing surplus = max(0, Opening surplus + Grid export − Grid import)',
   substitution: validInputs
    ? `= max(0, ${formatUnits(opening)} + ${formatUnits(exp)} − ${formatUnits(imp)})\n= ${formatUnits(expected)} kWh`
    : 'Cannot substitute missing or negative readings.',
   reason,
   action: 'Verify the opening surplus, imported units, exported units and closing balance against the original electricity bill.'
  };
 }

 // 2. Opening surplus carry-forward mismatch
 if (text.startsWith('Opening surplus')) {
  const hasPrev = !!previous && prevClosing !== null;
  const diff = hasPrev && opening !== null ? round(opening - prevClosing) : null;
  let reason = `Cannot compare carry-forward balance because ${!previous ? 'the previous month bill is not recorded' : `${prevLabel} closing surplus is missing`}.`;
  if (diff !== null) {
   if (diff > 0) reason = `This month’s opening surplus exceeds ${prevLabel}’s reported closing surplus by ${formatUnits(diff)} kWh.`;
   else if (diff < 0) reason = `This month’s opening surplus is lower than ${prevLabel}’s reported closing surplus by ${formatUnits(Math.abs(diff))} kWh.`;
   else reason = `This month’s opening surplus matches ${prevLabel}’s closing surplus.`;
  } else if (opening === null && hasPrev) {
   reason = 'Cannot calculate an exact difference because this month’s opening surplus is not recorded.';
  }

  return {
   month: safeBill.month || '',
   monthLabel: monthLabel(safeBill.month),
   title: 'Opening surplus carry-forward mismatch',
   message: text,
   uncalculable: diff === null,
   readings: [
    {label: 'Previous billing month', value: previous?.month ? prevLabel : 'Not recorded'},
    {label: 'Previous closing surplus', value: formatKwh(prevClosing)},
    {label: 'Current opening surplus', value: formatKwh(opening)}
   ],
   comparison: [
    {label: 'Expected opening surplus', value: formatKwh(prevClosing)},
    {label: 'Recorded opening surplus', value: formatKwh(opening)},
    {label: 'Difference', value: formatSignedKwh(diff), tone: diff === null || diff === 0 ? 'neutral' : 'warning'}
   ],
   formula: 'Carry-forward difference = Current opening surplus − Previous closing surplus',
   substitution: diff !== null
    ? `= ${formatUnits(opening)} − ${formatUnits(prevClosing)}\n= ${formatSignedKwh(diff)}`
    : 'Cannot substitute missing previous closing or current opening surplus.',
   reason,
   action: `Check ${prevLabel}’s reported closing surplus and this month’s opening surplus against the original bills. An annual reset or utility adjustment can also cause a difference.`
  };
 }

 // 3. Solar export exceeds recorded generation
 if (text.startsWith('Solar export')) {
  const validExp = energyReading(safeBill.export);
  const diff = validExp !== null && generation !== null ? round(validExp - generation) : null;
  const consumption = householdConsumption(safeBill);
  return {
   month: safeBill.month || '',
   monthLabel: monthLabel(safeBill.month),
   title: 'Solar export exceeds generation',
   message: text,
   uncalculable: diff === null,
   readings: [
    {label: 'Grid import', value: formatKwh(imp)},
    {label: 'Grid export', value: formatKwh(validExp)},
    {label: 'Recorded solar generation', value: formatKwh(generation)}
   ],
   comparison: [
    {label: 'Solar generation', value: formatKwh(generation)},
    {label: 'Grid export', value: formatKwh(validExp)},
    {label: 'Export above generation', value: formatSignedKwh(diff), tone: diff !== null && diff > 0 ? 'warning' : 'neutral'},
    {label: 'Household consumption', value: consumption === null ? 'Cannot calculate' : formatKwh(consumption)}
   ],
   formula: 'Household consumption = Grid import + Solar generation − Grid export\nExport excess = Grid export − Solar generation',
   substitution: diff !== null
    ? `Export excess = ${formatUnits(validExp)} − ${formatUnits(generation)}\n= ${formatSignedKwh(diff)}`
    : 'Cannot substitute missing generation or export readings.',
   reason: diff !== null && diff > 0
    ? `Grid export is ${formatUnits(diff)} kWh higher than recorded inverter solar generation. Unless battery storage discharged to the grid, the two values likely cover different meter periods or contain an entry error.`
    : 'Recorded export cannot be compared with solar generation because a required reading is missing.',
   action: 'Confirm that your inverter generation log and utility export meter cover the exact same billing dates, and verify both entries.'
  };
 }

 // 4. Negative meter or surplus value
 if (text.startsWith('Negative')) {
  const entries = [
   ['Grid import', 'import', imp],
   ['Grid export', 'export', exp],
   ['Opening surplus', 'opening', opening],
   ['Reported closing surplus', 'closing', closing]
  ];
  const flagged = entries.filter(([, , v]) => v !== null && v < 0);
  return {
   month: safeBill.month || '',
   monthLabel: monthLabel(safeBill.month),
   title: 'Negative meter or surplus value',
   message: text,
   uncalculable: flagged.length === 0,
   readings: entries.map(([label, , v]) => ({
    label,
    value: formatKwh(v),
    tone: v !== null && v < 0 ? 'warning' : undefined
   })),
   comparison: [
    {label: 'Flagged entries', value: flagged.length ? flagged.map(([label]) => label).join(', ') : 'None detected', tone: flagged.length ? 'warning' : 'neutral'}
   ],
   formula: 'Energy and surplus readings must be zero or positive (≥ 0 kWh).',
   substitution: flagged.length
    ? flagged.map(([label, , v]) => `${label}: ${formatKwh(v)} (< 0)`).join('\n')
    : 'Check all recorded readings for invalid signs.',
   reason: flagged.length
    ? `One or more saved values are negative (${flagged.map(([label]) => label.toLowerCase()).join(', ')}), which usually indicates a typo or sign error during entry or PDF review.`
    : 'A negative value was flagged during validation.',
   action: 'Review the flagged fields against the original electricity bill and correct any unintended minus signs.'
  };
 }

 // 5. General / fallback reconciliation alert
 const net = imp !== null && exp !== null ? round(imp - exp) : null;
 return {
  month: safeBill.month || '',
  monthLabel: monthLabel(safeBill.month),
  title: 'Reconciliation alert',
  message: text,
  uncalculable: true,
  readings: [
   {label: 'Opening surplus', value: formatKwh(opening)},
   {label: 'Grid import', value: formatKwh(imp)},
   {label: 'Grid export', value: formatKwh(exp)},
   {label: 'Reported closing surplus', value: formatKwh(closing)},
   {label: 'Net usage', value: formatSignedKwh(net)}
  ],
  comparison: [],
  formula: 'Net usage = Grid import − Grid export\nBillable units = max(0, Grid import − Grid export − Opening surplus)',
  substitution: imp !== null && exp !== null
   ? `Net usage = ${formatUnits(imp)} − ${formatUnits(exp)} = ${formatSignedKwh(net)}`
   : 'Cannot calculate net usage because import or export is missing.',
  reason: text,
  action: 'Verify the recorded values against the original electricity bill.'
 };
}

export function alertShortTitle(issue) {
 const text = String(issue || '');
 if (text.startsWith('Closing surplus')) return 'Closing surplus mismatch';
 if (text.startsWith('Opening surplus')) return 'Opening surplus carry-forward mismatch';
 if (text.startsWith('Solar export')) return 'Solar export exceeds generation';
 if (text.startsWith('Negative')) return 'Negative meter or surplus value';
 return text;
}
