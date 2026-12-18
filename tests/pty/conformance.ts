/**
 * Konformitätssuite für `PtyPort`-Adapter (testarchitektur/15, architecture/58). Die Fälle stehen
 * als Daten in `fixtures/pty/conformance-cases.json`; hier steht, wie man sie
 * gegen einen Adapter ausführt. Ein Adapter bringt nur einen
 * `ConformanceDriver` mit, der die abstrakten Programme (`programs.ts`) auf
 * sich abbildet.
 */
import { describe, expect, it } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import type { PtyExit, PtyHandle, PtyProcess, PtyProcessTree } from '../../src/main/ports/pty'
import cases from '../../fixtures/pty/conformance-cases.json'
import { printed, type ConformanceProgram } from './programs'

type KillMode = Parameters<PtyHandle['kill']>[0]

type Step =
  | { waitStarted: true }
  | { write: string }
  | { resize: [number, number] }
  | { kill: KillMode }
  /** Flusskontrolle (terminal/42): `pause` oder `resume` des Handles. */
  | { flow: 'pause' | 'resume' }
  | { waitData: string }
  /** Diese Ausgabe ist bis jetzt nicht angekommen. */
  | { noData: string }
  | { waitExit: true }
  | { pause: number }
  | { assertRunning: true }
  | { listen: string; throws?: boolean }
  | { unlisten: string }
  | { shutdown: true }
  /** `PtyPort.beginQuit` (terminal/54). */
  | { beginQuit: true }
  | { passStartLimit: true }
  | { crashHelper: true }
  /**
   * `PtyHandle.tree` (terminal/74): nennt binnen `WAIT_MS` den Prozess aus
   * `child <PID>`; jeder Eintrag hat die Form der Zusage am Port.
   */
  | { treeHasChild: true }
  /** `PtyHandle.tree` antwortet `[]` (nach dem Ende). */
  | { treeEmpty: true }

interface Expectation {
  started?: boolean | 'settles'
  exitCount?: number
  exit?: Record<string, unknown>
  /** Das Programm ließ sich nicht starten: `exited` mit Code ≠ 0, oder `open-failed` mit `started: false`. */
  failedStart?: boolean
  output?: { contains?: string; equals?: string; whole?: boolean; noReplacement?: boolean; wholeCodePoints?: boolean }
  /**
   * Nach dem Ende lebt kein Prozess des Programms mehr (terminal/25): Der Prozess
   * aus `survivor <PID>` ist spätestens `TREE_LIMIT_MS` nach dem Ende weg.
   */
  treeEnds?: boolean
  /**
   * Der Prozess aus `survivor <PID>` lebt `SURVIVES_MS` nach dem Ende noch: Das
   * harte Ende hat ihn ausgelassen (terminal/25, `descendants`, entschieden 2026-12-10).
   */
  treeSurvives?: boolean
  /** Was beim Programm an Beenden ankam: nichts, oder je Art höchstens einmal und mindestens eins. */
  rawKills?: 'none' | 'once-per-mode'
  /** Je Zuhörer aus einem `listen`-Schritt: wie oft das Ende und welche Ausgabe kam. */
  listeners?: Record<string, { exits: number; output?: string }>
}

interface ConformanceCase {
  name: string
  /**
   * `helper`: nur für Adapter, deren Terminals in einem Helfer laufen.
   * `processes`: nur für Treiber mit echten Prozessen (`ConformanceSession.processes`).
   * `tree`: nur für Treiber, deren Programme Kindprozesse zeigen (`ConformanceSession.tree`).
   */
  needs?: 'helper' | 'processes' | 'tree'
  program: ConformanceProgram
  /** `PtySpawnRequest.tree`; ohne Angabe `session`. */
  tree?: PtyProcessTree
  size?: [number, number]
  steps?: Step[]
  expect: Expectation
  /** Ein zweites Terminal derselben Sitzung, gleichzeitig gestartet, mit eigener Erwartung. */
  alongside?: { program: ConformanceProgram; expect: Expectation }
}

/** Ein gestartetes Terminal und was beim Programm an rohen Kills ankam (Signal, Schließen …). */
interface DriverTerminal {
  pty: PtyHandle
  readonly rawKills: readonly string[]
}

