import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { stopsRecording } from '../../../scripts/fixtures/stop-key.mjs'

describe('Strg+] beendet die Aufnahme eines Bildschirms (sessions/94)', () => {
  it.each([
    ['als Steuerzeichen', '\u001d'],
    ['nach anderer Eingabe', 'abc\u001d'],
    ['im Kitty-Protokoll', '\u001b[93;5u'],
    ['im Kitty-Protokoll mit Ereignistyp', '\u001b[93;5:1u']
  ])('%s', (_name, data) => {
    expect(stopsRecording(data)).toBe(true)
  })

  it.each([
    ['Text', 'a]b'],
    ['] ohne Strg', '\u001b[93;1u'],
    ['Strg mit einer anderen Taste', '\u001b[99;5u'],
    ['eine Pfeiltaste mit Strg', '\u001b[1;5A']
  ])('%s geht an das Programm', (_name, data) => {
    expect(stopsRecording(data)).toBe(false)
  })
})

describe('Aufruf des Aufnahmeskripts (REL-42)', () => {
  const script = resolve('scripts/fixtures/record-prompt-screen.mjs')
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', timeout: 20_000 })

  it('erklärt mit `--help` den Aufruf und endet mit 0', () => {
    const { status, stdout, stderr } = run('--help')
    expect([status, stderr]).toEqual([0, ''])
    expect(stdout).toContain('Aufruf: node scripts/fixtures/record-prompt-screen.mjs')
  })

  it.each([
    ['ein falscher Schalter', ['--falsch=1', 'neu.json', '--', 'node'], 'Unbekannter Schalter oder fehlender Wert'],
    ['ein Schalter ohne Wert', ['neu.json', '--text', '--', 'node'], 'Unbekannter Schalter oder fehlender Wert'],
    ['kein Programm', ['neu.json'], 'Aufruf: '],
    ['ein fehlendes Programm', ['neu.json', '--', 'gibtsnicht'], '„gibtsnicht --version“ ließ sich nicht ausführen'],
    ['eine vorhandene Aufnahme', ['package.json', '--', 'node'], 'package.json gibt es schon']
  ])('sagt in einem Satz, was falsch ist, und endet mit 2: %s', (_name, args, words) => {
    const { status, stderr } = run(...args)
    expect(stderr).toContain(words)
    expect(stderr).not.toMatch(/^\s+at /mu)
    expect(status).toBe(2)
  })
})
