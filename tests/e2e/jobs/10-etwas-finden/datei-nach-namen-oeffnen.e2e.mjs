// Job 10 „Etwas finden“, Use Case 1 (job.md). Die Dateiliste liest der Hauptprozess bei jedem Öffnen der
// Suche; „Datei suchen …“ kommt aus dem Menü der App im Hauptprozess, „zuletzt verwendet“ aus dem Profil.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { Key, byRole, e2eRoot, expect, keys, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { allowMainError } from '../../support/logged-errors.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { useStartState, searchButton, searchDialog, searchField, searchTab, selectedHit } from './ausgangslage.mjs'

const fileRow = (name) => byRole('treeitem', name)
/** Die markierte Zeile des Baums; der Baum zeigt nur die Zeilen, die zu sehen sind. */
const markedRow = (name) => page().getByRole('treeitem', { name, selected: true })
const heading = (name) => byRole('heading', name)
/** „Datei suchen …“ im Menü „Datei“. Echte Tasten erreichen das Menü von macOS nicht. */
const chooseFileSearch = () => host.menu.click(['Datei', 'Datei suchen …'], { window: projectName })
const recentFile = join(e2eRoot, 'profile', 'recent-items.json')

nordlicht(({ openProject }) => {
  test.describe('Etwas finden › Eine Datei nach ihrem Namen öffnen', () => {
    const { make } = useStartState()

    /** 150 Dateien in `viele/`, damit der Baum zur gefundenen scrollen muss, dazu `viele/zuletzt-ziel.txt`. */
    const seedMany = () =>
      Promise.all([
        ...Array.from({ length: 150 }, (_, n) => make(`viele/eintrag-${n}.txt`, '')),
        make('viele/zuletzt-ziel.txt', 'Ziel')
      ])

    test('Die gefundene Datei steht in der Vorschau und markiert im Baum', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, Dateien', async () => {
        await seedMany()
        await openProject()
        await sidebarTab('explorer').click()
        await expect(fileRow('README.md')).toBeVisible()
      })

      await test.step('`/` im Explorer: die Suche mit dem Dateien', async () => {
        await byRole('tree', projectName).focus()
        await keys('/')
        await expect(searchTab('Dateien')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„zulziel“ tippen: zuletzt-ziel.txt ist markiert', async () => {
        await keys('zulziel')
        await expect(selectedHit(/^zuletzt-ziel\.txt/)).toBeVisible()
      })

      await test.step('Enter: die Datei in der Vorschau', async () => {
        await keys(Key.Enter)
        await expect(heading('zuletzt-ziel.txt')).toBeVisible()
      })

      await test.step('Der Baum zeigt die Datei markiert, ganz zu sehen', async () => {
        await expect(markedRow('zuletzt-ziel.txt')).toBeInViewport({ ratio: 1 })
      })
    })

    test('Aus „Datei suchen …“ im Menü gewählt, steht die Datei in der Vorschau', async () => {
      // Selten (macOS, 1 von 5 im Flake-Lauf 50009872152): Der Ordner verschwindet, während der Explorer ihn liest (dateien/91).
      allowMainError({ operation: /^Lesen von /, message: 'missing', reason: 'Ordner verschwindet beim Lesen' })
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, Dateien', async () => {
        await seedMany()
        await openProject()
        await sidebarTab('explorer').click()
        await expect(fileRow('README.md')).toBeVisible()
      })

      await test.step('Datei › Datei suchen …: die Suche mit dem Dateien', async () => {
        await chooseFileSearch()
        await expect(searchTab('Dateien')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„eintrag-149“ tippen: eintrag-149.txt ist markiert', async () => {
        await expect(searchField()).toBeFocused()
        await keys('eintrag-149')
        await expect(selectedHit(/^eintrag-149\.txt/)).toBeVisible()
      })

      await test.step('Enter: die Datei in der Vorschau', async () => {
        await keys(Key.Enter)
        await expect(heading('eintrag-149.txt')).toBeVisible()
      })
    })

    test('Im Explorer geöffnete Dateien stehen oben, wenn die Suche ohne Eingabe aufgeht', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, Dateien, alles zugeklappt', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await byRole('button', 'Alle zuklappen').click()
        await expect(fileRow('docs')).toHaveAttribute('aria-expanded', 'false')
      })

      await test.step('docs/Konzept.md im Explorer öffnen', async () => {
        await fileRow('docs').click()
        await fileRow('Konzept.md').click()
        await expect(heading('Konzept.md')).toBeVisible()
      })

      await test.step('README.md im Explorer öffnen', async () => {
        await fileRow('README.md').click()
        await expect(heading('README.md')).toBeVisible()
      })

      await test.step('Das Profil nennt README.md vor Konzept.md', async () => {
        await expect
          .poll(async () => {
            const stored = await readFile(recentFile, 'utf8').catch(() => '')
            const readme = stored.indexOf('README.md')
            return readme >= 0 && readme < stored.indexOf('Konzept.md')
          })
          .toBe(true)
      })

      await test.step('Fenster neu laden: die Seite liest das Profil wie ein neues Fenster', async () => {
        await page().reload()
        await expect(searchButton()).toBeVisible()
      })

      await test.step('Lupe: unter „Dateien“ zuerst README.md, dann Konzept.md', async () => {
        await searchButton().click()
        await expect(searchField()).toBeFocused()
        const files = byRole('group', 'Dateien', searchDialog()).getByRole('option')
        await expect(files.nth(0)).toHaveText(/^README\.md/)
        await expect(files.nth(1)).toHaveText(/^Konzept\.md/)
      })
    })
  })
})
