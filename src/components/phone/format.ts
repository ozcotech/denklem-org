// Amounts and dates, written like in the app (LocalizationHelper, AmountFormatter)

export type Language = 'tr' | 'en';
const locales = { tr: 'tr-TR', en: 'en-US' };
const separators = { tr: { group: '.', decimal: ',' }, en: { group: ',', decimal: '.' } };

const amountFormats = Object.fromEntries((['tr', 'en'] as const).map((language) => [language,
  new Intl.NumberFormat(locales[language], {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
    // The rounding of iOS
    roundingMode: 'halfEven',
  } as Intl.NumberFormatOptions)]));

/** "₺121.600,00" */
export const currency = (amount: number, language: Language) => `₺${amountFormats[language].format(amount)}`;

/**
 * Texts of the engine → texts of the app: "{key}" is a text, "{key|3|₺1200.0}" one with values, and everything around
 * the braces stays. `texts`: the texts of this language (texts.json).
 */
export function translate(text: string, texts: Record<string, string>, language: Language): string {
  let result = text.replace(/₺(\d+(?:\.\d+)?(?:e\+?\d+)?)/g, (_, amount) => currency(Number(amount), language));
  // The inner braces first: a value can be a text itself
  for (let before = ''; before !== result;) {
    before = result;
    result = result.replace(/\{([^{}]*)\}/g, (_, inside: string) => {
      const [name, ...values] = inside.split('|');
      let next = 0;
      return (texts[name] ?? name).replace(/%(?:(\d)\$)?(?:lld|d|@)/g, (_, place) => values[place ? place - 1 : next++] ?? '');
    });
  }
  return result;
}

/** 0.0275 → "2,75" */
export const rate = (value: number, language: Language) =>
  new Intl.NumberFormat(locales[language], { maximumFractionDigits: 2, roundingMode: 'halfEven' } as Intl.NumberFormatOptions)
    .format(value * 100);

/** Whole kurus as shown on the screen, for the net fee of the receipt (SMMPersonResult.receiptNetFee) */
const kurus = (amount: number) => Math.round(Number(amountFormats.en.format(amount).replaceAll(',', '')) * 100);
export const receiptNet = (gross: number, withholding: number) => (kurus(gross) - kurus(withholding)) / 100;

// MARK: Days, as numbers like 20261227

export const toDate = (day: number) => new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100, 12);
export const toDay = (date: Date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

export const longDate = (day: number, language: Language) =>
  new Intl.DateTimeFormat(locales[language], { day: 'numeric', month: 'long', year: 'numeric' }).format(toDate(day));
export const weekday = (day: number, language: Language) =>
  new Intl.DateTimeFormat(locales[language], { weekday: 'long' }).format(toDate(day));

// MARK: Typing an amount

/** What was added to `previous`; null when the text changed in another way (deleted, pasted over) */
function added(text: string, previous: string): [number, number] | null {
  const count = text.length - previous.length;
  let same = 0;
  while (same < previous.length && same < text.length && previous[same] === text[same]) same++;
  return count > 0 && text.slice(same + count) === previous.slice(same) ? [same, same + count] : null;
}

/** Thousand separators while typing, at most two decimals; the other separator typed alone counts as the decimal one */
export function typedAmount(input: string, previous: string, language: Language): string {
  const { group, decimal } = separators[language];
  let text = input;
  const range = added(text, previous);
  if (range) {
    // Computer keyboards have both keys
    if (text.slice(...range) === group) text = text.slice(0, range[0]) + decimal + text.slice(range[1]);
    const parts = text.split(decimal);
    if (previous.includes(decimal) && (parts.length > 2 || parts[parts.length - 1].length > 2)) return previous;
  }
  const cleaned = text.replace(/[^\d.,]/g, '');
  const at = cleaned.lastIndexOf(decimal);
  const isDecimal = at >= 0 && cleaned.length - at - 1 <= 2;
  const whole = (isDecimal ? cleaned.slice(0, at) : cleaned).replace(/[.,]/g, '');
  const cents = isDecimal ? cleaned.slice(at + 1) : '';
  if (!whole && !isDecimal) return '';
  const digits = (whole || '0').replace(/^0+(?=\d)/, '');
  return digits.replace(/\B(?=(\d{3})+$)/g, group) + (isDecimal ? decimal + cents : '');
}

/** NaN when the text is not a number */
export const readAmount = (text: string, language: Language) => {
  const { group, decimal } = separators[language];
  return text ? Number(text.replaceAll(group, '').replace(decimal, '.')) : NaN;
};
