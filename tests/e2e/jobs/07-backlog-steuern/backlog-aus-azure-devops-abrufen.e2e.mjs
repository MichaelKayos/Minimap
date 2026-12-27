// Job 07 „Backlog steuern“, Use Case 15 (job.md). Echt sind Fenster, IPC, der Adapter mit einem Prozess an Stelle von
// `az` und die Dateien auf der Platte. Gründe, zwei Fenster und die übrigen Fälle beim Entfernen
// und Überschreiben prüfen tests/unit/main/azure-devops/backlog*.test.ts und tests/unit/renderer/src/components/azure-devops/.
import { appendFile, readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { azureCalls, azureHangs, azureProject, azureRuns, removeAzure } from '../../support/azure-cli.mjs'
import { byRole, expect, inPage, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, ribbonArea } from '../../support/shared.mjs'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const folder = join(project, '.minimap', 'azure-devops')
const teams = { Abrechnung: nord.project, Portal: `${nord.project}\\Portal` }
const page = () => byRole('region', 'Azure DevOps')
const question = () => byRole('alertdialog', 'Von Hand geänderte Dateien überschreiben?')
const row = (name) => byRole('treeitem', name, page())
const item = (id, title, more = {}) => ({
  id,
  rev: 1,
  fields: {
    'System.Title': title,
    'System.TeamProject': nord.project,
    'System.WorkItemType': 'User Story',
    'System.State': 'New',
    'System.AreaPath': nord.project,
    'System.IterationPath': nord.project,
    ...more
  }
})

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Backlog aus Azure DevOps abrufen', () => {
    test.beforeEach(() =>
      azureProject(
        nord.project,
        [
          item(7, 'Export prüfen', {
            'System.AssignedTo': { displayName: 'Kim Beispiel', uniqueName: 'kim@example.org' },
            'System.Description': '<p>Alle <b>Rechnungen</b></p><img src=x onerror=alert(1) alt="Skizze">'
          }),
          item(8, 'Import prüfen', { 'System.Parent': 7, 'System.AreaPath': teams.Portal })
        ],
        teams
      )
    )
    test.afterEach(async () => {
      // Vergisst auch die Bestätigung im Profil.
      await inPage((from) => window.minimap.azureDevOps.disconnect(from), nord)
      await rm(folder, { recursive: true, force: true })
      await removeAzure()
    })

    // 1. Umgebung Nordlicht öffnen, „Azure DevOps“ im Ribbon → Formular mit „Verbinden“.
    // 2. Organisation und Projekt eintragen, verbinden, Rückfrage bestätigen → „Noch nicht abgerufen“.
    // 3. „Abrufen“ → „2 offen“; 8 steht unter 7, mit Typ und Status als Wort.
    // 4. `7.md` und `8.md` liegen im Projekt, mit Herkunft, als Markdown und ohne Mailadresse; `az` bekam nur Lesendes.
    //    Das Team „Portal“ wählen → „1 offen“; 7 steht als „Nicht im Team“ darüber. „Alle“ → „2 offen“, ohne Aufruf von `az`.
    // 5. `7.md` außerhalb ergänzen → die Liste nennt sie „Von Hand geändert“, ohne Abruf.
    // 6. Nach „Import“ filtern, mit den Tasten zu 8, Enter → `8.md` ist offen; „Zurück“ → der Fokus steht wieder auf 8.
    // 7. „Abrufen“, dann „Abbrechen“ → „Abruf abgebrochen“; `az` ist beendet, und keine Datei ist geändert.
    // 8. In Azure DevOps ist 7 umbenannt, 8 erledigt und 9 neu. „Abrufen“ → Rückfrage nennt `7.md`.
    // 9. „Behalten“ → „Stehen gelassen“ nennt `7.md`; sie ist unverändert, `8.md` ist weg, `9.md` da.
    // 10. Noch einmal „Abrufen“ → keine Frage, `7.md` bleibt und ist weiter genannt.
    test('Die Dateien folgen den offenen Work Items, von Hand Geändertes bleibt', async () => {
      await test.step('Umgebung Nordlicht öffnen, „Azure DevOps“ wählen', async () => {
        await openProject()
        await ribbonArea('azure-devops').click()
        await expect(byRole('button', 'Verbinden', page())).toBeVisible()
      })

      await test.step('Mit dem Projekt verbinden', async () => {
        await byRole('textbox', 'Organisation', page()).fill(nord.organization)
        await byRole('textbox', 'Projekt', page()).fill(nord.project)
        await byRole('button', 'Verbinden', page()).click()
        await byRole('button', 'Verbinden', byRole('alertdialog', 'Mit Azure DevOps verbinden?')).click()
        await expect(page()).toContainText('Noch nicht abgerufen')
      })

      await test.step('„Abrufen“ klicken', async () => {
        await byRole('button', 'Abrufen', page()).click()
        await expect(page()).toContainText('2 offen')
        await expect(row(/7 Export prüfen/)).toHaveAttribute('aria-level', '1')
        await expect(row(/8 Import prüfen/)).toHaveAttribute('aria-level', '2')
        await expect(row(/8 Import prüfen/)).toContainText('New')
      })

      await test.step('Die Dateien liegen im Projekt', async () => {
        expect((await readdir(join(folder, 'backlog'))).sort()).toEqual(['7.md', '8.md'])
        const text = await readFile(join(folder, 'backlog', '7.md'), 'utf8')
        expect(text).toContain('source: azure-devops\norganization: nordlicht\nproject: Nordlicht App\nid: 7\n')
        expect(text).toContain('assigned: Kim Beispiel\n')
        expect(text).toContain('## Beschreibung\n\nAlle **Rechnungen**\n\nSkizze\n')
        expect(text).not.toMatch(/<img|example\.org/)
        const resources = (await azureCalls()).map(
          (args) => args.find((arg) => arg.startsWith('--resource=')) ?? args[0]
        )
        // Die Teams liest der Abruf neben den Work Items.
        expect(resources.sort()).toEqual([
          '--resource=fields',
          '--resource=teamfieldvalues',
          '--resource=teamfieldvalues',
          '--resource=teamsettings',
          '--resource=teamsettings',
          '--resource=wiql',
          '--resource=workItemTypes',
          '--resource=workItemsBatch',
          'devops',
          'devops',
          'version'
        ])
      })

      await test.step('Zum Backlog eines Teams umschalten und zurück', async () => {
        const calls = (await azureCalls()).length
        const team = byRole('combobox', 'Team', page())
        await team.selectOption('Portal')
        await expect(page()).toContainText('1 offen')
        await expect(row(/7 Export prüfen/)).toContainText('Nicht im Team')
        await expect(row(/8 Import prüfen/)).not.toContainText('Nicht im Team')
        await team.selectOption('Team · Alle')
        await expect(page()).toContainText('2 offen')
        expect(await azureCalls()).toHaveLength(calls)
      })

      const edited = join(folder, 'backlog', '7.md')
      await test.step('Eine Datei außerhalb ergänzen', async () => {
        await appendFile(edited, '\nEigene Notiz\n')
        await expect(row(/7 Export prüfen/)).toContainText('Von Hand geändert')
      })

      await test.step('Filtern, mit der Tastatur öffnen und zurück', async () => {
        await byRole('searchbox', 'Titel oder Nummer', page()).fill('import')
        await row(/7 Export prüfen/).focus()
        await row(/7 Export prüfen/).press('ArrowDown')
        await expect(row(/8 Import prüfen/)).toBeFocused()
        await row(/8 Import prüfen/).press('Enter')
        await expect(byRole('tab', /8\.md/)).toBeVisible()
        await expect(page()).toBeHidden()
        await byRole('button', /^Zurück/)
          .first()
          .click()
        await expect(row(/8 Import prüfen/)).toBeFocused()
        await byRole('searchbox', 'Titel oder Nummer', page()).fill('')
      })

      await test.step('Einen Abruf abbrechen', async () => {
        const contents = async () =>
          Promise.all(['7.md', '8.md'].map((name) => readFile(join(folder, 'backlog', name))))
        const before = await contents()
        await azureHangs('workItemTypes')
        await byRole('button', 'Abrufen', page()).click()
        await expect(page()).toContainText('Work Items abrufen')
        await expect.poll(azureRuns).toBe(true)
        await byRole('button', 'Abbrechen', page()).click()
        await expect(page()).toContainText('Abruf abgebrochen')
        await expect(byRole('button', 'Abrufen', page())).toBeEnabled()
        await expect.poll(azureRuns).toBe(false)
        expect(await contents()).toEqual(before)
        expect((await readdir(join(folder, 'backlog'))).sort()).toEqual(['7.md', '8.md'])
      })

      await test.step('Erneut abrufen', async () => {
        await azureProject(nord.project, [
          item(7, 'Export umbenannt'),
          item(8, 'Import prüfen', { 'System.State': 'Closed' }),
          item(9, 'Archiv prüfen')
        ])
        await byRole('button', 'Abrufen', page()).click()
        await expect(question()).toContainText('7.md')
        // Enter überschreibt nichts.
        await expect(byRole('button', 'Abbrechen Esc', question())).toBeFocused()
      })

      await test.step('„Behalten“ wählen', async () => {
        const before = await readFile(edited, 'utf8')
        await byRole('button', 'Behalten', question()).click()
        await expect(page()).toContainText('Stehen gelassen · 1')
        expect((await readdir(join(folder, 'backlog'))).sort()).toEqual(['7.md', '9.md'])
        expect(await readFile(edited, 'utf8')).toBe(before)
      })

      await test.step('Noch einmal abrufen: keine Frage zum selben Stand', async () => {
        const before = await readFile(edited, 'utf8')
        const calls = (await azureCalls()).length
        await byRole('button', 'Abrufen', page()).click()
        await expect.poll(async () => (await azureCalls()).length).toBeGreaterThan(calls)
        await expect(page()).toContainText('Stehen gelassen · 1')
        await expect(question()).toHaveCount(0)
        expect(await readFile(edited, 'utf8')).toBe(before)
      })
    })
  })
})
