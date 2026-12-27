/**
 * Prompttexte stehen nicht im Katalog der Oberfläche (cli-aufrufe/22, ADR 0046): `reviewPrompt`,
 * `nativeMail.summaryPrompt`, `workflow.delivery.explainChanges` und `reworkPrompt` sind in den Katalog der Prompts
 * gezogen. Gesucht wird im Quelltext von `src/shared/i18n/`, nicht nur in den Nachrichten einer Sprache.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const root = join(__dirname, '../../../../src/shared/i18n')
const sources = (readdirSync(root, { recursive: true, encoding: 'utf8' }) as string[])
  .filter((name) => name.endsWith('.ts'))
  .map((name) => ({ name, text: readFileSync(join(root, name), 'utf8') }))

it.each(['reviewPrompt', 'summaryPrompt', 'explainChanges', 'reworkPrompt'])(
  '%s steht nicht mehr in src/shared/i18n/',
  (key) => {
    expect(sources.length).toBeGreaterThan(10)
    expect(sources.filter(({ text }) => text.includes(key)).map(({ name }) => name)).toEqual([])
  }
)
