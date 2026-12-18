// Job 04 „Projektdateien lesen und ändern“, Use Case 1 (job.md). Echt sind Dateiwächter, Vorschau im
// Hauptprozess und Zwischenablage; die Datei von außen schreibt die Journey selbst.
import { rm } from 'node:fs/promises'
import { liveFilename, projectName } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, inPage, keys, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { closeOtherFields, copyWholePreview, expectGrid, preview } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, chooseInFileMenu, fileRow, inProject, previewHeading, showFiles } from './ausgangslage.mjs'

const sidebarToggle = () => byRole('button', 'Seitenleiste')
const explorerTree = () => byRole('tree', projectName)

/** Breiten im gerenderten Markdown: Füllt der Artikel die Vorschau, und füllen seine Blöcke ihn? */
const markdownWidths = () =>
  inPage(() => {
    const body = document.querySelector('[aria-label="Inhalt der Datei"]')
    const article = body.querySelector('article')
    const style = getComputedStyle(article)
    const inner = article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    // Absätze des Dokuments tragen ihre Stelle im Quelltext; andere `p` gehören zur Leiste darüber.
    const narrower = ['h1', 'p[data-source-block]', 'ul', 'pre'].filter(
      (tag) => Math.abs(article.querySelector(tag).getBoundingClientRect().width - inner) > 2
    )
    return { fills: article.getBoundingClientRect().width >= body.clientWidth - 2, narrower, inner }
  })
/** Ob die Vorschau, ihre Tabelle oder deren letzte Zelle waagerecht über den Rand ragt. */
const tableOverflows = () =>
  inPage(() => {
    const cell = document.querySelector('[aria-label="Inhalt der Datei"] article td:last-child')
    const table = cell.closest('table')
    const body = table.closest('[aria-label="Inhalt der Datei"]')
    return [cell, table, body].some((element) => element.scrollWidth > element.clientWidth + 1)
  })

