// The screens of the phone as HTML. Texts come from the app (texts.json), numbers from its calculation (engine.ts).
// Only the few sentences in `page` belong to the website.
import type { FormName, Receipt, State, Step, TimeLimit } from './engine';
import { currency, longDate, rate, receiptNet, toDate, translate, weekday, type Language } from './format';
import { images } from './images';
import texts from './texts.json';

export const appStore = 'https://apps.apple.com/tr/app/denklem/id6746580824';
/** The article of the tenancy fee, at the journal; the app contains it */
const article = 'https://doi.org/10.21492/inuhfd.1432170';

const page = {
  tr: {
    back: 'Geri', close: 'Kapat', year: 'Tarife yılı', clear: 'Tutarı sil', less: 'Azalt', more: 'Artır',
    previousDay: 'Önceki gün', nextDay: 'Sonraki gün', previousMonth: 'Önceki ay', nextMonth: 'Sonraki ay',
    calendar: 'Takvimi aç', required: 'zorunlu alan',
    failed: 'Hesaplama yüklenemedi. Sayfayı yenileyin.',
  },
  en: {
    back: 'Back', close: 'Close', year: 'Tariff year', clear: 'Clear amount', less: 'Decrease', more: 'Increase',
    previousDay: 'Previous day', nextDay: 'Next day', previousMonth: 'Previous month', nextMonth: 'Next month',
    calendar: 'Open calendar', required: 'required',
    failed: 'The calculation could not be loaded. Please reload the page.',
  },
};

export interface Form {
  name: FormName; state: State;
  /** Amounts as they stand in the fields */
  typed: Record<string, string>;
  /** Field whose menu is open */
  openMenu: string | null;
}
export interface TimeForm { start: number; today: number; limits: TimeLimit[]; month: number | null }

const icon = {
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M6 9l6 6 6-6"/>',
  upDown: '<path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>', x: '<path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
  book: '<path d="M4 5.500c3-1 5.500-.7 8 1 2.500-1.700 5-2 8-1v13c-3-1-5.500-.7-8 1-2.500-1.700-5-2-8-1zM12 6.500v13"/>',
  warning: '<path d="M12 4L2.500 20h19zM12 10v4.500M12 17.300v.2"/>',
};
const svg = (name: keyof typeof icon, size = 20) =>
  `<svg class="ph-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${icon[name]}</svg>`;
const image = (source: string, size: number, name = '') =>
  `<img src="${source}" width="${size}" height="${size}" alt="" class="${name}" decoding="async">`;

