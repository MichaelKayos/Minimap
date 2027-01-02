// Job 04 „Projektdateien lesen und ändern“, Use Case 9 (job.md, agent-driven-interactions/74). Echt sind die Vorschau
// aus dem Hauptprozess mit dem Dateiwächter, das Bild unter der CSP des Fensters, der Sprung zum Beleg und der Schalter
// der Kern-Erweiterung `diagrams`. Tasten, Fokus und Texte der Ansicht prüft
// tests/unit/renderer/src/components/diagrams/DiagramStoryView.test.ts, die Bilder tests/unit/shared/diagrams/.
import { writeFile } from 'node:fs/promises'
import { byRole, expect, find, inPage, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { writeSettingsFile } from '../../support/start-state.mjs'
import { editor, fileRow, inProject, showFiles, useStartState } from './ausgangslage.mjs'

const fileName = 'nordlicht.diagrams.json'
const sourceLine = 40

/** Eine Story mit zwei Schritten über ein Modell; `second` ist die Überschrift des zweiten. */
const story = (second) =>
  JSON.stringify({
    format: 'minimap-diagrams/1',
    title: 'Nordlicht verstehen',
    revision: 'e2e',
    language: 'de',
    diagrams: {
      system: {
        type: 'c4',
        title: 'Nordlicht',
        elements: [
          { id: 'leser', label: 'Leser', kind: 'person', description: 'Liest die Seite', source: 'README.md:1' },
          {
            id: 'nordlicht',
            label: 'Nordlicht',
            kind: 'system',
            description: 'Zeigt die Startseite',
            source: `beleg.ts:${sourceLine}`
          }
        ],
        relations: [{ id: 'liest', from: 'leser', to: 'nordlicht', label: 'liest die Startseite', protocol: 'HTTPS' }],
        views: [
          {
            id: 'kontext',
            kind: 'context',
            title: 'Nordlicht im Kontext',
            scope: 'nordlicht',
            members: ['leser', 'nordlicht'],
            links: ['liest']
          }
        ]
      }
    },
    story: [
      { title: 'Wer Nordlicht nutzt', text: 'Leser öffnen die Startseite.', diagram: 'system', view: 'kontext' },
      { title: second, text: 'Alles hängt am System.', diagram: 'system', view: 'kontext', focus: ['nordlicht'] }
    ]
  })

const storyView = () => byRole('group', 'Nordlicht verstehen')
const stepHeading = (title) => byRole('heading', title, storyView())
const picture = () => byRole('img', /^Systemkontext/, storyView())
const settingsButton = () => byRole('button', 'Einstellungen', byRole('navigation', 'Bereiche'))
const outlineEntry = (name) => byRole('button', name, byRole('navigation', 'Einstellungen'))
/** Der Schalter der Erweiterung; sein Name trägt dahinter die Kennung. */
const diagramsSwitch = () => byRole('checkbox', /^Diagramme/, byRole('region', 'Erweiterungen'))

/** Das Bild ist geladen, nicht nur im Dokument: Die CSP des Fensters lässt seine Adresse zu. */
const expectPicture = () => expect.poll(() => picture().evaluate((image) => image.naturalWidth)).toBeGreaterThan(0)

/** In welcher Zeile des Editors die Schreibmarke steht. */
const caretLine = () => editor().evaluate((field) => field.value.slice(0, field.selectionStart).split('\n').length)

async function openStory() {
  await showFiles()
  await fileRow(fileName).click()
}

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Ein Diagramm als Story lesen', () => {
    const { make } = useStartState()
    test.afterEach(async () => {
      await inPage(() => window.minimap.app.switchPlugin({ id: 'diagrams', action: 'enable' }))
      await writeSettingsFile({ pluginSwitches: {} })
    })

    // 1. Diagrammdatei und Quelle in Nordlicht, Umgebung öffnen → die Datei im Explorer.
    // 2. Die Datei öffnen → Schritt 1 mit seinem Bild.
    // 3. „Weiter“ → Schritt 2 mit seinem Bild.
    // 4. Die Datei ändert sich von außen → die neue Überschrift, weiter Schritt 2.
    // 5. „Belege“, die Stelle anklicken → die Quelle im Editor, die Schreibmarke in der Zeile.
    // 6. „Einstellungen“, „Erweiterungen“, „Diagramme“ abhaken → „aus“.
    // 7. Die Datei öffnen → ihr Text im Editor, keine Story.
    // 8. „Diagramme“ anhaken, die Datei öffnen → wieder Schritt 1 mit seinem Bild.
    test('Eine Diagrammdatei zeigt ihre Schritte in Bildern, ein Beleg öffnet seine Zeile; abgeschaltet steht der Text da', async () => {
      await test.step('Diagrammdatei und Quelle anlegen, Nordlicht öffnen', async () => {
        await make('beleg.ts', Array.from({ length: 80 }, (_, at) => `// Zeile ${at + 1}\n`).join(''))
        await make(fileName, story('Was im Mittelpunkt steht'))
        await openProject()
        await showFiles()
        await expect(fileRow(fileName)).toBeVisible()
      })

      await test.step('Die Datei öffnen: Schritt 1 mit Bild', async () => {
        await openStory()
        await expect(stepHeading('Wer Nordlicht nutzt')).toBeVisible()
        await expect(storyView()).toContainText('Schritt 1 von 2')
        await expectPicture()
      })

      await test.step('„Weiter“: Schritt 2 mit Bild', async () => {
        await byRole('button', 'Weiter', storyView()).click()
        await expect(stepHeading('Was im Mittelpunkt steht')).toBeVisible()
        await expect(storyView()).toContainText('Schritt 2 von 2')
        await expectPicture()
      })

      await test.step('Die Datei ändert sich von außen: neuer Stand, gleicher Schritt', async () => {
        await writeFile(inProject(fileName), story('Von außen geändert'))
        await expect(stepHeading('Von außen geändert')).toBeVisible()
        await expect(storyView()).toContainText('Schritt 2 von 2')
      })

      await test.step('Einen Beleg anklicken: die Quelle an ihrer Zeile', async () => {
        await find('summary=Belege').click()
        await byRole('button', `beleg.ts:${sourceLine}`, storyView()).click()
        await expect(editor()).toHaveValue(/^\/\/ Zeile 1\n/)
        await expect.poll(caretLine).toBe(sourceLine)
      })

      await test.step('„Diagramme“ abhaken', async () => {
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await expect(diagramsSwitch()).toBeChecked()
        await diagramsSwitch().click()
        await expect(diagramsSwitch()).toHaveAccessibleDescription('aus')
      })

      await test.step('Die Datei öffnen: Text im Editor', async () => {
        await openStory()
        await expect(editor()).toHaveValue(story('Von außen geändert'))
        await expect(storyView()).toHaveCount(0)
      })

      await test.step('„Diagramme“ anhaken: wieder die Story', async () => {
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await diagramsSwitch().click()
        await expect(diagramsSwitch()).toHaveAccessibleDescription(/^an · Hauptteil (startbereit|aktiv)$/)
        await openStory()
        await expect(stepHeading('Wer Nordlicht nutzt')).toBeVisible()
        await expectPicture()
      })
    })
  })
})
