/**
 * Kein neuer Weg am Session-Dienst vorbei (sessions/103, ADR 0066): Wer ins Register der Sessions schreibt, eine Session
 * startet oder fortsetzt, sie anhält, freigibt, archiviert oder löscht, steht in `session-wege-erlaubt.ts`. Eine neue
 * Stelle scheitert, eine Zeile ohne Stelle auch. Was zählt und was nicht auffällt, sagt der Kopf von `session-wege.ts`.
 */
import { beforeAll, describe, expect, it } from 'vitest'

import { waysPastTheService, type Kind, type Way, type Ways } from './session-wege'
import { KEPT, TEMPORARY } from './session-wege-erlaubt'

/** Dateien, die es nur hier gibt; je Probe eine, alle in einem Lauf. */
const PROBES = {
  'app/probe-register.ts': `
    import type { SessionRegister } from '../sessions'
    export const probe = (book: SessionRegister, id: Parameters<SessionRegister['finish']>[0]) => book.finish(id, 'closed')`,
  'app/probe-weitergereicht.ts': `
    import type { SessionRegister } from '../sessions'
    export const probe = (sessionRegister: SessionRegister) => ({ trackSession: sessionRegister.terminal })`,
  'app/probe-zerlegt.ts': `
    import type { SessionRegister } from '../sessions'
    export const probe = ({ change: anders }: SessionRegister) => anders`,
  'app/probe-eigene-schnittstelle.ts': `
    import type { SessionRegister } from '../sessions'
    const clean = (book: { forget(id: string): boolean }) => book.forget('x')
    export const probe = (sessionRegister: SessionRegister) => clean(sessionRegister)`,
  'app/probe-datei.ts': `
    import { APP_FILES, type AppData } from '../ports/app-data'
    export const probe = (data: AppData) => data.update(APP_FILES.sessionRegister, () => ({}))`,
  'app/probe-lesen.ts': `
    import type { SessionRegister } from '../sessions'
    export const probe = (book: SessionRegister) => [book.name, book.snapshot(), book.subscribe]`,
  'app/probe-einstieg.ts': `
    import {startNative} from '../sessions'
    export const probe=(...args:Parameters<typeof startNative>)=>startNative(...args)`,
  'app/probe-terminal.ts': `
    import { startNewSession } from '../sessions/new-session'
    export const probe = (...all: Parameters<typeof startNewSession>) => startNewSession(...all)`,
  'app/probe-umbenannt.ts': `
    import { startNative as los } from '../sessions/start-native'
    export const probe = (...all: Parameters<typeof los>) => los(...all)`,
  'app/probe-modul.ts': `
    import * as sessions from '../sessions/resume'
    export const probe = { resume: sessions.resumeSession }`,
  'app/probe-offen.ts': `
    import type { NativeSessions } from '../sessions'
    export const probe = (sessions: Pick<NativeSessions, 'open'>) => sessions.open('/p' as never)`,
  'app/probe-anhalten.ts': `
    import { stopRunning as halt } from '../sessions/stop-terminal'
    import type { NativeConversation } from '../sessions/native-conversation'
    export const probe = (item: NativeConversation) => [halt, item.close(), item.stop()]`,
  'app/probe-breite-schnittstelle.ts': `
    interface Item { running(): boolean; stop(): Promise<void>; close(): Promise<unknown>; dispose(): void }
    export const probe = (item: Item) => item.close()`,
  'app/probe-fremd.ts': `
    interface Socket { close(): void; open(): void; start(): void; resume(): void; change(): void }
    export const probe = (it: Socket) => [it.close(), it.open(), it.start(), it.resume(), it.change()]`
} as const
type Probe = keyof typeof PROBES

const kinds: readonly Kind[] = ['register', 'start', 'stop']
const line = ({ file, call }: Way) => `${file} → ${call}`
const isProbe = ({ file }: Way) => file in PROBES

interface Row {
  readonly file: string
  readonly calls: readonly string[]
}
const listed = (kind: Kind): readonly Row[] => [...TEMPORARY[kind], ...KEPT[kind]]

