/**
 * Wörtliche Tests der Prompts (cli-aufrufe/14, ADR 0046): Der Text, der ans Modell geht, wird Byte für Byte mit
 * einer Aufzeichnung unter `fixtures/prompts/<weg>/<fall>.<de|en>.txt|json` verglichen. Neu geschrieben wird nur mit
 * `UPDATE_GOLDEN=1`; sonst schlägt jeder Unterschied fehl, auch eine fehlende Datei.
 *
 * `.txt` nimmt den Text unverändert, ohne angehängtes Zeilenende. `.json` nimmt einen Wert (Blöcke für stream-json,
 * Elemente eines RPC) und schreibt ihn mit zwei Leerzeichen Einzug und einem Zeilenende am Schluss.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect } from 'vitest'

export const GOLDEN_ROOT = join(import.meta.dirname, '../../../../fixtures/prompts')

/** `<weg>/<fall>.<de|en>.txt|json`; Weg und Fall aus Kleinbuchstaben, Ziffern und `-`. */
const goldenName = /^[a-z0-9-]+\/[a-z0-9-]+\.(?:de|en)\.(?:txt|json)$/

export type GoldenOutcome = 'same' | 'differs' | 'missing' | 'written' | 'invalid-name'

interface GoldenOptions {
  root?: string
  update?: boolean
}

/** Die Bytes, die für eine Aufzeichnung stehen. */
export function goldenBytes(name: string, actual: unknown): Buffer {
  if (name.endsWith('.json')) return Buffer.from(JSON.stringify(actual, null, 2) + '\n', 'utf8')
  if (typeof actual !== 'string') throw new TypeError('Eine .txt-Aufzeichnung nimmt nur Text: ' + name)
  return Buffer.from(actual, 'utf8')
}

function readOrMissing(file: string): Buffer | undefined {
  try {
    return readFileSync(file)
  } catch {
    return undefined
  }
}

/** Vergleicht ohne `expect`; mit `update` wird nur geschrieben, wenn sich etwas unterscheidet. */
export function compareGolden(name: string, actual: unknown, options: GoldenOptions = {}): GoldenOutcome {
  if (!goldenName.test(name)) return 'invalid-name'
  const file = join(options.root ?? GOLDEN_ROOT, name)
  const bytes = goldenBytes(name, actual)
  const recorded = readOrMissing(file)
  if (recorded?.equals(bytes)) return 'same'
  if (!options.update) return recorded ? 'differs' : 'missing'
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, bytes)
  return 'written'
}

const updating = (): boolean => process.env['UPDATE_GOLDEN'] === '1'

/** Für Tests: gleich oder (mit `UPDATE_GOLDEN=1`) neu geschrieben, sonst rot mit dem Unterschied als Text. */
export function expectGolden(name: string, actual: unknown, options: GoldenOptions = {}): void {
  const outcome = compareGolden(name, actual, { update: updating(), ...options })
  if (outcome === 'same' || outcome === 'written') return
  if (outcome === 'differs') {
    const recorded = readFileSync(join(options.root ?? GOLDEN_ROOT, name), 'utf8')
    expect(goldenBytes(name, actual).toString('utf8'), 'Aufzeichnung ' + name).toBe(recorded)
  }
  const messages: Record<Exclude<GoldenOutcome, 'same' | 'written'>, string> = {
    differs: 'Aufzeichnung unterscheidet sich in den Bytes: ',
    missing: 'Aufzeichnung fehlt (neu schreiben mit UPDATE_GOLDEN=1): ',
    'invalid-name': 'Ungültiger Name einer Aufzeichnung: '
  }
  expect.fail(messages[outcome] + name)
}
