// Job 07 „Backlog steuern“, Use Case 15 (job.md): das erste Release des Ordners über „Neues Release …“,
// darin ein Feature aus dem Backlog und ein neues Ticket ohne Feature, am Ende veröffentlicht.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backlog, fileMatches, openBacklog, scratch, useStartState } from './ausgangslage.mjs'

const dialog = () => byRole('dialog', 'Neues Release')
const lane = () => byRole('region', '0.1.0 Anfang', backlog())
const releaseText = () => readFile(join(scratch, 'releases', 'plan', '0.1.0.md'), 'utf8').catch(() => '')

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Release anlegen', () => {
    useStartState()

    test('Das neue Release steht als Bahn da, nimmt ein Feature auf und lässt sich veröffentlichen', async () => {
      await test.step('Umgebung Nordlicht öffnen, im Feature Backlog zu „Releases“ wechseln', async () => {
        await openProject()
        await openBacklog()
        await byRole('button', 'Releases', backlog()).click()
        await expect(byRole('button', 'Neues Release …', backlog())).toBeVisible()
      })

      await test.step('„Neues Release …“ mit Version, Name und Zieldatum ausfüllen', async () => {
        await byRole('button', 'Neues Release …', backlog()).click()
        await byRole('textbox', 'Version', dialog()).fill('0.1.0')
        await byRole('textbox', 'Name optional', dialog()).fill('Anfang')
        await find('input[type="date"]', dialog()).fill('2027-01-15')
        await expect(dialog()).toContainText('.scratch/releases/plan/0.1.0.md')
      })

      await test.step('Den Diff der neuen Datei ansehen', async () => {
        await find('button*=Release anlegen …', dialog()).click()
        await expect(dialog()).toContainText('planned_release_date: "2027-01-15"')
      })

      await test.step('„Release anlegen“: Die Bahn erscheint', async () => {
        await find('button*=Release anlegen', dialog()).click()
        await expect(dialog()).not.toBeAttached()
        await expect(lane()).toContainText('geplant')
        await expect(lane()).toContainText('15. Januar 2027')
      })

      await test.step('Die Datei liegt im Ordner', async () => {
        await expect.poll(releaseText).toMatch(/version: "0\.1\.0"[\s\S]*name: "Anfang"[\s\S]*status: "planned"/)
      })

      await test.step('Alpha im Backlog über das Menü ⋯ einplanen; geschrieben ist noch nichts', async () => {
        await byRole('button', 'Aktionen für Alpha', backlog()).click()
        await byRole('menuitem', 'Einplanen in 0.1.0').click()
        await expect(lane()).toContainText('ungespeichert')
        await expect(backlog()).toContainText('1 Änderung')
        expect(await releaseText()).not.toContain('alpha')
      })

      await test.step('„Neues Ticket …“ ohne Feature: Die Datei liegt unter „Ohne Feature“, die Karte ist ungespeichert', async () => {
        const create = () => byRole('dialog', 'Neues Ticket in 0.1.0')
        await byRole('button', 'Neues Ticket …', lane()).click()
        await byRole('textbox', 'Titel', create()).fill('Lose Schraube')
        await expect(create()).toContainText('.scratch/ohne-feature/issues/01-lose-schraube.md')
        await find('button*=Ticket anlegen', create()).click()
        await expect(create()).not.toBeAttached()
        await expect(lane()).toContainText('ohne Feature #01')
        await expect(backlog()).toContainText('2 Änderungen')
        await fileMatches(join(scratch, 'ohne-feature', 'spec.md'), (text) =>
          text.includes('imported_bucket: "without-feature"')
        )
        await fileMatches(join(scratch, 'ohne-feature', 'issues', '01-lose-schraube.md'), (text) =>
          text.includes('**Status:** needs-triage')
        )
      })

      await test.step('„Speichern …“ zeigt den Diff, „Speichern“ schreibt ihn', async () => {
        const save = () => byRole('dialog', 'Änderungen speichern')
        await byRole('button', 'Speichern …', backlog()).click()
        await expect(save()).toContainText('- feature: "alpha"')
        await find('button*=Speichern', save()).click()
        await expect(save()).not.toBeAttached()
        await expect.poll(releaseText).toMatch(/scope:\s+- feature: "alpha"\s+- ticket: "ohne-feature\/01"/)
      })

      await test.step('Die Bahn zeigt den Fortschritt als Wort', async () => {
        await expect(lane()).toContainText('1 von 4 Tickets erledigt')
        await expect(lane()).not.toContainText('ungespeichert')
        await expect(byRole('button', 'Speichern …', backlog())).not.toBeAttached()
      })

      const page = () => byRole('region', '0.1.0 Anfang')
      const publish = () => byRole('dialog', '0.1.0 veröffentlichen')

      await test.step('„Veröffentlichen …“ auf der Seite nennt die drei offenen Tickets und das Datum', async () => {
        await byRole('button', '0.1.0', lane()).click()
        await byRole('button', 'Veröffentlichen …', page()).click()
        await expect(publish()).toContainText('3 nicht erledigt')
        await expect(find('input[type="date"]', publish())).toHaveValue(/^\d{4}-\d{2}-\d{2}$/)
      })

      await test.step('Der Diff zeigt das erledigte Ticket als ausgeliefert; geschrieben ist noch nichts', async () => {
        await find('button*=Veröffentlichen …', publish()).click()
        await expect(publish()).toContainText('- "alpha/01"')
        expect(await releaseText()).toContain('status: "planned"')
      })

      await test.step('„Veröffentlichen“: Die Datei hält den Stand fest, die Seite bietet kein Ändern mehr', async () => {
        await find('button*=Veröffentlichen', publish()).click()
        await expect(publish()).not.toBeAttached()
        await expect.poll(releaseText).toMatch(/status: "released"[\s\S]*shipped:\s+- "alpha\/01"/)
        await expect(page()).toContainText('1 Ticket ausgeliefert')
        await expect(byRole('button', 'Veröffentlichen …', page())).not.toBeAttached()
      })
    })
  })
})