const wide = [
  '---',
  'titel: Breite',
  '---',
  '',
  '# Überschrift',
  '',
  'Ein langer Absatz, der ohne Lesebreite über die ganze Vorschau laufen soll. '.repeat(8),
  '',
  '- Punkt eins',
  '- Punkt zwei',
  '',
  '```ts',
  'const x = 1',
  '```',
  '',
  '| Pfad | Inhalt |',
  '| --- | --- |',
  `| Quelle | \`${'langer-pfad/'.repeat(55)}\` |`,
  ''
].join('\n')

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Datei ansehen', () => {
    const { make } = useStartState()

    test('README und Code stehen in der Vorschau, neue Dateien erscheinen von selbst, kopiert wird ohne Zeilennummern', async () => {
      const live = `docs/${liveFilename}`
      await test.step('Umgebung Nordlicht öffnen, Ribbon „Dateien“', async () => {
        await openProject()
        await showFiles()
        await expect(fileRow('README.md')).toBeVisible()
      })

      await test.step('Ordner docs aufklappen', async () => {
        await fileRow('docs').click()
        await expect(fileRow('Konzept.md')).toBeVisible()
      })

      await test.step(`${liveFilename} entsteht von außen in docs`, async () => {
        await make(live, '# Eine neue Datei im Beispielprojekt\n')
        await expect(fileRow(liveFilename)).toBeVisible()
      })

      await test.step(`${liveFilename} wird von außen gelöscht`, async () => {
        await rm(inProject(live))
        await expect(fileRow(liveFilename)).toBeHidden()
      })

      await test.step('README.md öffnen', async () => {
        await fileRow('README.md').click()
        await expect(previewHeading('Nordlicht')).toBeVisible()
      })

      await test.step('„Quelltext“', async () => {
        await byRole('button', 'Quelltext').click()
        await expect(preview()).toContainText('# Nordlicht')
      })

      await test.step('Esc führt zurück ins Raster', async () => {
        await keys(Key.Escape)
        await expectGrid()
      })

      await test.step('src/navigation.ts öffnen', async () => {
        await fileRow('src').click()
        await fileRow('navigation.ts').click()
        // Die Datei kommt in die Detailansicht, an die Stelle von README.md.
        await closeOtherFields()
        await expect(byRole('textbox', 'Text der Datei')).toHaveValue('export const views = ["Start", "Projekt"]\n')
      })

      await test.step('Ganze Vorschau kopieren: in der Zwischenablage ohne Zeilennummer', async () => {
        expect((await copyWholePreview()).trim()).toBe('export const views = ["Start", "Projekt"]')
      })
    })

    test('Breites Markdown füllt die Vorschau auch im schmalen Fenster, lange Tabellenzellen brechen um', async () => {
      await test.step('Umgebung Nordlicht öffnen, breit.md mit Front Matter öffnen', async () => {
        await make('breit.md', wide)
        await openProject()
        await showFiles()
        await fileRow('breit.md').click()
        await expect(previewHeading('Überschrift')).toBeVisible()
      })

      await test.step('Das Front Matter steht nicht als Fließtext da', async () => {
        await expect(preview()).not.toContainText('titel: Breite\n# ')
      })

      await test.step('Artikel und Blöcke nutzen die ganze Breite', async () => {
        await expect.poll(markdownWidths).toMatchObject({ fills: true, narrower: [] })
      })

      await test.step('Fenster schmal machen: weiter die ganze Breite', async () => {
        await host.viewport.set(650, 760)
        await expect
          .poll(async () => {
            const { fills, narrower, inner } = await markdownWidths()
            return { fills, narrower, narrow: inner < 600 }
          })
          .toEqual({ fills: true, narrower: [], narrow: true })
      })

      await test.step('Die lange Zelle bricht um, nichts rollt waagerecht', async () => {
        await expect.poll(tableOverflows).toBe(false)
      })
    })

    // Übernommen aus dem alten Fall 02-umgebung-und-sessions, Fall 02-b (testing/44 → 210 → 218). Der Fokus
    // nach Zurück aus einer Liste steht in EnvironmentView.keys.test.ts („Listen statt des Rasters“).
    test('Im schmalen Fenster ist der Explorer eine Schublade: der Fokus bleibt in ihr und geht mit der Datei in die Vorschau', async () => {
      await test.step('Umgebung Nordlicht öffnen, Fenster schmal (650 px)', async () => {
        await openProject()
        await showFiles()
        await host.viewport.set(650, 760)
        await expect(sidebarToggle()).toHaveAttribute('aria-expanded', 'false')
      })

      await test.step('Seitenleiste öffnen: der Fokus steht im Explorer', async () => {
        await sidebarToggle().click()
        // Pfeiltasten und Tippen wirken sofort (dateien/23).
        await expect(explorerTree()).toBeFocused()
      })

      await test.step('Den Fokus hinter die Schublade setzen: er bleibt im Explorer, der Rest ist inert', async () => {
        // ohne Namen: Was inert ist, steht nicht im Baum der Zugänglichkeit: „Neue Session“ nur über seine Klasse.
        await inPage(() => document.querySelector('.new-session')?.focus())
        await expect(explorerTree()).toBeFocused()
      })

      await test.step('Datei › Datei suchen … im Menü: das Suchfeld hat den Fokus', async () => {
        // Die Suche steht in der Titelzeile (app-rahmen/28), die bei offener Schublade inert ist: Das Menü öffnet sie.
        await chooseInFileMenu('Datei suchen …')
        await expect(byRole('combobox', 'Suchen', byRole('dialog', 'Suche'))).toBeFocused()
      })

      await test.step('Esc: die Suche schließt, die Schublade bleibt offen', async () => {
        await keys(Key.Escape)
        await expect(byRole('dialog', 'Suche')).not.toBeAttached()
        await expect(sidebarToggle()).toHaveAttribute('aria-expanded', 'true')
      })

      await test.step('README.md anklicken: die Schublade schließt, die Vorschau hat den Fokus', async () => {
        await fileRow('README.md').click()
        await expect(sidebarToggle()).toHaveAttribute('aria-expanded', 'false')
        await expect(preview()).toBeFocused()
      })

      await test.step('Noch einmal: Schublade öffnen, README.md anklicken, der Fokus in der Vorschau', async () => {
        // Dieselbe Datei im aktiven Feld (app-rahmen/39): auch dann schließt die Schublade.
        await sidebarToggle().click()
        await expect(explorerTree()).toBeFocused()
        // Die offene Datei trägt im Namen ihrer Zeile einen Zusatz.
        await byRole('treeitem', /^README\.md/).click()
        await expect(sidebarToggle()).toHaveAttribute('aria-expanded', 'false')
        await expect(preview()).toBeFocused()
      })
    })
  })
})
