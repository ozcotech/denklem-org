// What happens on a tap. The rules are the app's own (its view models in the engine): the first fee comes from Calculate,
// after that a tapped answer updates it; typing hides it. This file passes the answers on and draws the new state.
import { screens, startEngine, type Engine, type FormName, type State } from './engine';
import { readAmount, toDate, toDay, typedAmount, type Language } from './format';
import { views, type Form, type TimeForm } from './views';

type Screen = 'home' | 'form' | 'time';

function start(phone: HTMLElement) {
  const language = phone.dataset.language as Language;
  const view = views(language);
  const find = <T extends HTMLElement>(selector: string) => phone.querySelector<T>(selector);
  const screenBox = find('.ph-screen-content')!, sheetBox = find('.ph-sheets')!, tabBox = find('.ph-tabs')!;

  let screen: Screen = 'home';
  let engine: Engine | null = null;
  let loading: Promise<Engine | null> | null = null;
  let today = toDay(new Date());

  /** The open form; it stays while the visitor looks at the other tab */
  let form: Form | null = null;
  const time: TimeForm = { start: today, today, limits: [], month: null };

  // MARK: Engine

  const load = () => loading ??= startEngine(phone.dataset.engine!, today).then((started) => {
    engine = started;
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
    screenBox.innerHTML = screen === 'time' ? view.time(time) : form ? view.form(form) : view.home();
    find('.ph-scroll')?.scrollTo(0, top);
    phone.dataset.screen = screen;
  };
  /** Without the field the visitor is typing in */
  const drawOutcome = () => {
    find('.ph-outcome')!.innerHTML = view.outcome(form!);
    phone.querySelectorAll<HTMLElement>('[data-mark]').forEach((place) => {
      place.innerHTML = form!.state.missing.includes(place.dataset.mark!) ? view.mark : '';
    });
  };

  async function ready() {
    if (engine) return true;
    phone.classList.add('ph-loading');
    const started = await load();
    phone.classList.remove('ph-loading');
    if (!started) screenBox.innerHTML = `<p class="ph-error ph-failed" role="alert">${view.failed}</p>`;
    return !!started;
  }

  async function show(next: Screen) {
    if (next !== 'home' && !await ready()) return;
    screen = next;
    if (form) form.openMenu = null;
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

  // MARK: Forms

  async function open(name: FormName) {
    if (!await ready()) return;
    engine!.setToday(today);
    form = { name, state: engine!.open(name), typed: {}, openMenu: null };
    show('form');
  }

  function update(state: State) {
    form!.state = state;
    // The app clears an amount when it no longer belongs to the answers
    for (const field of state.empty) form!.typed[field] = '';
  }

  /** A tapped answer */
  function answer(field: string, value: number) {
    update(engine!.set(field, value));
    form!.openMenu = null;
    draw();
  }
  /** A typed one: the field itself is not drawn again */
  function typed(field: string, value: number) {
    if (form!.state.result) engine!.editingBegan();
    update(engine!.set(field, value));
    drawOutcome();
  }

  function calculate() {
    update(engine!.calculate());
    draw();
    find('.ph-fee')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function closeMenu() {
    const field = form?.openMenu;
    if (!field) return;
    form!.openMenu = null;
    draw();
    find(`[data-do="menu"][data-value="${field}"]`)?.focus({ preventScroll: true });
  }

  /** The buttons and the note of a number, without the field */
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  function drawCount(input: HTMLInputElement) {
    const { kind, minimum } = input.dataset, value = Number(input.value), box = input.closest('.ph-question')!;
    box.querySelector<HTMLButtonElement>('[data-value="-1"]')!.disabled = value <= Number(minimum);
    box.querySelector<HTMLButtonElement>('[data-value="1"]')!.disabled = value >= 1000;
    const place = box.querySelector<HTMLElement>('.ph-wrong')!, text = view.countNote(kind!, input.value, Number(minimum));
    clearTimeout(noteTimer);
    if (!text) place.hidden = true;
    // "1" can be the beginning of "12"
    else noteTimer = setTimeout(() => { place.textContent = text; place.hidden = false; }, 700);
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
    open: (value) => open(value as FormName),
    back: () => { form = null; show('home'); },
    // Like in the app: the calculation tab keeps its screen, a second tap leads to the beginning
    tab: (value) => {
      closeSheet();
      if (value === 'home' && screen !== 'time') form = null;
      show(value === 'time' ? 'time' : form ? 'form' : 'home');
    },
    close: closeSheet,

    set: (value, target) => { if (target.getAttribute('aria-checked') !== 'true') answer(target.dataset.field!, Number(value)); },
    toggle: (_, target) => answer(target.dataset.field!, 1),
    menu: (value) => {
      if (form!.openMenu === value) return closeMenu();
      form!.openMenu = value;
      draw();
      (find('.ph-menu [aria-checked="true"]') ?? find('.ph-menu button'))?.focus({ preventScroll: true });
    },
    choose: (value, target) => {
      const field = target.dataset.field!;
      answer(field, Number(value));
      find(`[data-do="menu"][data-value="${field}"]`)?.focus({ preventScroll: true });
    },
    count: (value, target) => {
      const field = target.dataset.field!, minimum = Number(find(`[data-count="${field}"]`)!.dataset.minimum);
      const { [field]: number } = form!.state;
      // Plus in an empty field: the number it starts with
      answer(field, number ? Math.min(1000, Math.max(minimum, Number(number) + Number(value))) : Math.max(minimum, field === 'parties' ? 2 : 1));
    },
    clear: (_, target) => {
      const field = target.dataset.field!;
      answer(field, NaN);
      find(`[data-amount="${field}"]`)!.focus();
    },
    calculate,
    details: () => openSheet(view.details(form!), '.ph-fee'),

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
      closeMenu();
      return;
    }
    const { do: action, value = '', field } = target.dataset;
    const focus = `[data-do="${action}"]${field ? `[data-field="${field}"]` : ''}${value ? `[data-value="${value}"]` : ''}`;
    actions[action!]?.(value, target);
    // The button was drawn again: the keyboard stays where it was
    if (!phone.contains(document.activeElement) && !sheetBox.firstElementChild) find(focus)?.focus({ preventScroll: true });
  });

  phone.addEventListener('input', (event) => {
    const field = event.target as HTMLInputElement;
    const { amount, count } = field.dataset;
    if (amount) {
      const fromEnd = field.value.length - (field.selectionEnd ?? field.value.length);
      const text = typedAmount(field.value, form!.typed[amount] ?? '', language);
      field.value = form!.typed[amount] = text;
      const caret = Math.max(0, text.length - fromEnd);
      field.setSelectionRange(caret, caret);
      find(`[data-do="clear"][data-field="${amount}"]`)!.hidden = !text;
      typed(amount, readAmount(text, language));
    } else if (count) {
      field.value = field.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 4);
      typed(count, field.value ? Number(field.value) : NaN);
      drawCount(field);
    }
  });
  phone.addEventListener('focusin', (event) => {
    const field = event.target as HTMLInputElement;
    if (field.dataset.count) field.select();
    if (field.matches('[data-count], [data-amount]') && form?.state.result) { update(engine!.editingBegan()); drawOutcome(); }
  });
  phone.addEventListener('focusout', (event) => {
    const field = event.target as HTMLInputElement;
    // Two parties, as at the beginning; the number of files stays open
    if (field.dataset.kind !== 'party' || field.value || !field.isConnected) return;
    field.value = '2';
    typed(field.dataset.count!, Number(field.value));
    drawCount(field);
  });
  phone.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape') {
      if (sheetBox.firstElementChild) closeSheet();
      else closeMenu();
    } else if (event.key === 'Enter' && target.matches('[data-amount], [data-count]')) {
      // The next empty amount, then the fee
      const amounts = [...phone.querySelectorAll<HTMLInputElement>('[data-amount]')];
      const next = amounts.slice(amounts.indexOf(target as HTMLInputElement) + 1).find((amount) => !amount.value);
      if (next) next.focus(); else calculate();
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

  // A link from the guide: denklem.org/#tenancy opens the Tenancy form, #time the end dates
  function openAddress() {
    const name = location.hash.slice(1);
    if (name !== 'time' && !(name in screens)) return;
    if (name === 'time') show('time'); else open(name as FormName);
    phone.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  addEventListener('hashchange', openAddress);
  openAddress();

  // The page first, then the calculation
  const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 600));
  idle(() => load());
}

document.querySelectorAll<HTMLElement>('.phone').forEach(start);
