import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  collectStarts,
  derivedFromIn,
  followStarts,
  newStartScan,
  readDerivedFrom
} from '../../../../../src/main/adapters/claude-data/started-sessions'

const call = (id: string, command: string, name = 'Bash', at = '2026-12-07T19:36:41.000Z'): string =>
  JSON.stringify({
    type: 'assistant',
    timestamp: at,
    message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input: { command } }] }
  })

const result = (id: string, content: unknown, at = '2026-12-07T19:36:53.411Z'): string =>
  JSON.stringify({
    type: 'user',
    timestamp: at,
    message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content }] }
  })

const output =
  'Exit code 255\nbackgrounded · b2818665 · probe-a2\r\n  claude agents   list sessions\r\nbackgrounded · 4880274a · probe-g2\r\n'

describe('Starts mit claude --bg aus dem Transkript', () => {
  it('findet einen Start mit den Zeiten von Aufruf und Antwort', () => {
    const text = [call('t1', 'claude --bg --name=x -- "Aufgabe"'), result('t1', 'backgrounded · b2818665 · x')].join(
      '\n'
    )
    expect(collectStarts(text, newStartScan())).toEqual([
      {
        attachId: 'b2818665',
        commandAt: Date.parse('2026-12-07T19:36:41.000Z'),
        resultAt: Date.parse('2026-12-07T19:36:53.411Z')
      }
    ])
  })

  it('findet mehrere Starts in einer Antwort, auch als Liste von Textblöcken', () => {
    const asString = [call('t1', 'claude --bg a'), result('t1', output)].join('\n')
    const asArray = [call('t2', 'claude --bg a'), result('t2', [{ type: 'text', text: output }])].join('\n')
    for (const text of [asString, asArray]) {
      expect(collectStarts(text, newStartScan()).map((start) => start.attachId)).toEqual(['b2818665', '4880274a'])
    }
  })

  it('liest PowerShell und claude.exe', () => {
    const text = [call('t1', 'cd x; claude.exe --bg "y"', 'PowerShell'), result('t1', 'backgrounded · 0123abcd')].join(
      '\n'
    )
    expect(collectStarts(text, newStartScan()).map((start) => start.attachId)).toEqual(['0123abcd'])
  })

  it('übergeht Befehle, die nicht claude --bg aufrufen', () => {
    const text = [
      call('t1', 'cat bg.stdout.txt'),
      result('t1', 'backgrounded · b2818665 · x'),
      call('t2', 'echo claude --bg', 'Read'),
      result('t2', 'backgrounded · b2818665 · x')
    ].join('\n')
    expect(collectStarts(text, newStartScan())).toEqual([])
  })

  it('übergeht eine Antwort ohne passenden Aufruf und Zeilen, die nicht mit backgrounded beginnen', () => {
    const text = [
      result('fehlt', 'backgrounded · b2818665 · x'),
      call('t1', 'claude --bg a'),
      result('t1', 'Ich sagte: backgrounded · b2818665\nbackgrounded · nicht-hex')
    ].join('\n')
    expect(collectStarts(text, newStartScan())).toEqual([])
  })

  it('überspringt eine angeschnittene erste Zeile und merkt Aufrufe über Ausschnitte hinweg', () => {
    const scan = newStartScan()
    expect(collectStarts(`mitte einer Zeile --bg"}\n${call('t1', 'claude --bg a')}\n`, scan)).toEqual([])
    expect(collectStarts(`${result('t1', 'backgrounded · b2818665')}\n`, scan)).toHaveLength(1)
  })
})

