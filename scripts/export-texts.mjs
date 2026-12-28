// Copies the texts the phone needs from the app (Localizable.xcstrings) → src/components/phone/texts.json.
// Called by build-engine.sh. A text that is missing in the app stops it.
import { readFileSync, writeFileSync } from 'node:fs';

const app = process.env.APP ?? `${process.env.HOME}/Denklem-SwiftUI`;
const { strings } = JSON.parse(readFileSync(`${app}/Denklem/Localizable.xcstrings`, 'utf8'));

/** Whole groups by their beginning, single texts by their full key */
const wanted = [
  'app.name', 'tab.home', 'tab.time', 'general.calculate', 'general.done',
  'dispute_category.', 'dispute_type.short.', 'dispute_type.not_selected', 'agreement_status.short.', 'calculation_type.',
  'screen.title.', 'input.', 'result.', 'smm_result.', 'about.smm_receipt', 'smm_calculation_type.',
  'time_calculation.', 'error.calculation_failed',
  'validation.', 'rent_special.', 'consumer_dispute.', 'reinstatement.', 'serial_disputes.', 'smm_calculation.',
  'attorney_fee.', 'court_type.', 'agreement_status.', 'calculation.type_header', 'general.warning', 'dispute_type.rent',
  'dispute_type.consumer', 'ministry_payment.', 'tariff_year.new_year_note', ...process.argv.slice(2),
];
const keys = Object.keys(strings)
  .filter((key) => wanted.some((w) => (w.endsWith('.') ? key.startsWith(w) : key === w)) && !key.endsWith('.description'))
  .sort();

const texts = { tr: {}, en: {} };
for (const language of ['tr', 'en']) {
  for (const key of keys) {
    const value = strings[key].localizations?.[language]?.stringUnit?.value;
    if (value === undefined) throw new Error(`No ${language} text for ${key}`);
    texts[language][key] = value;
  }
}
writeFileSync(new URL('../src/components/phone/texts.json', import.meta.url), JSON.stringify(texts, null, 1) + '\n');
console.log(`${keys.length} texts in 2 languages`);
