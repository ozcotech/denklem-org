// What happens on a tap. The same rules as in the app (MediationFeeViewModel, TimeCalculationViewModel): the first fee
// comes from Calculate, after that a tapped answer updates it; typing hides it.
import { startEngine, type Engine } from './engine';
import { readAmount, toDate, toDay, typedAmount, type Language } from './format';
import { views, type FeeForm, type TimeForm } from './views';

type Screen = 'home' | 'fee' | 'time';

function start(phone: HTMLElement) {
  const language = phone.dataset.language as Language;
  const view = views(language);
  const find = <T extends HTMLElement>(selector: string) => phone.querySelector<T>(selector);
  const screenBox = find('.ph-screen-content')!, sheetBox = find('.ph-sheets')!, tabBox = find('.ph-tabs')!;

  let screen: Screen = 'home';
  let engine: Engine | null = null;
  let loading: Promise<Engine | null> | null = null;
  let today = toDay(new Date());

  const fee: FeeForm = {
    year: 0, years: [], isMonetary: true, hasAgreement: true, disputeType: null, amount: '', amountValue: 0,
    partyCount: '2', disputeTypes: [], attempts: 0, result: null, error: null, openMenu: null,
  };
  const time: TimeForm = { start: today, today, limits: [], month: null };

  // MARK: Engine

  const load = () => loading ??= startEngine(phone.dataset.engine!, today).then((started) => {
    engine = started;
    fee.years = started.years;
    fee.year = started.currentYear;
    fee.disputeTypes = started.disputeTypes;
    updateLimits();
    return started;
  }).catch((error) => {
    console.error(error);
    loading = null;
    return null;
  });

  // MARK: Drawing

  const drawTabs = () => { tabBox.innerHTML = view.tabs(screen === 'time' ? 'time' : 'home', today); };
  const draw = () => {
    const top = find('.ph-scroll')?.scrollTop ?? 0;
    screenBox.innerHTML = view[screen](screen === 'time' ? time : fee as any);
    find('.ph-scroll')?.scrollTo(0, top);
    phone.dataset.screen = screen;
  };
  /** Without the field the visitor is typing in */
  const drawOutcome = () => {
    find('.ph-outcome')!.innerHTML = view.outcome(fee);
    find('.ph-type-mark')!.innerHTML = view.isTypeMissing(fee) ? view.mark : '';
  };

  async function show(next: Screen) {
    if (next !== 'home' && !engine) {
      phone.classList.add('ph-loading');
      const started = await load();
      phone.classList.remove('ph-loading');
      if (!started) { screenBox.innerHTML = `<p class="ph-error ph-failed" role="alert">${view.failed}</p>`; return; }
    }
    screen = next;
    fee.openMenu = null;
    time.month = null;
    drawTabs();
    draw();
    screenBox.classList.remove('ph-arrive');
    void screenBox.offsetWidth;
    screenBox.classList.add('ph-arrive');
  }

  let opener: string | null = null;
  function openSheet(html: string, openedBy: string) {
    opener = openedBy;
    sheetBox.innerHTML = html;
    screenBox.inert = tabBox.inert = true;
    find('.ph-sheet')!.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!sheetBox.firstElementChild || sheetBox.classList.contains('ph-closing')) return;
    sheetBox.classList.add('ph-closing');
    screenBox.inert = tabBox.inert = false;
    setTimeout(() => { sheetBox.innerHTML = ''; sheetBox.classList.remove('ph-closing'); }, 260);
    if (opener) find(opener)?.focus({ preventScroll: true });
  }

  // MARK: Mediation Fee

  function calculate() {
    fee.error = fee.result = null;
    const needsAmount = fee.isMonetary && fee.hasAgreement;
    fee.amountValue = needsAmount ? readAmount(fee.amount, language) : 0;
    const answer = engine!.mediationFee({
      year: fee.year, disputeType: fee.disputeType!, isMonetary: fee.isMonetary, hasAgreement: fee.hasAgreement,
      partyCount: Number(fee.partyCount), amount: fee.amountValue,
    });
    if ('error' in answer) fee.error = answer.error; else fee.result = answer;
  }
  const hideResult = () => { fee.result = fee.error = null; };

  /** A tapped answer updates a fee that is on the screen; without one nothing is calculated */
  function answered(change: () => void) {
    const hadResult = fee.result !== null;
    change();
    hideResult();
    fee.openMenu = null;
    if (hadResult && view.isComplete(fee)) {
      calculate();
      if (!fee.result) hideResult();
    }
    draw();
  }

  function setMonetary(isMonetary: boolean) {
    if (isMonetary === fee.isMonetary) return;
    Object.assign(fee, { isMonetary, hasAgreement: true, disputeType: null, amount: '', partyCount: '2', attempts: 0, openMenu: null });
    hideResult();
    draw();
  }

  // MARK: Time

  const updateLimits = () => { time.limits = engine!.timeLimits(time.start); };
  const moved = (day: number, count: number) => {
    const date = toDate(day);
    date.setDate(date.getDate() + count);
    return toDay(date);
  };
  function setStart(day: number) {
    engine!.setToday(today);
    const before = time.limits, oldStart = time.start;
    time.start = day;
    updateLimits();
    // More than ten years back or one year ahead: the app does not calculate it
    if (!time.limits.length) { time.limits = before; time.start = oldStart; }
    draw();
  }

  // MARK: Taps

  const actions: Record<string, (value: string, target: HTMLElement) => void> = {
    fee: () => show('fee'),
    back: () => { hideResult(); show('home'); },
    tab: (value) => { closeSheet(); show(value as Screen); },
    app: (_, target) => openSheet(view.inApp(target.dataset.name!), `[data-name="${target.dataset.name}"]`),
    close: closeSheet,

    monetary: (value) => setMonetary(value === '1'),
    agreement: (value) => { if ((value === '1') !== fee.hasAgreement) answered(() => { fee.hasAgreement = value === '1'; }); },
    menu: (value) => {
      fee.openMenu = fee.openMenu === value ? null : value as FeeForm['openMenu'];
      draw();
      const chosen = find('.ph-menu [aria-checked="true"]') ?? find('.ph-menu button');
      chosen?.focus({ preventScroll: true });
    },
    'choose-type': (value) => { answered(() => { fee.disputeType = Number(value); }); find('.ph-choice')?.focus({ preventScroll: true }); },
    'choose-year': (value) => { answered(() => { fee.year = fee.years[Number(value)]; }); find('.ph-year')?.focus({ preventScroll: true }); },
    parties: (value) => answered(() => {
      fee.partyCount = String(Math.min(1000, Math.max(2, (Number(fee.partyCount) || 0) + Number(value))));
    }),
    clear: () => { fee.amount = ''; hideResult(); draw(); find('#ph-amount')!.focus(); },
    calculate: () => {
      if (!view.isComplete(fee)) { fee.attempts++; draw(); return; }
      calculate();
      draw();
      find('.ph-fee')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    details: () => openSheet(view.feeDetails(fee), '.ph-fee'),

    step: (value) => setStart(moved(time.start, Number(value))),
    today: () => { time.month = null; setStart(today); },
    calendar: () => { time.month = time.month === null ? Math.floor(time.start / 100) : null; draw(); },
    month: (value) => {
      const date = toDate(time.month! * 100 + 1);
      date.setMonth(date.getMonth() + Number(value));
      time.month = Math.floor(toDay(date) / 100);
      draw();
    },
    day: (value) => { time.month = null; setStart(Number(value)); },
    limit: (value) => openSheet(view.timeDetails(time, Number(value)), `[data-do="limit"][data-value="${value}"]`),
  };

  phone.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-do]');
    if (!target) {
      if (fee.openMenu) { fee.openMenu = null; draw(); }
      return;
    }
    const { do: action, value = '' } = target.dataset;
    const focus = `[data-do="${action}"]${value ? `[data-value="${value}"]` : ''}`;
    actions[action!]?.(value, target);
    // The button was drawn again: the keyboard stays where it was
    if (!phone.contains(document.activeElement) && !sheetBox.firstElementChild) find(focus)?.focus({ preventScroll: true });
  });

  phone.addEventListener('input', (event) => {
    const field = event.target as HTMLInputElement;
    if (field.id === 'ph-amount') {
      const fromEnd = field.value.length - (field.selectionEnd ?? field.value.length);
      const typed = typedAmount(field.value, fee.amount, language);
      field.value = fee.amount = typed;
      const caret = Math.max(0, typed.length - fromEnd);
      field.setSelectionRange(caret, caret);
      find('.ph-clear')!.hidden = !typed;
    } else if (field.id === 'ph-parties') {
      field.value = fee.partyCount = field.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 4);
    }
    hideResult();
    drawOutcome();
  });
  phone.addEventListener('focusin', (event) => {
    const field = event.target as HTMLInputElement;
    if (field.id === 'ph-parties') field.select();
    if (field.matches('#ph-parties, #ph-amount') && fee.result) { hideResult(); drawOutcome(); }
  });
  phone.addEventListener('focusout', (event) => {
    const field = event.target as HTMLInputElement;
    if (field.id !== 'ph-parties') return;
    if (!fee.partyCount) fee.partyCount = '2';
    // Shows or hides the note about the limits; after the tap that ended the typing
    setTimeout(() => { if (screen === 'fee' && document.activeElement?.id !== 'ph-parties') draw(); }, 200);
  });
  phone.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape') {
      if (sheetBox.firstElementChild) closeSheet();
      else if (fee.openMenu) { const menu = fee.openMenu; fee.openMenu = null; draw(); find(menu === 'year' ? '.ph-year' : '.ph-choice')?.focus(); }
    } else if (event.key === 'Enter' && target.matches('#ph-amount, #ph-parties')) {
      actions.calculate('', target);
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && target.closest('.ph-menu')) {
      event.preventDefault();
      const items = [...phone.querySelectorAll<HTMLElement>('.ph-menu button')];
      items[(items.indexOf(target) + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    }
  });

  // MARK: Clock

  function tick() {
    const now = new Date();
    find('.ph-clock')!.textContent = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const day = toDay(now);
    if (day === today) return;
    const wasToday = time.start === today;
    today = time.today = day;
    if (wasToday) time.start = day;
    if (engine) { engine.setToday(day); updateLimits(); }
    drawTabs();
    if (screen === 'time') draw();
  }
  tick();
  setInterval(tick, 10_000);
  drawTabs();

  // The page first, then the calculation
  const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 600));
  idle(() => load());
}

document.querySelectorAll<HTMLElement>('.phone').forEach(start);
