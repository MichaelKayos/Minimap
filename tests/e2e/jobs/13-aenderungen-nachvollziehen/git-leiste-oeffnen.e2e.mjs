// Job 13 „Änderungen nachvollziehen“, Use Case 1 (job.md). git antwortet aus Aufzeichnungen
// (`git-antworten.json`, tests/fakes/platform.ts); echt sind IPC, Fenster und das Menü des Hauptprozesses.
import { byRole, expect, inPage, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, gitBar, gitToggle } from './ausgangslage.mjs'

const changes = () => byRole('region', 'Änderungen', gitBar())
const history = () => byRole('list', 'Verlauf von main', gitBar())
const branchMenu = () => byRole('menu', 'Branch-Menü')
const branchButton = () => byRole('button', 'main – Branch-Menü', gitBar())
/** ⌘⇧G bzw. Strg+Umschalt+G löst den Eintrag im Menü aus; echte Tasten erreichen das Menü von macOS nicht. */
const chooseGitBarInMenu = () => host.menu.clickIdOnPage('git-bar-toggle', page())

nordlicht(({ openProject }) => {
  test.describe('Änderungen nachvollziehen › Sehen, was sich geändert hat', () => {
    const { makeRepo } = useStartState()

    test('Die Git-Leiste nennt die geänderte Datei, den Upstream und den Verlauf von main', async () => {
      await test.step('Umgebung Nordlicht als Repo auf main öffnen', async () => {
        await makeRepo()
        await openProject()
        await expect(gitToggle()).toHaveAccessibleName('main 1 Änderung')
        await expect(gitBar()).not.toBeAttached()
      })

      await test.step('Branch und Zustand in der Statusleiste anklicken', async () => {
        await gitToggle().click()
        await expect(gitBar()).toBeVisible()
        await expect(gitToggle()).toHaveAttribute('aria-controls', 'environment-right-sidebar')
        const right = byRole('complementary', 'Rechte Seitenleiste')
        await expect(right.getByRole('separator', { name: 'Breite der rechten Seitenleiste' })).toHaveCount(1)
        await expect(gitBar().getByRole('separator', { name: /Breite/ })).toHaveCount(0)
        await expect(gitToggle()).toHaveAttribute('aria-expanded', 'true')
      })

      await test.step('„Änderungen“ nennt die geänderte Datei im Arbeitsordner', async () => {
        await expect(byRole('button', 'geändert notiz.md 1 Zeilen hinzu, 0 weg', changes())).toBeVisible()
      })

      await test.step('Der Kopf nennt den Upstream', async () => {
        const upstream = gitBar().getByRole('paragraph').filter({ hasText: 'origin/main' })
        await expect(upstream).toContainText('gleichauf')
      })

      await test.step('„Verlauf“ nennt die beiden Commits von main', async () => {
        await expect(history().getByRole('listitem')).toHaveCount(2)
        await expect(history()).toContainText('Karte zeichnen')
        await expect(history()).toContainText('Erste Fassung')
      })

      await test.step('Branch-Menü öffnen', async () => {
        await branchButton().click()
        await expect(branchMenu()).toBeVisible()
      })

      await test.step('Das Menü liegt ganz im Fenster, obwohl die Leiste ganz rechts steht', async () => {
        const box = await branchMenu().boundingBox()
        const width = await inPage(() => document.documentElement.clientWidth)
        expect(box?.x).toBeGreaterThanOrEqual(0)
        expect((box?.x ?? Infinity) + (box?.width ?? 0)).toBeLessThanOrEqual(width)
      })

      await test.step('Branch-Menü wieder schließen', async () => {
        await branchButton().click()
        await expect(branchMenu()).not.toBeAttached()
      })
    })

    test('Das Menü „Git-Leiste“ öffnet und schließt die Leiste', async () => {
      await test.step('Umgebung Nordlicht als Repo auf main öffnen', async () => {
        await makeRepo()
        await openProject()
        await expect(gitToggle()).toHaveAttribute('aria-expanded', 'false')
        await expect(gitBar()).not.toBeAttached()
      })

      await test.step('„Git-Leiste“ im Menü wählen', async () => {
        await chooseGitBarInMenu()
        await expect(gitBar()).toBeVisible()
        await expect(gitToggle()).toHaveAttribute('aria-expanded', 'true')
      })

      await test.step('„Git-Leiste“ im Menü noch einmal wählen', async () => {
        await chooseGitBarInMenu()
        await expect(gitBar()).not.toBeAttached()
        await expect(gitToggle()).toHaveAttribute('aria-expanded', 'false')
      })
    })
  })
})
