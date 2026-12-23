/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Antigravity interaktiv, die Argumente aus
 * `buildGeminiStartCommand` (`adapters/gemini-provider/interactive.ts`): der Startprompt als Wert von `-i`, heute
 * ohne Schutz. Seit cli-aufrufe/20 über den Kodierer `antigravity`: Steuerzeichen entfernt, Windows-Zeilenenden `\n`,
 * Einzelwortschutz, ein Strich am Anfang mit Leerzeichen davor.
 */
import { it } from 'vitest'
import { buildGeminiStartCommand } from '@src/main/adapters/gemini-provider/interactive'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const args = (prompt: string) =>
  buildGeminiStartCommand('agy', { folder: '', providerId: 'gemini', prompt }, {}, {}).args

it('Startprompt mit Zeilen und Schalter im Text', () => {
  expectGolden('agy-interactive/prompt.en.json', args('Prüfe das Ticket.\n--model other'))
})

it('einzelnes Wort und Schalter am Anfang', () => {
  expectGolden('agy-interactive/schalter.en.json', args('--help'))
})

it('einzelnes Wort', () => {
  expectGolden('agy-interactive/einzelwort.en.json', args('update'))
})

it('eingefügte Terminalausgabe: Windows-Zeilenenden und Escape', () => {
  expectGolden('agy-interactive/terminalausgabe.en.json', args('\u001b[32mgrün\u001b[0m\r\nweiter'))
})
