// Job 17 „Produkte im Studio entwickeln“, Use Case 3 (job.md).
import { createHash, randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../../support/driver.mjs'
import { byRole, expect, page, test, waitUntil } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab, withDialogs } from '../../support/shared.mjs'
import { profileFile, useStartState } from './ausgangslage.mjs'
import { createFirstVersion, ideaInput, openIdeas, pool, shownNoteId, sidebar, version } from './idee-und-research.mjs'

const source = 'B-02'
const feedback = 'Den Wechsel direkt bestätigen'
const idea = 'Datei verlassen und Änderungen behalten'

/** Prüfsummen aller Dateien in Nordlicht: Auch eine Änderung an einer vorhandenen Datei soll auffallen. */
async function projectFiles() {
  const files = new Map()
  for (const entry of await readdir(project, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    files.set(
      path,
      createHash('sha256')
        .update(await readFile(path))
        .digest('hex')
    )
  }
  return files
}

/** Der im Fenster eingehängte Gast des Studios, also der offene Clickdummy. */
const mountedGuest = () =>
  waitUntil(async () => {
    const guest = (await host.browser.guests()).find(({ url }) => url.startsWith('minimap-studio://page/'))
    if (guest && (await host.browser.act(guest.id, 'bounds'))) return guest.id
    return undefined
  })

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Produkte im Studio entwickeln › Forschung lokal sammeln', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“, Idee eingeben, „Clickdummy erstellen“ erlauben
    //    → „Version 1“ im Verlauf, der Clickdummy steht im Studio.
    // 2. Rückmeldung eintippen, „Research“ → Research-Pool.
    // 3. Nur mit der Tastatur: „Notiz anlegen“, Art „Beobachtung“, Quelle „B-02“, Wortlaut, „Speichern“ → die Notiz
    //    ist offen; `research-pool.json` im Profil enthält ihr Prüfzeichen.
    // 4. „Zurück“ → Rückmeldung, Version 1 und Clickdummy sind unverändert; keine Datei in Nordlicht hat sich
    //    geändert; keine Rückfrage des Systems.
    // 5. App neu starten → Nordlicht ist wieder offen.
    // 6. Studio, „Research“, Zuordnung „Ohne Persona“ → genau die eine Notiz.
    // 7. Die Notiz öffnen → Quelle, Art und Wortlaut; Nordlicht weiter unverändert, keine Rückfrage.
    test('Die Beobachtung bleibt im Profil, öffnet sich nach dem Neustart und ändert nichts im Projekt', async () => {
      const marker = randomUUID()
      const text = `Nach zwei Sekunden scannt P-02 erneut.\nPrüfzeichen ${marker}`
      let guest
      let before
      let id

      await test.step('Umgebung Nordlicht öffnen, Idee eingeben, Clickdummy erstellen und erlauben', async () => {
        await openProject()
        await openIdeas()
        await withDialogs(async ({ message }) => {
          await message.resolveWith(1)
          await createFirstVersion(idea)
        })
        guest = await mountedGuest()
        expect(guest).toBeDefined()
      })

      await withDialogs(async ({ message }) => {
        await test.step('Rückmeldung eintippen, „Research“', async () => {
          await ideaInput().fill(feedback)
          before = await projectFiles()
          await byRole('button', 'Research', sidebar()).click()
          await expect(pool()).toBeVisible()
        })

        await test.step('Mit der Tastatur eine Beobachtung anlegen und speichern', async () => {
          await byRole('button', 'Notiz anlegen', pool()).press('Enter')
          const kind = byRole('combobox', 'Art', pool())
          await kind.press('b')
          await expect(kind).toHaveValue('observation')
          const keyboard = page().keyboard
          await keyboard.press('Tab')
          await expect(byRole('textbox', 'Quelle oder Fallkürzel', pool())).toBeFocused()
          await keyboard.type(source)
          await keyboard.press('Tab')
          await expect(byRole('textbox', 'Wortlaut', pool())).toBeFocused()
          await keyboard.type(text)
          await byRole('button', 'Speichern', pool()).press('Enter')
          id = await shownNoteId()
          expect(await readFile(await profileFile('research-pool.json'), 'utf8')).toContain(marker)
        })

        await test.step('„Zurück“: Rückmeldung, Version und Projekt sind unverändert', async () => {
          await byRole('button', 'Zurück', pool()).click()
          await expect(ideaInput()).toHaveValue(feedback)
          await expect(version(1)).toHaveAttribute('aria-current', 'true')
          await expect(version(1)).toContainText(idea)
          expect(await host.browser.act(Number(guest), 'bounds')).toBeTruthy()
          expect(await projectFiles()).toEqual(before)
          expect(await message.calls()).toHaveLength(0)
        })
      })

      await test.step('App neu starten: vorn steht wieder das Studio', async () => {
        await restartAndOpenProject()
        await expect(byRole('region', 'Studio', byRole('main', 'Hauptbereich'))).toBeVisible()
      })

      await withDialogs(async ({ message }) => {
        await test.step('Studio, „Research“, nur Notizen ohne Persona', async () => {
          await sidebarTab('studio').click()
          await byRole('button', 'Research', sidebar()).click()
          await byRole('combobox', 'Zuordnung', pool()).selectOption('unassigned')
          await expect(pool().getByText('1 ohne Persona', { exact: true })).toBeVisible()
        })

        await test.step('Die Notiz öffnen', async () => {
          await byRole('button', new RegExp(`^Beobachtung\\s*${source}`), pool()).click()
          expect(await shownNoteId()).toBe(id)
          await expect(pool()).toContainText(source)
          await expect(pool()).toContainText('Beobachtung')
          expect(await pool().textContent()).toContain(text)
          expect(await projectFiles()).toEqual(before)
          expect(await message.calls()).toHaveLength(0)
        })
      })
    })
  })
})
