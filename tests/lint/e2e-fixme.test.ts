// Eine instabile Journey oder Eigenschaft kommt in `test.fixme`, mit der Nummer des Tickets, das ihn repariert, im
// Kommentar direkt darüber (`<bereich>/<NN>`, docs/e2e-teststrategie.md, testing/41). Retries gibt es nicht.
import { describe, expect, it } from 'vitest'
import { findings } from './proben'

const header = "import { test } from '../../support/harness.mjs'\n"
const files = ['tests/e2e/jobs/05-agenten-kontext-geben/probe.e2e.mjs', 'tests/e2e/eigenschaften/probe.e2e.mjs']

async function fixmeFindings(file: string, body: string): Promise<string[]> {
  const found = await findings(file, `${header}${body}\n`)
  return found.filter((line) => line.startsWith('e2e/fixme-with-ticket:'))
}

describe('test.fixme nur mit Ticketnummer (testing/41)', { timeout: 30_000 }, () => {
  it.each([
    ['ohne Kommentar', "test.fixme('Fall', async () => {})"],
    ['mit Kommentar ohne Nummer', "// wackelt unter Windows\ntest.fixme('Fall', async () => {})"],
    ['mit Nummer zwei Zeilen höher', "// testing/41\n\ntest.fixme('Fall', async () => {})"],
    ['als Bedingung im Fall', "test('Fall', async () => {\n  test.fixme(true, 'wackelt')\n})"],
    ['an einem describe', "test.describe.fixme('Gruppe', () => {})"],
    [
      'mit einem Pfad im Kommentar',
      "// wackelt, siehe support/2 und jobs/05-agenten\ntest.fixme('Fall', async () => {})"
    ],
    ['mit einem unbekannten Bereich', "// gibtsnicht/205\ntest.fixme('Fall', async () => {})"]
  ])('meldet test.fixme %s', async (_name, body) => {
    for (const file of files) {
      expect(await fixmeFindings(file, body)).toEqual([
        expect.stringMatching(/^e2e\/fixme-with-ticket: .*Ticketnummer/)
      ])
    }
  })

  it.each([
    ['mit Nummer in der Zeile darüber', "// wackelt unter Windows (testing/41)\ntest.fixme('Fall', async () => {})"],
    [
      'mit Nummer in einem Block darüber',
      "// app-rahmen/27: Fokus geht verloren,\n// selten unter Last.\ntest.fixme('Fall', async () => {})"
    ],
    ['mit Nummer in einem Blockkommentar', "/* terminal/62 */\ntest.fixme('Fall', async () => {})"],
    ['als Bedingung mit Nummer', "test('Fall', async () => {\n  // testing/41\n  test.fixme(true, 'wackelt')\n})"],
    ['an einem describe mit Nummer', "// testing/41\ntest.describe.fixme('Gruppe', () => {})"],
    ['ohne fixme', "test('Fall', async () => {})"]
  ])('lässt test.fixme %s zu', async (_name, body) => {
    for (const file of files) expect(await fixmeFindings(file, body)).toEqual([])
  })
})
