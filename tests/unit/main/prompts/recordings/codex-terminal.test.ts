/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Codex-Terminal, die Argumente von `launch` aus `codexTerminal`
 * (`adapters/codex/terminal.ts`): der Startprompt hinter `--`, ohne Einzelwortschutz. Seit cli-aufrufe/20 über den
 * Kodierer `terminal`: Einzelwortschutz, Steuerzeichen entfernt, Windows-Zeilenenden `\n`, nur Leerraum ohne Argument.
 */
import { expect, it } from 'vitest'
import { codexTerminal } from '@src/main/adapters/codex/terminal'
import type { AbsolutePath } from '@src/shared/brands'
import { codexCalls } from '@tests/fakes/codex-calls'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const terminal = codexTerminal(() => ({ enabled: true }), codexCalls(), 'win32')

async function args(prompt: string) {
  const result = await terminal.launch('C:/code' as AbsolutePath, {}, prompt)
  expect(result).toHaveProperty('value')
  return 'value' in result ? result.value.args : undefined
}

it('Startprompt mit Zeilen und Schalter im Text', async () => {
  expectGolden('codex-terminal/prompt.en.json', await args('Prüfe das Ticket.\n--model other'))
})

it('einzelnes Wort', async () => {
  expectGolden('codex-terminal/einzelwort.en.json', await args('update'))
})

it('ohne Prompt', async () => {
  expectGolden('codex-terminal/leer.en.json', await args(''))
})

it('eingefügte Terminalausgabe: Windows-Zeilenenden und Escape', async () => {
  expectGolden('codex-terminal/terminalausgabe.en.json', await args('\u001b[32mgrün\u001b[0m\r\nweiter'))
})

it('nur Leerraum', async () => {
  expectGolden('codex-terminal/leerraum.en.json', await args('  '))
})