describe('Fortlaufendes Lesen der Starts', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-starts-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('liest nur Neues, behält Halbes bis zum Zeilenende und beginnt nach dem Kürzen neu', async () => {
    const file = join(folder, 's.jsonl')
    const start = result('t1', 'backgrounded · b2818665')
    writeFileSync(file, `${call('t1', 'claude --bg a')}\n${start.slice(0, 20)}`)
    const read = followStarts(file)
    expect(await read()).toEqual([])

    appendFileSync(file, `${start.slice(20)}\n`)
    expect((await read()).map((found) => found.attachId)).toEqual(['b2818665'])
    expect(await read()).toHaveLength(1)

    writeFileSync(file, [call('t', 'claude --bg'), result('t', 'backgrounded · 4880274a'), ''].join('\n'))
    expect((await read()).map((found) => found.attachId)).toEqual(['4880274a'])
  })

  it('gibt je Aufruf eine eigene Kopie', async () => {
    const file = join(folder, 'kopie.jsonl')
    writeFileSync(file, [call('t1', 'claude --bg a'), result('t1', 'backgrounded · b2818665'), ''].join('\n'))
    const read = followStarts(file)
    const first = await read()
    first.length = 0
    expect((await read()).map((found) => found.attachId)).toEqual(['b2818665'])
  })

  it('liefert nichts für eine fehlende Datei', async () => {
    expect(await followStarts(join(folder, 'fehlt.jsonl'))()).toEqual([])
  })

  it('liest Zeilen mit CRLF und Zeilen, die länger sind als ein Ausschnitt', async () => {
    const file = join(folder, 'lang.jsonl')
    const huge = JSON.stringify({ type: 'system', text: 'x'.repeat(1024 * 1024 + 10) })
    const lines = [call('t1', 'claude --bg a'), huge, result('t1', 'backgrounded · b2818665'), '']
    writeFileSync(file, lines.join('\r\n'))
    expect((await followStarts(file)()).map((found) => found.attachId)).toEqual(['b2818665'])
  })
})

describe('Gestartet aus nach der ersten Zeile (derived-from)', () => {
  const derived = (sessions: unknown[]): string =>
    JSON.stringify({ type: 'derived-from', v: 1, sessionId: 'kind', sessions })
  const launch = (id: string) => ({ type: 'claude_code_session', id, via: 'launch', started: 'kind' })

  it('nennt die startende Session, die heutige ID vor der früheren', () => {
    expect(
      derivedFromIn(derived([launch('eltern-neu'), launch('eltern-alt'), { id: 'kind', via: 'compact' }]))
    ).toEqual({
      launchedFrom: 'eltern-neu'
    })
  })

  it('nennt nach /clear die bisherige ID und keinen Start, auch wenn die Desktop-App sie als launch vermerkt', () => {
    expect(derivedFromIn(derived([{ id: 'vorher', via: 'clear' }]))).toEqual({ clearedFrom: 'vorher' })
    // So schreibt es die Desktop-App (beobachtet mit 2.1.335): dieselbe ID als launch und clear.
    expect(derivedFromIn(derived([launch('vorher'), launch('ganz-vorher'), { id: 'vorher', via: 'clear' }]))).toEqual({
      clearedFrom: 'vorher'
    })
  })

  it('übergeht /compact und Fortsetzen und andere Zeilen', () => {
    expect(derivedFromIn(derived([{ id: 'kind', via: 'compact' }]))).toEqual({})
    expect(derivedFromIn(JSON.stringify({ type: 'custom-title', customTitle: 'derived-from' }))).toEqual({})
    expect(derivedFromIn('{kaputt derived-from')).toEqual({})
  })

  describe('aus der Datei', () => {
    const folder = mkdtempSync(join(tmpdir(), 'minimap-launched-'))
    afterAll(() => rmSync(folder, { recursive: true, force: true }))

    it('liest nur die erste Zeile und sagt, ob sie ganz ist', async () => {
      const file = join(folder, 'a.jsonl')
      writeFileSync(file, derived([launch('eltern')]).slice(0, 20))
      expect(await readDerivedFrom(file)).toEqual({ complete: false })
      writeFileSync(file, `${derived([launch('eltern')])}\n${derived([launch('spaeter')])}\n`)
      expect(await readDerivedFrom(file)).toEqual({ launchedFrom: 'eltern', complete: true })
      writeFileSync(file, `${JSON.stringify({ type: 'user' })}\n${derived([launch('spaeter')])}\n`)
      expect(await readDerivedFrom(file)).toEqual({ complete: true })
    })

    it('liest die erste Zeile auch mit CRLF', async () => {
      const file = join(folder, 'crlf.jsonl')
      writeFileSync(file, `${derived([launch('eltern')])}\r\n${JSON.stringify({ type: 'user' })}\r\n`)
      expect(await readDerivedFrom(file)).toEqual({ launchedFrom: 'eltern', complete: true })
    })
  })
})
