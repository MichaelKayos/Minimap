/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Antigravity interaktiv, die Argumente aus
 * `createGeminiDirectTerminal` (`adapters/gemini-provider/interactive.ts`): der Startprompt als Wert von `-i`, heute
 * ohne Schutz. Seit cli-aufrufe/20 über den Kodierer `antigravity`: Steuerzeichen entfernt, Windows-Zeilenenden `\n`,
 * Einzelwortschutz, ein Strich am Anfang mit Leerzeichen davor.
 */
import { it } from 'vitest'
import { createGeminiDirectTerminal } from '@src/main/adapters/gemini-provider/interactive'
import { absolutePath } from '@src/shared/brands'
import { agyCalls } from '@tests/fakes/agy-calls'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const terminal = createGeminiDirectTerminal(agyCalls(), () => '/daten', 'darwin')

async function args(prompt: string) {
  const started = await terminal.startCommand({ folder: '', providerId: 'gemini', prompt }, absolutePath('/repo'))
  return started.ok ? started.value.args : started.failure
}

it('Startprompt mit Zeilen und Schalter im Text', async () => {
  expectGolden('agy-interactive/prompt.en.json', await args('Prüfe das Ticket.\n--model other'))
})

it('einzelnes Wort und Schalter am Anfang', async () => {
  expectGolden('agy-interactive/schalter.en.json', await args('--help'))
})

it('einzelnes Wort', async () => {
  expectGolden('agy-interactive/einzelwort.en.json', await args('update'))
})

it('eingefügte Terminalausgabe: Windows-Zeilenenden und Escape', async () => {
  expectGolden('agy-interactive/terminalausgabe.en.json', await args('\u001b[32mgrün\u001b[0m\r\nweiter'))
})
