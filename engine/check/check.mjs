// Asks the website's engine the questions of build/reference.jsonl (written by the app's own code) and compares every
// number exactly and every amount and date as text. Any difference: exit code 1.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { startEngine } from '../../src/components/phone/engine.ts';
import { currency, rate, receiptNet, longDate, weekday } from '../../src/components/phone/format.ts';

const here = new URL('.', import.meta.url);
const lines = readFileSync(process.argv[2] ?? new URL('build/reference.jsonl', here), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const today = lines.find((line) => line.start).today;
const engine = await startEngine(gunzipSync(readFileSync(new URL('../../src/assets/engine/denklem.bin', here))), today);

let compared = 0, different = 0;
const same = (what, ask, app, web) => {
  compared++;
  if (JSON.stringify(app) === JSON.stringify(web)) return;
  if (++different <= 20) console.log('DIFFERENT', what, JSON.stringify(ask), 'app', JSON.stringify(app), 'web', JSON.stringify(web));
};

let fees = 0, days = 0;
for (const line of lines) {
  if (line.ask) {
    fees++;
    const [year, disputeType, monetary, agreed, partyCount, amount] = line.ask;
    const web = engine.mediationFee({ year, disputeType, isMonetary: !!monetary, hasAgreement: !!agreed, partyCount, amount });
    same('error', line.ask, !!line.error, 'error' in web);
    if (line.error || 'error' in web) continue;
    same('fee', line.ask, line.fee, web.fee);
    same('bracketTotal', line.ask, line.bracketTotal ?? null, web.bracketTotal);
    same('minimumFee', line.ask, line.minimumFee ?? null, web.minimumFee);
    same('note', line.ask, line.note, web.minimumFeeNote !== null);
    same('steps', line.ask, line.steps, web.steps.map((s) => [s.tierAmount, s.rate, s.fee, s.from]));
    const shown = [web.fee, web.bracketTotal, web.minimumFee].filter((v) => v !== null)
      .concat(web.steps.flatMap((s) => [s.tierAmount, s.fee, s.from]));
    for (const language of ['tr', 'en']) {
      same('texts', line.ask, line.texts[language], shown.map((v) => currency(v, language)));
      same('rates', line.ask, line.rates[language], web.steps.map((s) => rate(s.rate, language)));
    }
    if (line.receipt) {
      const r = web.receipt;
      same('receipt', line.ask, line.receipt, [r.gross, r.withholding, r.net, r.vat, r.total]);
      for (const language of ['tr', 'en']) {
        same('receiptTexts', line.ask, line.receiptTexts[language],
          [r.gross, r.withholding, receiptNet(r.gross, r.withholding), r.vat, r.total].map((v) => currency(v, language)));
      }
    } else same('no receipt', line.ask, null, web.receipt);
  } else {
    days++;
    const web = engine.timeLimits(line.start);
    same('limits', line.start, line.limits.length, web.length);
    line.limits.forEach((limit, i) => {
      const w = web[i];
      same('weeks', line.start, limit.weeks, [w.weeks, w.extendedWeeks]);
      same('ends', line.start, limit.ends, [w.deadline, w.extendedDeadline]);
      same('progress', line.start, limit.progress, [w.progress, w.extensionProgress]);
      same('types', line.start, limit.types, w.types.map((t) => t.name));
      const kind = /^(\w+)/.exec(limit.status)[1], left = Number(/\d+/.exec(limit.status)?.[0] ?? 0);
      same('status', line.start, [kind === 'running', kind === 'ended', left], [w.status.isNormal, w.status.isEnded, w.status.days]);
      for (const language of ['tr', 'en']) {
        same('dates', line.start, limit.dates[language],
          [w.deadline, w.extendedDeadline].flatMap((d) => [longDate(d, language), weekday(d, language)]));
      }
    });
  }
}
console.log(`${fees} fees and ${days} days, ${compared} comparisons, ${different} different`);
process.exit(different ? 1 : 0);
