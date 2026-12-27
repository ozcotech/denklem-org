// The calculation of the app (src/assets/engine/denklem.bin, made by scripts/build-engine.sh). This file only passes
// questions and answers. Nothing leaves the browser.

export interface Step { tierAmount: number; rate: number; fee: number; limit: number | null; from: number }
export interface Receipt { gross: number; withholding: number; net: number; vat: number; total: number }
export interface Fee {
  fee: number; steps: Step[]; bracketTotal: number | null; minimumFee: number | null;
  /** Texts are keys of texts.json, with values after "|" */
  minimumFeeNote: string | null; noAgreementNote: string | null;
  receipt: Receipt | null;
}
export interface FeeQuestion {
  year: number; disputeType: number; isMonetary: boolean; hasAgreement: boolean; partyCount: number; amount: number;
}
/** Days are numbers like 20261227 */
export interface TimeLimit {
  title: string; weeks: number; extendedWeeks: number; deadline: number; extendedDeadline: number;
  status: { text: string; days: number; isNormal: boolean; isEnded: boolean };
  progress: number; extensionProgress: number; daysPassed: number;
  types: { name: string; fullName: string; law: string | null }[];
}

export interface Engine {
  years: number[]; currentYear: number; disputeTypes: string[];
  mediationFee(question: FeeQuestion): Fee | { error: string };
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
  swift.set_today(today);
  const { years, current } = read(swift.tariff_years());
  return {
    years, currentYear: current,
    disputeTypes: read(swift.dispute_types()),
    mediationFee: (q) => read(swift.mediation_fee(
      q.year, q.disputeType, q.isMonetary ? 1 : 0, q.hasAgreement ? 1 : 0, q.partyCount, q.amount)),
    setToday: (day) => swift.set_today(day),
    timeLimits: (start) => read(swift.time_limits(start)),
  };
}