/** Ein Port eines Adapters für einen Fall. */
interface ConformanceSession {
  /** Arbeitsordner jedes Terminals der Sitzung. */
  readonly workDir: string
  spawn(program: ConformanceProgram, cols: number, rows: number, tree: PtyProcessTree): DriverTerminal
  /** `PtyPort.shutdown`. */
  shutdown(): void
  /** `PtyPort.beginQuit`. */
  beginQuit(): void
  /** Nur bei Adaptern mit Helfer. */
  helper?: {
    /** Lässt die Zeit verstreichen, nach der ein Terminal, das nicht steht, aufgegeben wird. */
    passStartLimit(): void
    /** Der Helfer endet unerwartet. */
    crash(): void
  }
  /** Nur bei Treibern mit echten Prozessen: ob eine PID lebt, und hart beenden beim Aufräumen. */
  processes?: {
    alive(pid: number): boolean
    reap(pid: number): void
  }
  /**
   * Nur bei Treibern, deren Programme Kindprozesse zeigen (`child`, terminal/74).
   * `values`: Der Adapter liefert CPU und Speicher je Prozess (unter Windows erst mit terminal/75).
   */
  tree?: { values: boolean }
  /** Räumt Reste weg, auch nach einem gescheiterten Fall. */
  cleanup(): void
}

export interface ConformanceDriver {
  open(): ConformanceSession
}

