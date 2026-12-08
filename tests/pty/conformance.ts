/**
 * Konformitätssuite für `PtyPort`-Adapter (technik/81). Die Fälle stehen als
 * Daten in `conformance-cases.json`; hier steht, wie man sie gegen einen
 * Adapter ausführt. Ein Adapter bringt nur einen `ConformanceDriver` mit, der
 * die abstrakten Programme (`sleep`, `print`, …) auf sich abbildet: der
 * echte Adapter auf `/bin/sh`, der `FakePty` auf Aufrufe von `output`/`exit`.
 */
import { describe, expect, it } from 'vitest'
import type { PtyExit, PtyHandle } from '../../src/main/ports/pty'
import cases from './conformance-cases.json'

export type ConformanceProgram =
  | { kind: 'sleep' | 'echo-input' | 'stubborn' | 'size-report' | 'missing' }
  | { kind: 'exit'; code: number }
  | { kind: 'print'; text: string; code: number }
  | { kind: 'split-utf8'; text: string }

type Step =
  | { waitStarted: true }
  | { write: string }
  | { resize: [number, number] }
  | { kill: 'hangup' | 'terminate' | 'force' }
  | { waitData: string }
  | { waitExit: true }
  | { pause: number }
  | { assertRunning: true }

interface Expectation {
  started?: boolean | 'settles'
  exitCount?: number
  exit?: Record<string, unknown>
  output?: { contains?: string; equals?: string; noReplacement?: boolean; wholeCodePoints?: boolean }
  exitCodeNotZero?: boolean
}

interface ConformanceCase {
  name: string
  program: ConformanceProgram
  size?: [number, number]
  steps?: Step[]
  expect: Expectation
}

export interface ConformanceDriver {
  /** Startet das Programm in einer PTY der Größe `cols` × `rows`. `cleanup` räumt Reste weg. */
  start(program: ConformanceProgram, cols: number, rows: number): { pty: PtyHandle; cleanup(): void }
}

const WAIT_MS = 5000
const SETTLE_MS = 100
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

/** Was ein Lauf beobachtet: Ausgabe, Enden, ob nach einem Ende noch Ausgabe kam, und ob das Programm startete. */
interface Observed {
  chunks: string[]
  exits: PtyExit[]
  dataAfterExit: boolean
  startedValue: boolean | undefined
}

function observe(pty: PtyHandle): Observed {
  const seen: Observed = { chunks: [], exits: [], dataAfterExit: false, startedValue: undefined }
  void pty.started.then((value) => (seen.startedValue = value))
  pty.onData((text) => {
    if (seen.exits.length) seen.dataAfterExit = true
    seen.chunks.push(text)
  })
  pty.onExit((exit) => seen.exits.push(exit))
  return seen
}

async function playStep(pty: PtyHandle, seen: Observed, step: Step): Promise<void> {
  if ('waitStarted' in step) await until(() => seen.startedValue !== undefined, 'started')
  else if ('write' in step) pty.write(step.write)
  else if ('resize' in step) pty.resize(...step.resize)
  else if ('kill' in step) pty.kill(step.kill)
  else if ('waitData' in step) await until(() => seen.chunks.join('').includes(step.waitData), `Ausgabe „${step.waitData}“`)
  else if ('waitExit' in step) await until(() => seen.exits.length > 0, 'Ende')
  else if ('pause' in step) await sleep(step.pause)
  else expect(seen.exits, 'das Programm sollte noch laufen').toHaveLength(0)
}

async function checkStarted(started: Expectation['started'], seen: Observed): Promise<void> {
  if (started === 'settles') await until(() => seen.startedValue !== undefined, 'started')
  else if (started !== undefined) expect(seen.startedValue).toBe(started)
}

function checkExit(want: Expectation, exits: PtyExit[]): void {
  if (want.exitCount !== undefined) expect(exits).toHaveLength(want.exitCount)
  if (want.exit) expect(exits[0]).toMatchObject(want.exit)
  if (want.exitCodeNotZero) {
    const first = exits[0]
    expect(first?.kind).toBe('exited')
    expect(first?.kind === 'exited' ? first.code : 0).not.toBe(0)
  }
}

function checkOutput(want: NonNullable<Expectation['output']>, chunks: string[]): void {
  const output = chunks.join('')
  if (want.contains !== undefined) expect(output).toContain(want.contains)
  if (want.equals !== undefined) expect(output).toBe(want.equals)
  if (want.noReplacement) expect(output).not.toContain('�')
  if (want.wholeCodePoints) {
    for (const chunk of chunks) expect(hasLoneSurrogate(chunk), `zerschnittenes Zeichen in ${JSON.stringify(chunk)}`).toBe(false)
  }
}

async function runCase(driver: ConformanceDriver, test: ConformanceCase): Promise<void> {
  const [cols, rows] = test.size ?? DEFAULT_SIZE
  const { pty, cleanup } = driver.start(test.program, cols, rows)
  try {
    const seen = observe(pty)
    for (const step of test.steps ?? []) await playStep(pty, seen, step)
    await until(() => seen.exits.length > 0, 'Ende')
    await sleep(SETTLE_MS)
    const want = test.expect

    await checkStarted(want.started, seen)
    checkExit(want, seen.exits)
    // Gilt für jeden Fall: nach dem Ende kommt keine Ausgabe mehr.
    expect(seen.dataAfterExit, 'Ausgabe nach dem Ende').toBe(false)
    if (want.output) checkOutput(want.output, seen.chunks)
  } finally {
    cleanup()
  }
}

/** Je Fall ein Test; `describe.skipIf` und Zeitgrenzen setzt der Aufrufer. */
export function registerConformance(driver: ConformanceDriver): void {
  for (const test of cases.cases as ConformanceCase[]) {
    it(test.name, () => runCase(driver, test), 15_000)
  }
}

export function describeConformance(name: string, driver: ConformanceDriver, skip = false): void {
  describe.skipIf(skip)(name, () => registerConformance(driver))
}
