// The screens of the phone as HTML. Texts come from the app (texts.json), numbers from its calculation (engine.ts).
// Only the few sentences in `page` belong to the website.
import type { Fee, TimeLimit } from './engine';
import { currency, longDate, rate, receiptNet, toDate, toDay, weekday, type Language } from './format';
import { images } from './images';
import texts from './texts.json';

export const appStore = 'https://apps.apple.com/tr/app/denklem/id6746580824';

const page = {
  tr: {
    back: 'Geri', close: 'Kapat', year: 'Tarife yılı', clear: 'Tutarı sil', less: 'Azalt', more: 'Artır',
    previousDay: 'Önceki gün', nextDay: 'Sonraki gün', previousMonth: 'Önceki ay', nextMonth: 'Sonraki ay',
    calendar: 'Takvimi aç', required: 'zorunlu alan',
    inApp: 'Bu hesaplama uygulamada var.', inAppMore: 'Bu sayfada Arabuluculuk Ücreti ve Süre çalışıyor.',
    get: 'App Store’da aç', failed: 'Hesaplama yüklenemedi. Sayfayı yenileyin.',
  },
  en: {
    back: 'Back', close: 'Close', year: 'Tariff year', clear: 'Clear amount', less: 'Decrease', more: 'Increase',
    previousDay: 'Previous day', nextDay: 'Next day', previousMonth: 'Previous month', nextMonth: 'Next month',
    calendar: 'Open calendar', required: 'required',
    inApp: 'This calculation is in the app.', inAppMore: 'On this page, Mediation Fee and Time work.',
    get: 'Open in the App Store', failed: 'The calculation could not be loaded. Please reload the page.',
  },
};

export interface FeeForm {
  year: number; years: number[]; isMonetary: boolean; hasAgreement: boolean; disputeType: number | null;
  amount: string; /** The calculated amount */ amountValue: number; partyCount: string; disputeTypes: string[];
  /** Times Calculate was tapped with an answer missing */
  attempts: number; result: Fee | null; error: string | null; openMenu: 'type' | 'year' | null;
}
export interface TimeForm { start: number; today: number; limits: TimeLimit[]; month: number | null }

/** "key" or "key|value|value" → text of the app */
export function translate(key: string, language: Language): string {
  const [name, ...values] = key.split('|');
  const text = (texts[language] as Record<string, string>)[name] ?? name;
  let next = 0;
  return text.replace(/%(?:(\d)\$)?(?:lld|d|@)/g, (_, place) => values[place ? place - 1 : next++] ?? '');
}

const icon = {
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M6 9l6 6 6-6"/>',
  upDown: '<path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>', x: '<path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
};
const svg = (name: keyof typeof icon, size = 20) =>
  `<svg class="ph-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${icon[name]}</svg>`;
const image = (source: string, size: number, name = '') =>
  `<img src="${source}" width="${size}" height="${size}" alt="" class="${name}" decoding="async">`;

