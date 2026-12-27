// Asks the website's engine the questions of build/reference-tr.jsonl and -en.jsonl (answered by the app's own files on
// the Mac) and compares every number exactly and every text letter by letter. Any difference: exit code 1.
// Another folder with these two files can be given as argument.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { screens, startEngine } from '../../src/components/phone/engine.ts';
import { currency, longDate, rate, receiptNet, translate, weekday } from '../../src/components/phone/format.ts';

const file = (path) => readFileSync(new URL(path, import.meta.url));
const folder = process.argv[2] ? `file://${process.argv[2]}/` : new URL('build/', import.meta.url);
const texts = JSON.parse(file('../../src/components/phone/texts.json'));
const wasm = gunzipSync(file('../../src/assets/engine/denklem.bin'));
const names = Object.keys(screens);

let compared = 0, different = 0;
const report = (what, line, app, web) => {
  if (++different <= 20) console.log('DIFFERENT', what, JSON.stringify(line.steps ?? line.start ?? ''), 'app', JSON.stringify(app), 'web', JSON.stringify(web));
};

for (const language of ['tr', 'en']) {
  const lines = readFileSync(new URL(`reference-${language}.jsonl`, folder), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  if (lines[0].language !== language) throw new Error(`Not the ${language} reference`);
  const engine = await startEngine(wasm, lines[0].today);
  const same = (what, line, app, web) => {
    if (app !== null && web !== null && typeof app === 'object' && typeof web === 'object') {
      const keys = Object.keys(app);
      if (keys.join() !== Object.keys(web).join()) return report(`${what} (names)`, line, keys, Object.keys(web));
      for (const key of keys) same(`${what}.${key}`, line, app[key], web[key]);
      return;
    }
    compared++;
    if (app !== (typeof web === 'string' ? translate(web, texts[language], language) : web)) report(what, line, app, web);
  };

  /** Texts the page writes itself */
  const sameText = (what, app, web) => {
    compared++;
    if (app !== web) report(what, {}, app, web);
  };

  const count = Object.fromEntries([...names, 'steps', 'fees', 'days'].map((name) => [name, 0]));
  for (const line of lines) {
    if (line.steps) {
      const name = names[line.screen];
      count[name]++;
      engine.open(name);
      const states = line.steps.map((step) => {
        count.steps++;
        return step === 'tap' ? engine.calculate() : step === 'edit' ? engine.editingBegan()
          : engine.set(screens[name][step[0]], step[1] ?? NaN);
      });
      same(name, line, line.states, line.states.length === 1 ? states.slice(-1) : states);
      // The calculators of the app without its view models
      if (line.fees) {
        count.fees++;
        const { result } = states.at(-1);
        if (!result) report(`${name}: no fee`, line, line.fees, null);
        else for (const [key, amount] of Object.entries(line.fees)) same(`${name} fees.${key}`, line, amount, result[key]);
      }
    } else if (line.start) {
      count.days++;
      same('limits', line, line.limits, engine.timeLimits(line.start).map((w) => ({
        weeks: [w.weeks, w.extendedWeeks], ends: [w.deadline, w.extendedDeadline], progress: [w.progress, w.extensionProgress],
        // TimeLimit.Status, as Swift writes it
        status: w.status.isEnded ? 'ended' : w.status.days ? `${w.status.isNormal ? 'running' : 'extended'}(days: ${w.status.days})`
          : w.daysPassed > w.weeks * 7 ? 'lastExtendedDay' : 'lastDay',
        types: w.types.map((type) => type.name),
        dates: [w.deadline, w.extendedDeadline].flatMap((day) => [longDate(day, language), weekday(day, language)]),
      })));
    } else if (line.amounts) {
      count.amounts = line.amounts.length;
      for (const [amount, text] of line.amounts) sameText('amount', text, currency(amount, language));
    } else if (line.rates) {
      for (const [value, text] of line.rates) sameText('rate', text, rate(value, language));
    } else if (line.receipts) {
      count.receipts = line.receipts.length;
      for (const [gross, withholding, net] of line.receipts) sameText('net fee', net, currency(receiptNet(gross, withholding), language));
    }
  }
  console.log(language, JSON.stringify(count));
}
console.log(`${compared} comparisons, ${different} different`);
process.exit(different ? 1 : 0);