export function views(language: Language) {
  /** A text of the engine; `t`: a text by its key, with values after "|" */
  const say = (text: string) => translate(text, texts[language], language);
  const t = (key: string) => say(`{${key}}`);
  const p = page[language];
  const lira = (amount: number) => currency(amount, language);

  /** Titles are on the left like in the app, only the home screen has its name in the center; large on a tab of its own */
  const bar = (title: string, right = '', isTab = false) => `
    <header class="ph-bar ${isTab ? 'ph-bar-large' : ''}">
      ${isTab ? '' : `<button class="ph-round" data-do="back" aria-label="${p.back}">${svg('left', 24)}</button>`}
      <h2>${title}</h2>
      ${right}
    </header>`;
  const row = (label: string, value: string, isStrong = false) =>
    `<div class="ph-row ${isStrong ? 'ph-strong' : ''}"><dt>${label}</dt><dd>${value}</dd></div>`;
  const mark = '<span class="ph-mark" aria-hidden="true">!</span>';
  const note = (text: string) => `<p class="ph-note"><span aria-hidden="true">i</span>${text}</p>`;

  // MARK: Home

  const card = (id: FormName, picture: string, title: string, subtitle = '') => `
    <button class="ph-card ph-tile" data-do="open" data-value="${id}">
      ${image(picture, 52)}<span>${title.replace('\n', '<br>')}${subtitle ? `<small>${subtitle}</small>` : ''}</span>
    </button>`;

  const home = () => `
    <div class="ph-photo" style="background-image:url(${images.handshake})"></div>
    <h2 class="ph-name">${t('app.name')}</h2>
    <div class="ph-home">
      <div class="ph-tiles">
        ${card('tenancy', images.tenancy, t('dispute_category.rent_special'), t('dispute_category.rent_special.subtitle'))}
        ${card('consumer', images.consumer, t('dispute_category.consumer_dispute'))}
        ${card('reinstatement', images.reinstatement, t('dispute_category.reinstatement'))}
        ${card('serial', images.serial, t('dispute_category.serial_disputes'))}
        ${card('smm', images.receipt, t('dispute_category.smm_calculation'))}
        ${card('attorney', images.attorney, t('dispute_category.attorney_fee'))}
      </div>
      <button class="ph-main ph-main-large" data-do="open" data-value="mediation">
        ${image(images.mediation, 60)}
        <span>${t('dispute_category.mediation_fee')}<small>${t('dispute_category.mediation_fee.subtitle')}</small></span>
        ${svg('right', 22)}
      </button>
    </div>`;

  // MARK: Parts of a form

  const isMissing = ({ state }: Form, field: string) => state.missing.includes(field);
  /** Place of the mark: it comes and goes while the visitor types elsewhere */
  const markPlace = (form: Form, field: string) =>
    `<span class="ph-mark-place" data-mark="${field}">${isMissing(form, field) ? mark : ''}</span>`;

  const question = (label: string, content: string, place = '') =>
    `<div class="ph-question"><span>${label}${place}</span>${content}</div>`;

  const segments = (field: string, label: string, options: [number, string][], chosen: number) => question(label, `
    <div class="ph-segments" role="radiogroup" aria-label="${label}">
      ${options.map(([value, text]) => `<button role="radio" aria-checked="${value === chosen}"
        data-do="set" data-field="${field}" data-value="${value}">${text}</button>`).join('')}
    </div>`);
  const yesNo = (form: Form, field: string, label: string, yes: string, no: string) =>
    segments(field, label, [[1, yes], [0, no]], form.state[field] ? 1 : 0);

  const amountField = (form: Form, field: string, label: string) => {
    const text = form.typed[field] ?? '';
    return `<div class="ph-field"><span aria-hidden="true">₺</span>
      <input data-amount="${field}" inputmode="decimal" autocomplete="off" placeholder="0" value="${text}"
        aria-label="${label}" ${isMissing(form, field) ? 'aria-invalid="true"' : ''}>
      ${markPlace(form, field)}
      <button class="ph-clear" data-do="clear" data-field="${field}" aria-label="${p.clear}" ${text ? '' : 'hidden'}>${svg('x', 22)}</button>
    </div>`;
  };
  const amount = (form: Form, field: string, label: string) => question(label, amountField(form, field, label));

  /** What is allowed, for a number outside the limits (FormCountField) */
  const countNote = (kind: string, text: string, minimum: number) =>
    !text ? '' : Number(text) < minimum ? t(`validation.${kind}_count.too_few|${minimum}`)
      : Number(text) > 1000 ? t(`validation.${kind}_count.too_many|1000`) : '';

  /** `kind`: what is counted, party or file. Parties start with 2, files are an open question. The lowest number of
   *  parties depends on the tariff: from 2027 on the ones who were reached count, and that can be a single one. */
  const count = (form: Form, field: string, label: string, kind: 'party' | 'file') => {
    const minimum: number = kind === 'party' ? form.state.fewestParties : 1, text: string = form.state[field], value = Number(text), wrong = countNote(kind, text, minimum);
    const step = (by: number, name: string, isPossible: boolean) =>
      `<button data-do="count" data-field="${field}" data-value="${by}" aria-label="${name}" ${isPossible ? '' : 'disabled'}>${svg(by < 0 ? 'minus' : 'plus')}</button>`;
    return question(label, `<div class="ph-field ph-count">
        ${step(-1, p.less, value > minimum)}
        <input data-count="${field}" data-kind="${kind}" data-minimum="${minimum}" inputmode="numeric" autocomplete="off" maxlength="4"
          placeholder="${kind === 'party' ? 2 : 0}" value="${text}" aria-label="${label}">
        ${markPlace(form, field)}
        ${step(1, p.more, value < 1000)}
      </div><p class="ph-wrong" ${wrong ? '' : 'hidden'}>${wrong}</p>`);
  };

  interface Choice { value: number; title: string; subtitle?: string }
  /** `text`: a note above the choices */
  const menu = (field: string, choices: Choice[], chosen: number | null, text = '') => `
    <ul class="ph-menu ph-menu-${field} ${text ? 'ph-menu-noted' : ''}" role="menu">
      ${text ? `<li role="none">${note(text)}</li>` : ''}
      ${choices.map(({ value, title, subtitle }) => `<li role="none"><button role="menuitemradio" aria-checked="${value === chosen}"
        data-do="choose" data-field="${field}" data-value="${value}">${value === chosen ? svg('check', 18) : ''}
        <span>${title}${subtitle ? `<small>${subtitle}</small>` : ''}</span></button></li>`).join('')}
    </ul>`;
  const menuRow = (form: Form, field: string, label: string, chosenText: string | null, choices: Choice[]) => `
    <div class="ph-question ph-question-menu">
      <button class="ph-choice" data-do="menu" data-value="${field}" aria-expanded="${form.openMenu === field}">
        <span>${label}</span>${markPlace(form, field)}
        <b>${chosenText ?? t('dispute_type.not_selected')}</b>${svg('upDown', 18)}
      </button>
      ${form.openMenu === field ? menu(field, choices, form.state[field]) : ''}
    </div>`;

  /** A claim that can be chosen, with its amount below */
  const claim = (form: Form, field: 'eviction' | 'determination') => {
    const isChecked: boolean = form.state[field], label = t(`rent_special.${field}_amount_label`);
    return `<button class="ph-check" role="checkbox" aria-checked="${isChecked}" data-do="toggle" data-field="${field}">
        <i>${isChecked ? svg('check', 18) : ''}</i><span>${t(`rent_special.${field}`)}<small>${label}</small></span>
      </button>${isChecked ? amountField(form, `${field}Amount`, label) : ''}`;
  };

  // MARK: The seven forms

  const agreementRow = (form: Form) => yesNo(form, 'agreement', t('screen.title.agreement_status'),
    t('agreement_status.short.agreed'), t('agreement_status.short.not_agreed'));
  const subjectRow = (form: Form) => yesNo(form, 'monetary', t('screen.title.subject_selection'),
    t('calculation_type.monetary'), t('calculation_type.non_monetary'));

  const questions: Record<FormName, (form: Form) => string> = {
    mediation: (form) => {
      const { monetary, agreement, type, types, asksType, partiesLabel } = form.state;
      return subjectRow(form) + agreementRow(form)
        + (asksType ? menuRow(form, 'type', t('screen.title.dispute_type'), type === null ? null : say(types[type]),
          types.map((name: string, value: number) => ({ value, title: say(name) }))) : '')
        + (!agreement ? count(form, 'parties', say(partiesLabel), 'party')
          : monetary ? amount(form, 'amount', t('input.agreement_amount')) : '');
    },
    tenancy: (form) => yesNo(form, 'attorneyFee', t('rent_special.selection_screen_title'),
      t('rent_special.picker_attorney_fee'), t('rent_special.picker_mediation_fee'))
      + question(t('rent_special.select_at_least_one'), claim(form, 'eviction') + claim(form, 'determination'), markPlace(form, 'claims')),
    consumer: (form) => segments('payer', t('consumer_dispute.payer_label'), [[0, t('consumer_dispute.payer.consumer')],
      [1, t('consumer_dispute.payer.equal')], [2, t('consumer_dispute.payer.seller_short')]], form.state.payer)
      + (form.state.asksParties ? count(form, 'parties', say(form.state.partiesLabel), 'party') : '')
      + amount(form, 'amount', t('consumer_dispute.agreement_amount_label')),
    reinstatement: (form) => agreementRow(form) + (form.state.agreement
      ? amount(form, 'compensation', t('reinstatement.non_reinstatement_compensation'))
        + amount(form, 'idleWage', t('reinstatement.idle_period_wage')) + amount(form, 'otherRights', t('reinstatement.other_rights_total'))
      : count(form, 'parties', say(form.state.partiesLabel), 'party')),
    serial: (form) => (form.state.asksType ? yesNo(form, 'commercial', t('serial_disputes.dispute_type_label'),
      t('serial_disputes.commercial_short'), t('serial_disputes.non_commercial_short')) : '')
      + count(form, 'files', t('serial_disputes.file_count_label'), 'file'),
    smm: (form) => `<div class="ph-pair">${[['vat', 'smm_result.vat'], ['withholding', 'smm_result.withholding']]
      .map(([field, label]) => yesNo(form, field, t(label), t('smm_calculation.included'), t('smm_calculation.excluded'))).join('')}</div>`
      + amount(form, 'amount', t('smm_calculation.amount_label')),
    attorney: (form) => {
      const { monetary, agreement, court, courts } = form.state;
      return subjectRow(form) + agreementRow(form) + (monetary ? amount(form, 'amount', say(form.state.amountLabel)) : agreement
        ? menuRow(form, 'court', t('attorney_fee.court_type'), court === null ? null : say(courts[court].name),
          courts.map((c: any, value: number) => ({ value, title: say(c.fullName), subtitle: lira(c.fee) }))) : '');
    },
  };

  /** Font size of a long amount: it stays on one line */
  const big = (value: number) => `<strong style="--length:${lira(value).length}">${lira(value)}</strong>`;

  /** Button and fee: the part that changes while typing */
  const outcome = ({ name, state }: Form) => `
    ${state.error ? `<p class="ph-error" role="alert">${say(state.error)}</p>` : ''}
    <button class="ph-main" data-do="calculate" aria-disabled="${!state.can}">
      <span>${t('general.calculate')}</span><i>${svg('right', 20)}</i>
    </button>
    ${state.fees.length ? `
      <button class="ph-card ph-fee" data-do="details">
        <span aria-live="polite">${state.fees.map(([title, value]) =>
          `<span class="ph-one-fee"><span class="ph-label">${say(title)}</span>${big(value)}</span>`).join('')}</span>
        <span class="ph-more"><span>${t('result.details')}${
          state.feesNote ? `<span class="ph-fees-note">${say(state.feesNote)}</span>` : ''}</span>${svg('right', 16)}</span>
      </button>` : ''}
    ${name === 'smm' ? `<p class="ph-reminder">${t('smm_calculation.note')}</p>` : ''}`;

  const form = (form: Form) => {
    const { title, years, year, yearNote } = form.state, isOpen = form.openMenu === 'year';
    return `
    ${bar(say(title), years.length ? `<button class="ph-round ph-year" data-do="menu" data-value="year"
      aria-label="${p.year}: ${year}" aria-expanded="${isOpen}">${yearNote ? '<em aria-hidden="true">i</em>' : ''}${year}${svg('down', 16)}</button>` : '')}
    ${isOpen ? menu('year', [...years].sort((a, b) => b - a).map((value) => ({ value, title: String(value) })), year, yearNote ? say(yearNote) : '') : ''}
    <div class="ph-scroll">
      <div class="ph-card ph-form">${questions[form.name](form)}</div>
      <div class="ph-outcome">${outcome(form)}</div>
    </div>`;
  };

  // MARK: Details of a fee

  const sheet = (title: string, content: string) => `
    <div class="ph-shade" data-do="close"></div>
    <section class="ph-sheet" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1">
      <span class="ph-grip" aria-hidden="true"></span>
      <button class="ph-round ph-close" data-do="close" aria-label="${p.close}">${svg('check', 22)}</button>
      <div class="ph-sheet-scroll">${content}</div>
    </section>`;

  /** Label, value (none: no row), stands out */
  type Row = [string, string | null, boolean?];
  const money = (value: number | null) => value === null ? null : lira(value);
  const infoCard = (title: string | null, rows: Row[], ...notes: (string | null)[]) => `
    <div class="ph-card ph-details">${title ? `<h3>${title}</h3>` : ''}
      <dl>${rows.filter(([, value]) => value !== null).map(([label, value, isStrong]) => row(label, value!, isStrong)).join('')}</dl>
      ${notes.filter((text) => text).map((text) => note(say(text!))).join('')}</div>`;
  /** Two results: why (WhyTwoResultsCard), then a card for each one with its explanation, amounts and source */
  const whyTwoResults = (text: string) => `
    <div class="ph-card ph-details"><h3>${t('result.two_views.title')}</h3><p class="ph-explanation">${text}</p></div>`;
  const resultCard = (title: string, text: string, rows: Row[], { notes = [], source = '', link = '' }:
    { notes?: string[]; source?: string; link?: string } = {}) => `
    <div class="ph-card ph-details"><h3>${title}</h3><p class="ph-explanation">${text}</p>
      <dl>${rows.map(([label, value, isStrong]) => row(label, value!, isStrong)).join('')}</dl>
      ${notes.map((text) => note(say(text))).join('')}
      ${source ? `<p class="ph-source">${source}</p>` : ''}${link}</div>`;
  const feeCard = (title: string, value: number, below = '') =>
    `<div class="ph-card ph-hero-fee"><span>${title}</span>${big(value)}${below ? `<span>${below}</span>` : ''}</div>`;
  const warning = (title: string, messages: string[]) => `<div class="ph-warning"><h3>${svg('warning', 18)}${title}</h3>
    ${messages.map((message) => `<p>${say(message)}</p>`).join('')}</div>`;
  const legal = (text: string) => `<p class="ph-card ph-legal">${svg('book', 16)}<span>${say(text)}</span></p>`;

  const method = (result: { steps: Step[]; bracketTotal: number | null; minimumFee: number | null; minimumFeeNote: string | null }) =>
    infoCard(t('result.calculation_method'), [
      ...result.steps.map((step, i): Row => [
        i === 0 ? `${t('result.first_tier')} ${lira(step.tierAmount)}`
          : step.limit === null ? `${lira(step.from)} ${t('result.above_tier')}` : `${t('result.next_tier')} ${lira(step.tierAmount)}`,
        `× %${rate(step.rate, language)} = ${lira(step.fee)}`]),
      [t('result.bracket_total'), money(result.bracketTotal)], [t('result.minimum_fee'), money(result.minimumFee)],
    ], result.minimumFeeNote);

  /** The lines of a receipt */
  const receiptLines = (r: Receipt) => `<dl>
      ${row(t('smm_result.gross_fee'), lira(r.gross))}${row(t('smm_result.withholding'), lira(r.withholding))}
      ${row(t('smm_result.net_fee'), lira(receiptNet(r.gross, r.withholding)))}${row(t('smm_result.vat'), lira(r.vat))}
    </dl><dl class="ph-total">${row(t('smm_result.total_collected'), lira(r.total))}</dl>`;

  /** The number of parties and what the additional ones add to the fee */
  const partyRows = (result: { partyRows: [string, string][] }) =>
    result.partyRows.map(([label, value]): Row => [say(label), say(value)]);

  /** What reaches the account when the Ministry pays: it withholds the stamp duty (MinistryPayment) */
  const ministryPayment = ({ paid, stampDutyRate, stampDuty, transferred }: Record<string, number>) =>
    infoCard(t('ministry_payment.title'), [[t('smm_result.total_collected'), lira(paid)],
      [t(`ministry_payment.stamp_duty_format|${rate(stampDutyRate * 10, language)}`), lira(stampDuty)],
      [t('ministry_payment.transferred'), lira(transferred), true]]);

  const detailCards: Record<FormName, (state: State) => string> = {
    mediation: ({ result, ...state }) => feeCard(t('result.mediation_fee'), result.fee)
      + infoCard(t('result.calculation_info'), [
        [t('result.dispute_subject'), state.monetary ? null : t('result.dispute_subject_non_monetary')],
        [t('result.agreement_status'), t(`agreement_status.short.${state.agreement ? 'agreed' : 'not_agreed'}`)],
        [t('result.dispute_type'), state.asksType ? say(state.types[state.type]) : null], [t('result.tariff_year'), String(state.year)],
        ...(state.agreement ? [] : partyRows(result)), [t('input.agreement_amount'), money(result.amount)],
      ], result.noAgreementNote)
      + (state.agreement ? method(result) : '')
      + (result.receipt ? `<div class="ph-receipt"><h3>${t('result.calculation_result')}</h3>
        <p>${t('smm_calculation_type.vat_included_withholding_included')}</p>${receiptLines(result.receipt)}</div>` : '')
      + (result.ministryPayment ? ministryPayment(result.ministryPayment) : ''),

    tenancy: ({ result, ...state }) => {
      const year: Row = [t('result.tariff_year'), String(state.year)];
      if (state.attorneyFee) {
        const title = t('rent_special.calculated_attorney_fee');
        return (['eviction', 'determination'] as const).map((claim) => result[`${claim}Fee`] === null ? ''
          : feeCard(`${t(`rent_special.${claim}`)} ${title}`, result[`${claim}Fee`])).join('')
          + (result.evictionFee === null && result.determinationFee === null ? feeCard(title, result.fee) : '')
          + infoCard(t('result.calculation_info'), [[t('rent_special.eviction'), money(result.evictionAmount)],
            [t('rent_special.determination'), money(result.determinationAmount)], [t('rent_special.input_amount'), money(result.totalAmount)], year],
            result.isMinimumApplied ? '{rent_special.attorney_minimum_applied}' : null, result.courtFeeNote)
          + (result.warnings.length ? warning(t('rent_special.court_minimum_warnings_title'), result.warnings) : '') + legal(result.legal);
      }
      if (result.separateFee !== null) {
        const fee = t('result.mediation_fee');
        return whyTwoResults(t('rent_special.readings.note'))
          + resultCard(t('rent_special.readings.total'), t('rent_special.readings.total_text'),
            [[t('rent_special.eviction_base'), money(result.evictionBase)], [t('rent_special.determination_base'), money(result.determinationAmount)],
              [t('rent_special.total_base'), money(result.totalBase)], [fee, money(result.fee), true]],
            { notes: result.minimumFeeNote ? [result.minimumFeeNote] : [], source: t('rent_special.readings.total_source'),
              link: `<a class="ph-document" href="${article}" target="_blank" rel="noopener">${svg('book', 18)}${t('rent_special.readings.read_article')}</a>` })
          + resultCard(t('rent_special.readings.separate'), t('rent_special.readings.separate_text'),
            [[t('rent_special.eviction_mediation_fee'), money(result.separateEviction)],
              [t('rent_special.determination_mediation_fee'), money(result.separateDetermination)], [fee, money(result.separateFee), true]],
            { notes: result.separateNotes, source: say(result.separateSource) })
          + infoCard(t('result.calculation_info'), [[t('rent_special.eviction_amount_label'), money(result.evictionAmount)],
            [t('rent_special.determination_amount_label'), money(result.determinationAmount)], year]) + legal(result.legal);
      }
      return feeCard(t('result.mediation_fee'), result.fee)
        + infoCard(t('result.calculation_info'), [[t('rent_special.eviction_original_amount'), money(result.evictionAmount)],
          [t('rent_special.eviction_calculation_base'), money(result.evictionBase)],
          [t('rent_special.determination'), money(result.determinationAmount)],
          [t('rent_special.total_base'), result.hasBothTypes ? money(result.totalBase) : null], year], result.minimumFeeNote)
        + legal(result.legal);
    },

    consumer: ({ result, ...state }) => {
      /** Payer: 0 the consumer, 1 equal shares, 2 the seller. The seller is left out when the consumer pays the whole fee. */
      const { payer } = state, own = ['', 'equal_text', 'seller_text'][payer];
      const shares = (title: string, mediator: string, share: any, text: string, source: string) =>
        resultCard(t(`consumer_dispute.result.${title}`), t(`consumer_dispute.result.${own || text}`), [
          [t('consumer_dispute.result.row.ministry'), lira(share.ministry)], [t('consumer_dispute.payer.consumer'), lira(share.consumer)],
          ...(payer === 0 ? [] : [[t('consumer_dispute.payer.seller'), lira(share.seller)] as Row]),
          [t(`consumer_dispute.result.row.${mediator}`), lira(share.mediator), true]],
          { source: payer === 2 ? '' : t(`consumer_dispute.result.${source}`) });
      const full = shares('first', 'mediator_full', result.full, 'full_text', 'full_source');
      const partial = shares('second', 'mediator_partial', result.partial, 'partial_text', 'partial_source');
      return feeCard(t('result.mediation_fee'), result.fee)
        + [whyTwoResults(t('consumer_dispute.result.views_note')) + full + partial, partial, full][payer]
        + infoCard(t('result.calculation_info'), [[t('result.tariff_year'), String(state.year)], [t('input.agreement_amount'), lira(result.amount)],
          [t('consumer_dispute.payer_label'), say(result.payer)],
          [say(state.partiesLabel), result.parties === null ? null : String(result.parties)],
          [t('consumer_dispute.result.row.government_payment'), payer === 2 ? null : lira(result.governmentPayment)]],
          result.additionalPartiesNote, result.showsMinistryMethod && '{consumer_dispute.result.ministry_method_note}')
        + method(result);
    },

    reinstatement: ({ result, ...state }) => feeCard(t('reinstatement.total_fee'), result.fee, say(result.status))
      + (state.agreement ? infoCard(t('reinstatement.calculation_breakdown'), [
        [t('reinstatement.non_reinstatement_compensation'), money(result.compensation)], [t('reinstatement.idle_period_wage'), money(result.idleWage)],
        [t('reinstatement.other_rights'), money(result.otherRights)], [t('reinstatement.total_amount'), money(result.totalAmount), true],
        [t('result.tariff_year'), String(state.year)]], result.minimumFeeNote)
        : infoCard(t('result.calculation_info'), [[`${t('result.mediation_fee')} (x2)`, money(result.fixedFee)],
          ...partyRows(result), [t('result.tariff_year'), String(state.year)]], result.noAgreementNote)
          + warning(t('general.warning'), ['{reinstatement.no_agreement_warning}'])) + legal(result.legal),

    serial: ({ result, ...state }) => feeCard(t('result.mediation_fee'), result.fee, result.showsType ? say(result.type) : '')
      + infoCard(t('result.calculation_info'), [[t('serial_disputes.dispute_type_label'), result.showsType ? say(result.type) : null],
        [t('serial_disputes.file_count_label'), String(result.files)], [t('serial_disputes.fee_per_file'), lira(result.feePerFile)],
        [t('serial_disputes.tariff_year_label'), String(state.year)]]) + legal(result.legal),

    smm: ({ result }) => `<h3 class="ph-sheet-title">${t('smm_result.title')}</h3>` + result.receipts.map((r: Receipt) => `
      <div class="ph-receipt"><small>${t('about.smm_receipt')}</small><h3>${say(r.person)}</h3>
        <dl>${row(t('smm_result.calculated_fee'), lira(result.amount))}<p>${say(result.included)}</p></dl>
        ${receiptLines(r)}<p class="ph-receipt-note">${t('smm_result.receipt_note')}</p></div>`).join(''),

    attorney: ({ result, ...state }) => {
      const base = state.monetary ? (state.agreement ? 'agreement_amount' : 'claim_amount') : 'flat_fee';
      return feeCard(t('attorney_fee.calculated_fee'), result.fee)
        + infoCard(t('result.calculation_info'), [
          [t('calculation.type_header'), `${t(`attorney_fee.${state.monetary ? 'monetary' : 'non_monetary'}_type`)}<br>${
            t(`attorney_fee.${state.agreement ? 'agreed' : 'not_agreed'}`)}`],
          [t(`attorney_fee.${base}`), money(result.baseAmount)], [t('attorney_fee.court_type'), result.court && say(result.court)],
          [t('attorney_fee.third_part_fee'), money(result.thirdPartFee)], [t('attorney_fee.bonus_amount'), money(result.bonus)],
          [t('result.tariff_year'), String(state.year)]], result.isMinimumApplied ? '{attorney_fee.minimum_fee_applied}' : null)
        + (result.warnings.length ? warning(t('general.warning'), result.warnings) : '') + legal(result.legal);
    },
  };
  const details = ({ name, state }: Form) => sheet(say(state.title), detailCards[name](state));

  // MARK: Time

  const months = (month: number, start: number, today: number) => {
    const first = toDate(month * 100 + 1);
    const offset = (first.getDay() + (language === 'tr' ? 6 : 0)) % 7;
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const locale = language === 'tr' ? 'tr-TR' : 'en-US';
    const names = Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, (language === 'tr' ? 1 : 7) + i)));
    return `<div class="ph-calendar">
      <div class="ph-month"><b>${new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(first)}</b>
        <button data-do="month" data-value="-1" aria-label="${p.previousMonth}">${svg('left')}</button>
        <button data-do="month" data-value="1" aria-label="${p.nextMonth}">${svg('right')}</button></div>
      <div class="ph-days">${names.map((name) => `<span>${name}</span>`).join('')}
        ${'<i></i>'.repeat(offset)}
        ${Array.from({ length: count }, (_, i) => {
          const day = month * 100 + i + 1;
          return `<button data-do="day" data-value="${day}" ${day === start ? 'aria-current="date"' : ''}
            class="${day === today ? 'ph-today' : ''}" aria-label="${longDate(day, language)}">${i + 1}</button>`;
        }).join('')}</div></div>`;
  };

  const status = (limit: TimeLimit) =>
    `<span class="ph-status ${limit.status.isEnded ? 'ph-ended' : limit.status.isNormal ? '' : 'ph-extended'}">${say(limit.status.text)}</span>`;

  /** "İşçi-İşveren • Tüketici • …": a line breaks only after a bullet, never inside a name */
  const typeNames = (limit: TimeLimit) => limit.types.map((type, i, all) =>
    `<span>${say(type.name)}${i < all.length - 1 ? '&nbsp;<i aria-hidden="true">•</i>' : ''}</span>`).join(' ');

  const limitCard = (limit: TimeLimit, i: number) => {
    const end = (label: string, day: number) =>
      `<span><small>${t(label)}</small><b>${longDate(day, language)}</b><small>${weekday(day, language)}</small></span>`;
    return `<button class="ph-card ph-limit" data-do="limit" data-value="${i}">
      <span class="ph-types">${typeNames(limit)}</span>
      <span class="ph-ends">${end('time_calculation.deadline', limit.deadline)}
        ${end('time_calculation.extended_deadline', limit.extendedDeadline)}</span>
      <span class="ph-line" aria-hidden="true">
        <i style="flex:${limit.weeks};--part:${limit.progress}"></i>
        <i style="flex:${limit.extendedWeeks - limit.weeks};--part:${limit.extensionProgress}"></i></span>
      <span class="ph-limit-title"><b>${say(limit.title)}</b>${status(limit)}${svg('right', 16)}</span>
    </button>`;
  };

  const time = (form: TimeForm) => `
    ${bar(t('screen.title.time_calculation'), form.start === form.today ? ''
      : `<button class="ph-round ph-year" data-do="today">${t('time_calculation.today')}</button>`, true)}
    <div class="ph-scroll">
      <div class="ph-card ph-form"><div class="ph-question"><span>${t('input.assignment_date')}</span>
        <div class="ph-field ph-count">
          <button data-do="step" data-value="-1" aria-label="${p.previousDay}">${svg('left')}</button>
          <button class="ph-date" data-do="calendar" aria-expanded="${form.month !== null}"
            aria-label="${p.calendar}: ${longDate(form.start, language)}">
            <b>${longDate(form.start, language)}</b><small>${weekday(form.start, language)}</small></button>
          <button data-do="step" data-value="1" aria-label="${p.nextDay}">${svg('right')}</button>
        </div>
        ${form.month === null ? '' : months(form.month, form.start, form.today)}
      </div></div>
      ${form.limits.map(limitCard).join('')}
    </div>`;

  const timeDetails = (form: TimeForm, index: number) => {
    const limit = form.limits[index];
    const week = (n: number) => t(`time_calculation.nth_week|${n}`);
    const end = limit.weeks * 7, extendedEnd = limit.extendedWeeks * 7, passed = limit.daysPassed;
    const stop = (label: string, day: number, at: number, tone: string) => `
      <li class="${tone} ${passed >= at ? 'ph-reached' : ''}">${passed >= at ? svg('check', 12) : ''}
        <small>${label}</small><b>${longDate(day, language)}</b><small>${weekday(day, language)}</small></li>`;
    const now = (from: number, to: number, tone: string) => passed > from && passed < to
      ? `<li class="${tone} ph-now"><b>${t(`time_calculation.today_nth_day|${passed}`)}</b></li>` : '';
    return sheet(say(limit.title), `
      <h3 class="ph-sheet-title">${say(limit.title)} ${status(limit)}</h3>
      <div class="ph-card ph-details"><ol class="ph-stops">
        ${stop(t('input.assignment_date'), form.start, 0, '')}${now(0, end, '')}
        ${stop(`${t('time_calculation.deadline')} (${week(limit.weeks)})`, limit.deadline, end, '')}${now(end, extendedEnd, 'ph-extra')}
        ${stop(`${t('time_calculation.extended_deadline')} (${week(limit.extendedWeeks)})`, limit.extendedDeadline, extendedEnd, 'ph-extra')}
      </ol></div>
      <div class="ph-card ph-details"><h3>${t('time_calculation.dispute_types')}</h3>
        <ul class="ph-bullets">${limit.types.map((type) => `<li>${say(type.fullName)}</li>`).join('')}</ul></div>`);
  };

  // MARK: Everything else

  const tab = (name: 'home' | 'time', isOn: boolean, day: string) => {
    const [off, dark, on] = name === 'home' ? [images.tabHome, images.tabHomeDark, images.tabHomeOn]
      : [images.tabTime, images.tabTimeDark, images.tabTimeOn];
    return `<button data-do="tab" data-value="${name}" ${isOn ? 'aria-current="page"' : ''}>
      <span class="ph-tab-image">${isOn ? image(on, 30) : image(off, 30, 'ph-light') + image(dark, 30, 'ph-dark')}
      ${name === 'time' ? `<em>${day}</em>` : ''}</span>${t(`tab.${name}`)}</button>`;
  };
  const tabs = (current: 'home' | 'time', today: number | null) =>
    tab('home', current === 'home', '') + tab('time', current === 'time', today ? String(today % 100) : '');

  return { home, form, outcome, details, time, timeDetails, tabs, mark, countNote, failed: p.failed };
}
