// Journeys finden Elemente wie der Nutzer: über Rolle und Namen (`byRole`) oder sichtbaren Text
// (`find('button=Speichern')`). CSS-Klassen, IDs und XPath in einem festen Selektor-Text für `find`, `findAll`
// und die Methoden `querySelector`, `querySelectorAll`, `locator` und `closest` nur mit dem Kommentar
// `// ohne Namen: …` in der Zeile darüber (docs/e2e-teststrategie.md, testing/41). Die Eigenschaften unter
// eigenschaften/ prüft die Regel nicht.
import { describe, expect, it } from 'vitest'
import { findings } from './proben'

const journey = 'tests/e2e/jobs/05-agenten-kontext-geben/probe.e2e.mjs'
const property = 'tests/e2e/eigenschaften/probe.e2e.mjs'
const header = "import { byRole, find, findAll } from '../../support/harness.mjs'\n"

async function selectorFindings(file: string, body: string): Promise<string[]> {
  const found = await findings(file, `${header}${body}\n`)
  return found.filter((line) => line.startsWith('e2e/named-selectors:'))
}

describe('Selektoren in Journeys (testing/41)', { timeout: 30_000 }, () => {
  it.each([
    ['eine Klasse', "export const x = find('button.keep')"],
    ['eine ID', "export const x = find('#session-tree')"],
    ['eine Klasse in :not()', "export const x = findAll('section.field:not(.active)')"],
    ['XPath', 'export const x = find(\'//button[@title="Neu"]\')'],
    ['XPath in Klammern', "export const x = find('(//li)[2]')"],
    ['einen Text-Selektor mit Klasse', "export const x = find('button.view-row*=Alle')"],
    ['eine ID im Vorlagen-Text', 'export const tab = (name) => find(`#sidebar-tab-${name}`)'],
    ['eine Klasse mit Kommentar ohne Grund', "// ohne Namen:\nexport const x = find('.statusbar')"],
    ['eine Klasse mit einem anderen Kommentar', "// Die Statusleiste\nexport const x = find('.statusbar')"],
    ['eine Klasse in querySelector', "export const x = () => document.querySelector('.xterm-rows')"],
    ['eine ID in querySelectorAll', "export const x = () => document.querySelectorAll('#session-tree li')"],
    ['eine Klasse in locator', "export const x = byRole('button', 'Neu').locator('.icon')"],
    ['eine ID im Vorlagen-Text von closest', 'export const x = (el, name) => el.closest(`#sidebar-panel-${name}`)'],
    [
      'eine Klasse in querySelector auf einer Folgezeile',
      "export const x = () =>\n  document\n    .querySelector('.host')"
    ]
  ])('meldet %s', async (_name, body) => {
    expect(await selectorFindings(journey, body)).toEqual([
      expect.stringMatching(/^e2e\/named-selectors: .*ohne Namen/)
    ])
  })

  it.each([
    ['byRole', "export const x = byRole('button', 'Speichern')"],
    ['einen Text-Selektor', "export const x = find('button=Speichern')"],
    ['einen Text-Selektor mit Teiltext', "export const x = find('h1*=Nordlicht')"],
    ['einen Text-Selektor mit Attribut', 'export const x = find(\'[role="treeitem"]*=README.md\')'],
    ['einen Text-Selektor mit Punkt im Text', "export const x = find('button*=README.md')"],
    ['ein bloßes Element', "export const x = find('main')"],
    ['ein Attribut', 'export const x = find(\'[aria-label="Inhalt der Datei"]\')'],
    [
      'eine Klasse mit Kommentar',
      "// ohne Namen: Die Statusleiste hat keine Rolle.\nexport const x = find('.statusbar')"
    ],
    [
      'eine Klasse mit Kommentar über mehrere Zeilen',
      "// ohne Namen: Die Kachel hat keine Rolle,\n// ihr Titel steht nur im Bild.\nexport const x = find('.tile')"
    ],
    ['einen Selektor aus einer Variablen', "const selector = 'main'\nexport const x = find(selector)"],
    ['ein Attribut in querySelector', 'export const x = () => document.querySelector(\'[aria-label="Verlauf"]\')'],
    ['ein bloßes Element in closest', "export const x = (el) => el.closest('table')"],
    [
      'eine Klasse in querySelector mit Kommentar',
      "export const x = () =>\n  // ohne Namen: xterm-Zeilen haben keinen Namen.\n  document.querySelector('.xterm-rows')"
    ],
    ['eine Klasse in einer anderen Methode', "export const x = (el) => el.matches('.active')"]
  ])('lässt %s zu', async (_name, body) => {
    expect(await selectorFindings(journey, body)).toEqual([])
  })

  it('prüft die Eigenschaften unter eigenschaften/ nicht', async () => {
    expect(await selectorFindings(property, "export const x = find('button.keep')")).toEqual([])
  })
})
