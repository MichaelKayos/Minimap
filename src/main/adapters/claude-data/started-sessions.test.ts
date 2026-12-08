import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { collectStarts, followStarts, newStartScan } from './started-sessions'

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

const output = 'Exit code 255\nbackgrounded · b2818665 · probe-a2\r\n  claude agents   list sessions\r\nbackgrounded · 4880274a · probe-g2\r\n'

describe('Starts mit claude --bg aus dem Transkript', () => {
  it('findet einen Start mit den Zeiten von Aufruf und Antwort', () => {
    const text = [call('t1', 'claude --bg --name=x -- "Aufgabe"'), result('t1', 'backgrounded · b2818665 · x')].join('\n')
    expect(collectStarts(text, newStartScan())).toEqual([
      { attachId: 'b2818665', commandAt: Date.parse('2026-12-07T19:36:41.000Z'), resultAt: Date.parse('2026-12-07T19:36:53.411Z') }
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
    const text = [call('t1', 'cd x; claude.exe --bg "y"', 'PowerShell'), result('t1', 'backgrounded · 0123abcd')].join('\n')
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

  it('liefert nichts für eine fehlende Datei', async () => {
    expect(await followStarts(join(folder, 'fehlt.jsonl'))()).toEqual([])
  })
})