export const conformanceCases = cases.cases as ConformanceCase[]
const WAIT_MS = 5000
const SETTLE_MS = 100
/** So lange nach dem Ende darf ein Prozess des Baums noch leben (eine Sekunde bis zum harten Ende, dazu Luft). */
const TREE_LIMIT_MS = 3000
/** So lange nach dem Ende muss ein ausgelassener Prozess noch leben: über die Sekunde bis zum harten Ende hinaus. */
const SURVIVES_MS = 2000
const DEFAULT_SIZE: [number, number] = [80, 24]

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function until(condition: () => boolean, what: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Zeitüberschreitung: ${what}`)
    await sleep(5)
  }
}

/** Ein hoher Surrogat am Ende oder ein tiefer am Anfang eines Stücks heißt: Ein Zeichen wurde zerschnitten. */
function hasLoneSurrogate(text: string): boolean {
  return /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(text)
}

/** Ein Zuhörer, angemeldet von der Suite oder einem `listen`-Schritt. */
interface Listener {
  chunks: string[]
  exits: PtyExit[]
  /** Kam das Ende während der Anmeldung? Der Port verspricht: nie. */
  exitDuringSubscribe: boolean
  dispose(): void
}

/** Was ein Lauf an einem Terminal beobachtet. */
interface Observed extends Listener {
  terminal: DriverTerminal
  /** Kam nach einem Ende noch Ausgabe? */
  dataAfterExit: boolean
  startedValue: boolean | undefined
  named: Map<string, Listener>
}

const emptyListener = (): Listener => ({ chunks: [], exits: [], exitDuringSubscribe: false, dispose: () => {} })

/** Meldet `seen` am Terminal an. `throws`: Der Zuhörer wirft bei jedem Ereignis, nachdem er es notiert hat. */
function listen<T extends Listener>(pty: PtyHandle, seen: T, throws = false): T {
  const fail = (): void => {
    if (throws) throw new Error('Zuhörer wirft absichtlich')
  }
  const data = pty.onData((text) => (seen.chunks.push(text), fail()))
  let subscribing = true
  const exit = pty.onExit((value) => {
    if (subscribing) seen.exitDuringSubscribe = true
    seen.exits.push(value)
    fail()
  })
  subscribing = false
  seen.dispose = () => (data.dispose(), exit.dispose())
  return seen
}

function observe(terminal: DriverTerminal): Observed {
  const { pty } = terminal
  const initial: Observed = {
    ...emptyListener(),
    terminal,
    dataAfterExit: false,
    startedValue: undefined,
    named: new Map()
  }
  const seen = listen(pty, initial)
  void pty.started.then((value) => (seen.startedValue = value))
  // Nach `listen`: Ausgabe, die nach dem Ende noch kommt, fällt hier auf.
  pty.onData(() => {
    if (seen.exits.length) seen.dataAfterExit = true
  })
  return seen
}

/** Ein laufender Fall: die Sitzung, das Terminal, das die Schritte treiben, und alle Terminals. */
interface Run {
  session: ConformanceSession
  main: Observed
  all: Observed[]
}

/** Die Schritte; jeder Schritt ist ein Objekt mit genau einem dieser Schlüssel (dazu höchstens Optionen). */
type KeysOf<T> = T extends unknown ? keyof T : never
type StepKey = Exclude<KeysOf<Step>, 'throws'>
type StepOf<K extends StepKey> = Extract<Step, Record<K, unknown>>

const steps: { [K in StepKey]: (run: Run, step: StepOf<K>) => void | Promise<void> } = {
  waitStarted: ({ main }) => until(() => main.startedValue !== undefined, 'started'),
  write: ({ main }, step) => main.terminal.pty.write(step.write),
  resize: ({ main }, step) => main.terminal.pty.resize(...step.resize),
  kill: ({ main }, step) => main.terminal.pty.kill(step.kill),
  flow: ({ main }, step) => main.terminal.pty[step.flow](),
  waitData: ({ main }, step) => until(() => main.chunks.join('').includes(step.waitData), `Ausgabe „${step.waitData}“`),
  noData: ({ main }, step) =>
    void expect(main.chunks.join(''), `Ausgabe „${step.noData}“ kam zu früh`).not.toContain(step.noData),
  waitExit: ({ main }) => until(() => main.exits.length > 0, 'Ende'),
  pause: (_run, step) => sleep(step.pause),
  assertRunning: ({ main }) => void expect(main.exits, 'das Programm sollte noch laufen').toHaveLength(0),
  listen: ({ main }, step) => void main.named.set(step.listen, listen(main.terminal.pty, emptyListener(), step.throws)),
  unlisten: ({ main }, step) => main.named.get(step.unlisten)?.dispose(),
  shutdown({ session, all }) {
    session.shutdown()
    // Der Port verspricht: Jedes lebende Terminal endet noch während des Aufrufs.
    for (const seen of all) expect(seen.exits, 'Ende während shutdown()').toHaveLength(1)
  },
  beginQuit: ({ session }) => session.beginQuit(),
  passStartLimit: ({ session }) => helperOf(session).passStartLimit(),
  crashHelper: ({ session }) => helperOf(session).crash(),
  treeHasChild: (run) => treeHasChild(run),
  treeEmpty: async ({ main }) => void expect(await main.terminal.pty.tree(), 'tree() nach dem Ende').toEqual([])
}

/** Die PID aus `child <PID>` mit Zeilenumbruch, sobald sie ganz angekommen ist. */
const childOf = (seen: Observed): number | undefined => {
  const match = /child (\d+)\s/.exec(seen.chunks.join(''))
  return match ? Number(match[1]) : undefined
}

/** Die Zusage am Port für jeden Eintrag von `tree()`; mit `values` auch CPU und Speicher. */
function checkTreeEntry(entry: PtyProcess, values: boolean): void {
  expect(Number.isInteger(entry.pid) && entry.pid > 0, `PID ${entry.pid}`).toBe(true)
  expect(typeof entry.command, 'Name').toBe('string')
  for (const [name, value] of [
    ['cpu', entry.cpu],
    ['memory', entry.memory]
  ] as const) {
    if (values) expect(value, `${name} von ${entry.pid}`).toBeDefined()
    if (value !== undefined) expect(Number.isFinite(value) && value >= 0, `${name} = ${value}`).toBe(true)
  }
}

/** `treeHasChild`: Fragt `tree()`, bis es das Kind nennt; ein Kind startet nicht sofort. */
async function treeHasChild({ session, main }: Run): Promise<void> {
  if (!session.tree) throw new Error('Der Fall braucht einen Treiber, dessen Programme Kindprozesse zeigen')
  await until(() => childOf(main) !== undefined, 'child <PID>')
  const child = childOf(main)!
  const deadline = Date.now() + WAIT_MS
  let tree = await main.terminal.pty.tree()
  while (!tree?.some(({ pid }) => pid === child) && Date.now() < deadline) {
    await sleep(100)
    tree = await main.terminal.pty.tree()
  }
  expect(
    tree?.map(({ pid }) => pid),
    `tree() nennt das Kind ${child}`
  ).toContain(child)
  for (const entry of tree ?? []) checkTreeEntry(entry, session.tree.values)
}

function helperOf(session: ConformanceSession): NonNullable<ConformanceSession['helper']> {
  if (!session.helper) throw new Error('Der Fall braucht einen Adapter mit Helfer')
  return session.helper
}

function playStep(run: Run, step: Step): void | Promise<void> {
  const key = (Object.keys(step) as StepKey[]).find((name) => name in steps)
  const play = key && (steps[key] as (run: Run, step: Step) => void | Promise<void>)
  if (!play) throw new Error(`Unbekannter Schritt ${JSON.stringify(step)}`)
  return play(run, step)
}

async function checkStarted(started: Expectation['started'], seen: Observed): Promise<void> {
  if (started === 'settles') await until(() => seen.startedValue !== undefined, 'started')
  else if (started !== undefined) expect(seen.startedValue).toBe(started)
}

function checkExit(want: Expectation, exits: PtyExit[]): void {
  if (want.exitCount !== undefined) expect(exits).toHaveLength(want.exitCount)
  if (want.exit) expect(exits[0]).toMatchObject(want.exit)
}

/**
 * Ein Programm, das sich nicht starten ließ: wie node-pty `exited` mit Code ≠ 0
 * (node-pty schreibt vorher den Fehler von execvp ins Terminal), oder `open-failed` ohne Start.
 */
function checkFailedStart(seen: Observed): void {
  const [first] = seen.exits
  if (first?.kind === 'open-failed') return void expect(seen.startedValue).toBe(false)
  expect(first?.kind).toBe('exited')
  expect(first?.kind === 'exited' ? first.code : 0, 'Exit-Code').not.toBe(0)
}

/** Gilt für jedes Terminal: `exited` heißt, es gab einen Prozess; `open-failed` und `start-timeout`, es gab keinen. */
function checkStartedMatchesExit(seen: Observed): void {
  const kind = seen.exits[0]?.kind
  if (kind === 'exited') expect(seen.startedValue, 'started bei exited').toBe(true)
  if (kind === 'open-failed' || kind === 'start-timeout') expect(seen.startedValue, `started bei ${kind}`).toBe(false)
}

function checkOutput(want: NonNullable<Expectation['output']>, chunks: string[], whole: string | undefined): void {
  const output = chunks.join('')
  if (want.contains !== undefined) expect(output).toContain(want.contains)
  if (want.equals !== undefined) expect(output).toBe(want.equals)
  if (want.whole) {
    if (whole === undefined) throw new Error('Für dieses Programm steht die Ausgabe nicht fest')
    // Byte für Byte; nur CR LF der PTY (onlcr) zählt als Zeilenumbruch.
    const got = output.replaceAll('\r\n', '\n')
    expect(got.length, 'Länge der Ausgabe').toBe(whole.length)
    expect(got === whole, 'Ausgabe gleicht dem, was das Programm schrieb').toBe(true)
  }
  if (want.noReplacement) expect(output).not.toContain('�')
  if (want.wholeCodePoints) {
    for (const chunk of chunks)
      expect(hasLoneSurrogate(chunk), `zerschnittenes Zeichen in ${JSON.stringify(chunk)}`).toBe(false)
  }
}

function checkRawKills(want: Expectation['rawKills'], kills: readonly string[]): void {
  if (want === 'none') expect(kills, 'rohe Kills').toEqual([])
  if (want === 'once-per-mode') {
    expect(kills.length, 'mindestens ein rohes Kill').toBeGreaterThan(0)
    expect(new Set(kills).size, `rohe Kills ${kills.join(', ')}`).toBe(kills.length)
  }
}

function checkListeners(want: Expectation['listeners'], named: Map<string, Listener>): void {
  for (const [name, { exits, output }] of Object.entries(want ?? {})) {
    const seen = named.get(name)
    expect(seen, `Zuhörer ${name}`).toBeDefined()
    expect(seen?.exits, `Enden bei ${name}`).toHaveLength(exits)
    if (output !== undefined) expect(seen?.chunks.join(''), `Ausgabe bei ${name}`).toBe(output)
  }
}

/** Die PID aus `survivor <PID>` in der Ausgabe eines `tree`-Programms. */
const survivorOf = (seen: Observed): number | undefined => {
  const match = /survivor (\d+)/.exec(seen.chunks.join(''))
  return match ? Number(match[1]) : undefined
}

/** Der Prozess aus `survivor <PID>` und wie der Treiber ihn sieht. */
function survivorIn(session: ConformanceSession, seen: Observed) {
  const processes = session.processes
  if (!processes) throw new Error('Der Fall braucht einen Treiber mit echten Prozessen')
  const survivor = survivorOf(seen)
  expect(survivor, 'survivor <PID> in der Ausgabe').toBeDefined()
  return { pid: survivor!, alive: () => processes.alive(survivor!) }
}

async function checkTreeEnds(session: ConformanceSession, seen: Observed): Promise<void> {
  const survivor = survivorIn(session, seen)
  const deadline = Date.now() + TREE_LIMIT_MS
  while (survivor.alive() && Date.now() < deadline) await sleep(20)
  expect(survivor.alive(), `Prozess ${survivor.pid} lebt ${TREE_LIMIT_MS} ms nach dem Ende noch`).toBe(false)
}

async function checkTreeSurvives(session: ConformanceSession, seen: Observed): Promise<void> {
  const survivor = survivorIn(session, seen)
  await sleep(SURVIVES_MS)
  expect(survivor.alive(), `Prozess ${survivor.pid} lebt ${SURVIVES_MS} ms nach dem Ende nicht mehr`).toBe(true)
}

/** `treeEnds` und `treeSurvives`: was das Beenden mit dem Prozess aus `survivor <PID>` tat. */
async function checkTree(session: ConformanceSession, seen: Observed, want: Expectation): Promise<void> {
  if (want.treeEnds) await checkTreeEnds(session, seen)
  if (want.treeSurvives) await checkTreeSurvives(session, seen)
}

async function checkTerminal(seen: Observed, want: Expectation, whole: string | undefined): Promise<void> {
  await checkStarted(want.started, seen)
  checkExit(want, seen.exits)
  if (want.failedStart) checkFailedStart(seen)
  if (want.output) checkOutput(want.output, seen.chunks, whole)
  checkRawKills(want.rawKills, seen.terminal.rawKills)
  checkListeners(want.listeners, seen.named)
  // Gilt für jeden Fall: nach dem Ende keine Ausgabe, kein Ende während einer Anmeldung, started passt zum Ende.
  expect(seen.dataAfterExit, 'Ausgabe nach dem Ende').toBe(false)
  for (const listener of [seen, ...seen.named.values()])
    expect(listener.exitDuringSubscribe, 'Ende während onExit()').toBe(false)
  checkStartedMatchesExit(seen)
}

/** Das Hauptprogramm, sobald es läuft: Das Aufräumen braucht es auch, wenn danach etwas scheitert. */
interface Started {
  main?: Observed
}

export async function runCase(driver: ConformanceDriver, test: ConformanceCase): Promise<void> {
  const session = driver.open()
  const started: Started = {}
  try {
    await playCase(session, test, started)
  } finally {
    endCase(session, started.main)
  }
}

/** Startet das Programm des Falls und, mit `alongside`, ein zweites daneben. */
function spawnCase(session: ConformanceSession, test: ConformanceCase, started: Started) {
  const [cols, rows] = test.size ?? DEFAULT_SIZE
  const tree = test.tree ?? 'session'
  const main = observe(session.spawn(test.program, cols, rows, tree))
  started.main = main
  const other = test.alongside && observe(session.spawn(test.alongside.program, cols, rows, tree))
  return { main, other }
}

async function playCase(session: ConformanceSession, test: ConformanceCase, started: Started): Promise<void> {
  const { main, other } = spawnCase(session, test, started)
  const run: Run = { session, main, all: other ? [main, other] : [main] }
  for (const step of test.steps ?? []) await playStep(run, step)
  await until(() => run.all.every((seen) => seen.exits.length > 0), 'Ende')
  await sleep(SETTLE_MS)
  await checkTerminal(main, test.expect, printed(test.program, session.workDir))
  await checkTree(session, main, test.expect)
  await checkAlongside(session, test, other)
}

async function checkAlongside(
  session: ConformanceSession,
  test: ConformanceCase,
  other: Observed | undefined
): Promise<void> {
  if (other && test.alongside)
    await checkTerminal(other, test.alongside.expect, printed(test.alongside.program, session.workDir))
}

/** Was den Fall überlebt hat, endet hier hart. */
function endCase(session: ConformanceSession, main: Observed | undefined): void {
  for (const pid of main ? [survivorOf(main), childOf(main)] : []) if (pid !== undefined) session.processes?.reap(pid)
  session.cleanup()
}

/**
 * Je Fall ein Test; ob der Block läuft (`skip`, mit Grund) und Zeitgrenzen setzt der Aufrufer.
 * Fälle mit `needs` laufen nur, wenn der Aufrufer diese Fähigkeit meldet.
 */
export function registerConformance(
  driver: ConformanceDriver,
  options: { helper?: boolean; processes?: boolean; tree?: boolean } = {}
): void {
  for (const test of conformanceCases) {
    if (test.needs && !options[test.needs]) continue
    it(test.name, () => runCase(driver, test), 15_000)
  }
}

export function describeConformance(
  name: string,
  driver: ConformanceDriver,
  options: { skip?: string | undefined; helper?: boolean; processes?: boolean; tree?: boolean } = {}
): void {
  describe(name, () => {
    skipAllIf(options.skip !== undefined, options.skip ?? '')
    registerConformance(driver, options)
  })
}