export function views(language: Language) {
  const t = (key: string) => translate(key, language);
  const p = page[language];
  const lira = (amount: number) => currency(amount, language);

  const bar = (title: string, right = '', isBack = true) => `
    <header class="ph-bar">
      ${isBack ? `<button class="ph-round" data-do="back" aria-label="${p.back}">${svg('left', 24)}</button>` : '<span></span>'}
      <h2>${title}</h2>
      ${right || '<span></span>'}
    </header>`;
  const row = (label: string, value: string) => `<div class="ph-row"><dt>${label}</dt><dd>${value}</dd></div>`;
  const mark = '<span class="ph-mark" aria-hidden="true">!</span>';
  const note = (text: string) => `<p class="ph-note"><span aria-hidden="true">i</span>${text}</p>`;

  // MARK: Home

  const card = (id: string, picture: string, title: string, subtitle = '') => `
    <button class="ph-card ph-tile" data-do="app" data-name="${title.replace('\n', ' ')}">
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
      <button class="ph-main ph-main-large" data-do="fee">
        <span>${t('dispute_category.mediation_fee')}<small>${t('dispute_category.mediation_fee.subtitle')}</small></span>
        ${image(images.go, 40)}
      </button>
    </div>`;

  // MARK: Mediation Fee

  const segments = (name: string, first: string, second: string, isFirst: boolean, label: string) => `
    <div class="ph-segments" role="radiogroup" aria-label="${label}">
      <button role="radio" aria-checked="${isFirst}" data-do="${name}" data-value="1">${first}</button>
      <button role="radio" aria-checked="${!isFirst}" data-do="${name}" data-value="0">${second}</button>
    </div>`;

  const menu = (name: string, items: string[], chosen: number | null) => `
    <ul class="ph-menu ph-menu-${name}" role="menu">
      ${items.map((item, i) => `<li role="none"><button role="menuitemradio" aria-checked="${i === chosen}"
        data-do="choose-${name}" data-value="${i}">${i === chosen ? svg('check', 18) : ''}<span>${item}</span></button></li>`).join('')}
    </ul>`;

  const needsAmount = (form: FeeForm) => form.isMonetary && form.hasAgreement;
  const parties = (form: FeeForm) => Number(form.partyCount) || 0;
  const isComplete = (form: FeeForm) => form.disputeType !== null
    && (needsAmount(form) ? form.amount !== '' : form.hasAgreement || (parties(form) >= 2 && parties(form) <= 1000));

  const lastQuestion = (form: FeeForm) => {
    if (needsAmount(form)) {
      const isMissing = !form.amount && form.attempts > 0;
      return `<div class="ph-question"><label for="ph-amount">${t('input.agreement_amount')}</label>
        <div class="ph-field"><span aria-hidden="true">₺</span>
          <input id="ph-amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${form.amount}">
          ${isMissing ? mark : ''}
          <button class="ph-clear" data-do="clear" aria-label="${p.clear}" ${form.amount ? '' : 'hidden'}>${svg('x', 22)}</button>
        </div></div>`;
    }
    if (form.hasAgreement) return '';
    const count = parties(form);
    const wrong = count > 1000 ? 'validation.party_count.too_many|1000' : count < 2 ? 'validation.party_count.too_few|2' : '';
    return `<div class="ph-question"><label for="ph-parties">${t('input.party_count')}</label>
      <div class="ph-field ph-count">
        <button data-do="parties" data-value="-1" aria-label="${p.less}" ${count > 2 ? '' : 'disabled'}>${svg('minus')}</button>
        <input id="ph-parties" inputmode="numeric" autocomplete="off" maxlength="4" value="${form.partyCount}">
        <button data-do="parties" data-value="1" aria-label="${p.more}" ${count < 1000 ? '' : 'disabled'}>${svg('plus')}</button>
      </div>
      <p class="ph-wrong" ${wrong ? '' : 'hidden'}>${wrong ? t(wrong) : ''}</p></div>`;
  };

  const isTypeMissing = (form: FeeForm) => form.disputeType === null && (form.attempts > 0
    || (needsAmount(form) ? form.amount !== '' : !form.hasAgreement && form.partyCount !== '2'));

  /** Button and fee: the part that changes while typing */
  const outcome = (form: FeeForm) => `
    ${form.error ? `<p class="ph-error" role="alert">${t(form.error)}</p>` : ''}
    <button class="ph-main" data-do="calculate" aria-disabled="${!isComplete(form)}">
      <span>${t('general.calculate')}</span><i>${svg('right', 20)}</i>
    </button>
    ${form.result ? `
      <button class="ph-card ph-fee" data-do="details">
        <span class="ph-label">${t('result.mediation_fee')}</span>
        <strong aria-live="polite">${lira(form.result.fee)}</strong>
        <span class="ph-more">${t('result.details')}${svg('right', 16)}</span>
      </button>` : ''}`;

  const fee = (form: FeeForm) => `
    ${bar(t('screen.title.mediation_fee'), `<button class="ph-round ph-year" data-do="menu" data-value="year"
      aria-label="${p.year}: ${form.year}" aria-expanded="${form.openMenu === 'year'}">${form.year}${svg('down', 16)}</button>`)}
    ${form.openMenu === 'year' ? menu('year', form.years.map(String), form.years.indexOf(form.year)) : ''}
    <div class="ph-scroll">
      <div class="ph-card ph-form">
        <div class="ph-question"><span>${t('screen.title.subject_selection')}</span>
          ${segments('monetary', t('calculation_type.monetary'), t('calculation_type.non_monetary'), form.isMonetary,
            t('screen.title.subject_selection'))}</div>
        <div class="ph-question"><span>${t('screen.title.agreement_status')}</span>
          ${segments('agreement', t('agreement_status.short.agreed'), t('agreement_status.short.not_agreed'), form.hasAgreement,
            t('screen.title.agreement_status'))}</div>
        <div class="ph-question ph-question-menu">
          <button class="ph-choice" data-do="menu" data-value="type" aria-expanded="${form.openMenu === 'type'}">
            <span>${t('screen.title.dispute_type')}</span>
            <span class="ph-type-mark">${isTypeMissing(form) ? mark : ''}</span>
            <b>${form.disputeType === null ? t('dispute_type.not_selected') : t(form.disputeTypes[form.disputeType])}</b>
            ${svg('upDown', 18)}
          </button>
          ${form.openMenu === 'type' ? menu('type', form.disputeTypes.map(t), form.disputeType) : ''}
        </div>
        ${lastQuestion(form)}
      </div>
      <div class="ph-outcome">${outcome(form)}</div>
    </div>`;

  // MARK: Details of the fee

  const sheet = (title: string, content: string) => `
    <div class="ph-shade" data-do="close"></div>
    <section class="ph-sheet" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1">
      <span class="ph-grip" aria-hidden="true"></span>
      <button class="ph-round ph-close" data-do="close" aria-label="${p.close}">${svg('check', 22)}</button>
      <div class="ph-sheet-scroll">${content}</div>
    </section>`;

  const feeDetails = (form: FeeForm) => {
    const result = form.result!;
    const method = form.hasAgreement ? `
      <div class="ph-card ph-details"><h3>${t('result.calculation_method')}</h3><dl>
        ${result.steps.map((step, i) => row(
          i === 0 ? `${t('result.first_tier')} ${lira(step.tierAmount)}`
            : step.limit === null ? `${lira(step.from)} ${t('result.above_tier')}`
            : `${t('result.next_tier')} ${lira(step.tierAmount)}`,
          `× %${rate(step.rate, language)} = ${lira(step.fee)}`)).join('')}
        ${result.bracketTotal === null ? '' : row(t('result.bracket_total'), lira(result.bracketTotal))}
        ${result.minimumFee === null ? '' : row(t('result.minimum_fee'), lira(result.minimumFee))}
      </dl>${result.minimumFeeNote ? note(t(result.minimumFeeNote)) : ''}</div>` : '';
    const r = result.receipt;
    const receipt = r ? `
      <div class="ph-receipt"><h3>${t('result.calculation_result')}</h3>
        <p>${t('smm_calculation_type.vat_included_withholding_included')}</p>
        <dl>
          ${row(t('smm_result.gross_fee'), lira(r.gross))}${row(t('smm_result.withholding'), lira(r.withholding))}
          ${row(t('smm_result.net_fee'), lira(receiptNet(r.gross, r.withholding)))}${row(t('smm_result.vat'), lira(r.vat))}
        </dl>
        <dl class="ph-total">${row(t('smm_result.total_collected'), lira(r.total))}</dl>
      </div>` : '';
    return sheet(t('result.mediation_fee'), `
      <div class="ph-card ph-hero-fee"><span>${t('result.mediation_fee')}</span><strong>${lira(result.fee)}</strong></div>
      <div class="ph-card ph-details"><h3>${t('result.calculation_info')}</h3><dl>
        ${form.isMonetary ? '' : row(t('result.dispute_subject'), t('result.dispute_subject_non_monetary'))}
        ${row(t('result.agreement_status'), t(`agreement_status.short.${form.hasAgreement ? 'agreed' : 'not_agreed'}`))}
        ${row(t('result.dispute_type'), t(form.disputeTypes[form.disputeType!]))}
        ${row(t('result.tariff_year'), String(form.year))}
        ${form.hasAgreement ? '' : row(t('result.party_count'), String(parties(form)))}
        ${needsAmount(form) ? row(t('input.agreement_amount'), lira(form.amountValue)) : ''}
      </dl>${result.noAgreementNote ? note(t(result.noAgreementNote)) : ''}</div>
      ${method}${receipt}`);
  };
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
    `<span class="ph-status ${limit.status.isEnded ? 'ph-ended' : limit.status.isNormal ? '' : 'ph-extended'}">${t(limit.status.text)}</span>`;

  const limitCard = (limit: TimeLimit, i: number) => {
    const end = (label: string, day: number) =>
      `<span><small>${t(label)}</small><b>${longDate(day, language)}</b><small>${weekday(day, language)}</small></span>`;
    return `<button class="ph-card ph-limit" data-do="limit" data-value="${i}">
      <span class="ph-limit-title"><b>${t(limit.title)}</b>${status(limit)}${svg('right', 16)}</span>
      <span class="ph-label">${limit.types.map((type) => t(type.name)).join(', ')}</span>
      <span class="ph-line" aria-hidden="true">
        <i style="flex:${limit.weeks};--part:${limit.progress}"></i>
        <i style="flex:${limit.extendedWeeks - limit.weeks};--part:${limit.extensionProgress}"></i></span>
      <span class="ph-ends">${end('time_calculation.deadline', limit.deadline)}
        ${end('time_calculation.extended_deadline', limit.extendedDeadline)}</span>
    </button>`;
  };

  const time = (form: TimeForm) => `
    ${bar(t('screen.title.time_calculation'), form.start === form.today ? ''
      : `<button class="ph-round ph-year" data-do="today">${t('time_calculation.today')}</button>`, false)}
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
    const laws = [...new Set(limit.types.map((type) => type.law).filter(Boolean))] as string[];
    return sheet(t(limit.title), `
      <h3 class="ph-sheet-title">${t(limit.title)} ${status(limit)}</h3>
      <div class="ph-card ph-details"><ol class="ph-stops">
        ${stop(t('input.assignment_date'), form.start, 0, '')}${now(0, end, '')}
        ${stop(`${t('time_calculation.deadline')} (${week(limit.weeks)})`, limit.deadline, end, '')}${now(end, extendedEnd, 'ph-extra')}
        ${stop(`${t('time_calculation.extended_deadline')} (${week(limit.extendedWeeks)})`, limit.extendedDeadline, extendedEnd, 'ph-extra')}
      </ol></div>
      <div class="ph-card ph-details"><h3>${t('time_calculation.dispute_types')}</h3>
        ${laws.map((law) => `<p class="ph-law">${limit.types.filter((type) => type.law === law)
          .map((type) => t(type.fullName)).join('<br>')}<small>${t(law)}</small></p>`).join('')}</div>`);
  };

  // MARK: Everything else

  const inApp = (name: string) => sheet(name, `
    <div class="ph-in-app"><h3>${name}</h3><p>${p.inApp}<br>${p.inAppMore}</p>
      <a class="ph-main" href="${appStore}" target="_blank" rel="noopener"><span>${p.get}</span><i>${svg('right', 20)}</i></a></div>`);

  const tab = (name: 'home' | 'time', isOn: boolean, day: string) => {
    const [off, dark, on] = name === 'home' ? [images.tabHome, images.tabHomeDark, images.tabHomeOn]
      : [images.tabTime, images.tabTimeDark, images.tabTimeOn];
    return `<button data-do="tab" data-value="${name}" ${isOn ? 'aria-current="page"' : ''}>
      <span class="ph-tab-image">${isOn ? image(on, 30) : image(off, 30, 'ph-light') + image(dark, 30, 'ph-dark')}
      ${name === 'time' ? `<em>${day}</em>` : ''}</span>${t(`tab.${name}`)}</button>`;
  };
  const tabs = (current: 'home' | 'time', today: number | null) =>
    tab('home', current === 'home', '') + tab('time', current === 'time', today ? String(today % 100) : '');

  return { home, fee, outcome, feeDetails, time, timeDetails, inApp, tabs, isComplete, isTypeMissing, mark, failed: p.failed, toDay };
}