/** `neu`: gehört in den Session-Dienst. `erledigt`: Den Weg gibt es nicht mehr, die Zeile geht heraus. */
function compare(ways: readonly Way[], rows: readonly Row[]) {
  const found = ways.map(line)
  const allowed = rows.flatMap(({ file, calls }) => calls.map((call) => line({ file, call })))
  return {
    neu: found.filter((one) => !allowed.includes(one)),
    erledigt: allowed.filter((one) => !found.includes(one))
  }
}

describe('Kein neuer Weg am Session-Dienst vorbei (sessions/103)', () => {
  let ways: Ways
  // Einmal für alles: Der Compiler liest dafür den ganzen Hauptprozess, unter Last fast eine Minute.
  beforeAll(() => {
    ways = waysPastTheService(PROBES)
  }, 300_000)

  const real = (kind: Kind) => ways[kind].filter((way) => !isProbe(way))
  const probed = (file: Probe) =>
    kinds.flatMap((kind) => ways[kind].filter((way) => way.file === file).map(({ call }) => `${kind}: ${call}`))

  it.each(kinds)('%s: Code und Liste stimmen genau überein', (kind) => {
    expect(compare(real(kind), listed(kind))).toEqual({ neu: [], erledigt: [] })
  })

  it('kein Weg steht zweimal in einer Liste, und was bleibt, hat einen Grund', () => {
    for (const kind of kinds) {
      const all = listed(kind).flatMap(({ file, calls }) => calls.map((call) => line({ file, call })))
      expect(all.filter((one, at) => all.indexOf(one) !== at)).toEqual([])
      expect(KEPT[kind].filter(({ reason }) => reason.trim().length < 10)).toEqual([])
    }
  })

  it.each([
    ['app/probe-register.ts', 'register', 'SessionRegister.finish'],
    ['app/probe-offen.ts', 'start', 'NativeSessions.open'],
    ['app/probe-anhalten.ts', 'stop', 'NativeConversation.close']
  ] as const)('eine neue Stelle scheitert und nennt Datei und Aufruf: %s (Probe)', (file, kind, call) => {
    const { neu } = compare([...real(kind), ...ways[kind].filter((way) => way.file === file)], listed(kind))
    expect(neu).toContain(`${file} → ${call}`)
  })

  it.each(kinds)('%s: eine überzählige Zeile scheitert (Probe)', (kind) => {
    const rows = [...listed(kind), { file: 'app/weg.ts', calls: ['war einmal'] }]
    expect(compare(real(kind), rows)).toEqual({ neu: [], erledigt: ['app/weg.ts → war einmal'] })
  })

  it.each<[string, Probe, string[]]>([
    ['Aufruf über den Einstieg', 'app/probe-einstieg.ts', ['start: startNative']],
    ['Terminalstart im Kern', 'app/probe-terminal.ts', ['start: startNewSession']],
    ['umbenannter Import', 'app/probe-umbenannt.ts', ['start: startNative']],
    ['ganzes Modul', 'app/probe-modul.ts', ['start: resumeSession']],
    ['weitergereichtes Register', 'app/probe-weitergereicht.ts', ['register: SessionRegister.terminal']],
    ['zerlegtes Register', 'app/probe-zerlegt.ts', ['register: SessionRegister.change']],
    ['eigene Schnittstelle', 'app/probe-eigene-schnittstelle.ts', ['register: SessionRegister.forget']],
    ['die Datei am Register vorbei', 'app/probe-datei.ts', ['register: APP_FILES.sessionRegister']],
    ['breite eigene Schnittstelle', 'app/probe-breite-schnittstelle.ts', ['stop: NativeConversation.close']],
    [
      'umbenanntes Anhalten',
      'app/probe-anhalten.ts',
      ['stop: stopRunning', 'stop: NativeConversation.close', 'stop: NativeConversation.stop']
    ]
  ])('zählt: %s (Probe)', (_form, file, expected) => {
    expect(probed(file).sort()).toEqual([...expected].sort())
  })

  it('zählt nicht: das Register nur lesen und gleichnamige Methoden von etwas anderem (Probe)', () => {
    expect(probed('app/probe-lesen.ts')).toEqual([])
    expect(probed('app/probe-fremd.ts')).toEqual([])
  })
})
