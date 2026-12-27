/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Start einer Hintergrundsession `claude --bg`, die Argumente aus
 * `backgroundStartCall` (`shared/cli-calls/claude-runs.ts`). Der Prompt steht hinter `--`, ein einzelnes Wort mit
 * Leerzeichen, NUL entfernt. Aufgezeichnet wird die ganze Liste, weil der Prompt nur in ihr seine Form hat.
 * Seit cli-aufrufe/20 über den Kodierer `terminal`: Steuerzeichen entfernt, Windows-Zeilenenden `\n` (P5).
 * Seit cli-aufrufe/31 (Q45) gibt es kein Wort der CLI mehr im Start: der Modus kommt aus dem Profil `approval`
 * (`manual` statt des früheren `default`); der Prompt ist unverändert.
 */
import { it } from 'vitest'
import type { StartInput } from '@src/shared/claude/claude-cli'
import { backgroundArgs } from '@tests/fakes/background-args'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const start = (patch: Partial<StartInput>): string[] =>
  backgroundArgs({ folder: '/projekt', model: 'sonnet', profile: 'approval', ...patch })

it('Prompt aus mehreren Zeilen', () => {
  expectGolden(
    'claude-bg/text.en.json',
    start({ name: 'Anmeldung', prompt: 'Lies zuerst CLAUDE.md.\nDann setze das Ticket um.' })
  )
})

it('einzelnes Wort bekommt ein Leerzeichen', () => {
  expectGolden('claude-bg/einzelwort.en.json', start({ prompt: 'update' }))
})

it('Text mit Strich am Anfang und NUL', () => {
  expectGolden('claude-bg/strich-und-nul.en.json', start({ prompt: '--model opus\0 bitte' }))
})

it('ohne Prompt', () => {
  expectGolden('claude-bg/ohne-prompt.en.json', start({ prompt: '  ' }))
})

it('eingefügte Terminalausgabe: Windows-Zeilenenden und Escape', () => {
  expectGolden('claude-bg/terminalausgabe.en.json', start({ prompt: '\u001b[32mgrün\u001b[0m\r\nweiter' }))
})
