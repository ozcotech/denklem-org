// The calculation of the app (src/assets/engine/denklem.bin, made by scripts/build-engine.sh). This file only passes
// questions and answers. Nothing leaves the browser.

/** The forms and their fields. The places are the numbers in Web/Forms.swift. */
export const screens = {
  mediation: ['year', 'monetary', 'agreement', 'type', 'parties', 'amount'],
  tenancy: ['year', 'attorneyFee', 'eviction', 'determination', 'evictionAmount', 'determinationAmount'],
  consumer: ['year', 'payer', 'amount'],
  reinstatement: ['year', 'agreement', 'parties', 'compensation', 'idleWage', 'otherRights'],
  serial: ['year', 'commercial', 'files'],
  smm: ['year', 'vat', 'withholding', 'amount'],
  attorney: ['year', 'monetary', 'agreement', 'court', 'amount'],
} as const;
export type FormName = keyof typeof screens;

/** What the app knows about a form after every answer. Texts are keys of texts.json (see `translate`). */
export interface State {
  title: string; years: number[]; year: number | null;
  /** Which tariff applies, around the turn of the year */
  yearNote?: string | null;
  /** Calculate can be tapped */
  can: boolean; error: string | null;
  /** Fields with a mark: the answer is missing */
  missing: string[];
  /** Amounts without a text */
  empty: string[];
  /** The fees below the button: title and amount */
  fees: [string, number][];
  /** Below the fees: there are two views on the calculation */
  feesNote?: string | null;
  /** For the details screen; null without a fee */
  result: any;
  /** The answers of this form */
  [answer: string]: any;
}

export interface Step { tierAmount: number; rate: number; fee: number; limit: number | null; from: number }
export interface Receipt { person: string; gross: number; withholding: number; net: number; vat: number; total: number }

/** Days are numbers like 20261227 */
export interface TimeLimit {
  title: string; weeks: number; extendedWeeks: number; deadline: number; extendedDeadline: number;
  status: { text: string; days: number; isNormal: boolean; isEnded: boolean };
  progress: number; extensionProgress: number; daysPassed: number;
  types: { name: string; fullName: string; law: string | null }[];
}

export interface Engine {
  /** A new form with the answers the app starts with */
  open(form: FormName): State;
  /** A choice (its place in the list, 1 and 0 for yes and no), a number, or an amount (NaN: the field is empty) */
  set(field: string, value: number): State;
  /** A tap on Calculate: the fee, or marks at the missing answers */
  calculate(): State;
  /** A tap into a field hides the fee */
  editingBegan(): State;
  /** A new day: the days that are left change */
  setToday(today: number): void;
  timeLimits(start: number): TimeLimit[];
}

/** The few system functions Swift asks for: the clock, random numbers and an empty environment */
function system(memory: () => WebAssembly.Memory) {
  const view = () => new DataView(memory().buffer);
  const known: Record<string, Function> = {
    clock_time_get: (_id: number, _precision: bigint, result: number) => {
      view().setBigUint64(result, BigInt(Date.now()) * 1_000_000n, true);
      return 0;
    },
    clock_res_get: (_id: number, result: number) => { view().setBigUint64(result, 1_000_000n, true); return 0; },
    random_get: (start: number, length: number) => {
      crypto.getRandomValues(new Uint8Array(memory().buffer, start, length));
      return 0;
    },
    environ_sizes_get: (count: number, size: number) => {
      view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0;
    },
    environ_get: () => 0,
    args_sizes_get: (count: number, size: number) => {
      view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0;
    },
    args_get: () => 0,
    fd_write: (_file: number, parts: number, count: number, written: number) => {
      let total = 0;
      for (let i = 0; i < count; i++) total += view().getUint32(parts + i * 8 + 4, true);
      view().setUint32(written, total, true);
      return 0;
    },
    proc_exit: (code: number) => { throw new Error(`Engine stopped (${code})`); },
  };
  // Files and everything else: "not supported"
  return new Proxy(known, { get: (all, name: string) => all[name] ?? (() => 52), has: () => true });
}

/** The file is packed with gzip, so it is small on every server */
async function load(address: string): Promise<WebAssembly.Module> {
  const response = await fetch(address);
  if (!response.ok || !response.body) throw new Error(`Engine: ${response.status}`);
  const unpacked = response.body.pipeThrough(new DecompressionStream('gzip'));
  return WebAssembly.compileStreaming(new Response(unpacked, { headers: { 'Content-Type': 'application/wasm' } }));
}

/** `file`: address of the packed file, or the unpacked bytes (check.mjs) */
export async function startEngine(file: string | BufferSource, today: number): Promise<Engine> {
  let memory!: WebAssembly.Memory;
  const module = typeof file === 'string' ? await load(file) : await WebAssembly.compile(file);
  const system1 = system(() => memory);
  const imports: WebAssembly.Imports = {};
  for (const { module: from, name } of WebAssembly.Module.imports(module)) {
    (imports[from] ??= {} as any)[name] = (system1 as any)[name];
  }
  const instance = await WebAssembly.instantiate(module, imports);
  const swift = instance.exports as any;
  memory = swift.memory;
  swift._initialize?.();

  const read = (length: number) =>
    JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer, swift.output_address(), length)));
  const names = Object.keys(screens) as FormName[];
  let fields: readonly string[] = [];
  swift.set_today(today);
  return {
    open(form) {
      fields = screens[form];
      return read(swift.open_form(names.indexOf(form)));
    },
    set(field, value) {
      if (!fields.includes(field)) throw new Error(`No field ${field}`);
      return read(swift.set_answer(fields.indexOf(field), value));
    },
    calculate: () => read(swift.tap_calculate()),
    editingBegan: () => read(swift.editing_began()),
    setToday: (day) => swift.set_today(day),
    timeLimits: (start) => read(swift.time_limits(start)),
  };
}
