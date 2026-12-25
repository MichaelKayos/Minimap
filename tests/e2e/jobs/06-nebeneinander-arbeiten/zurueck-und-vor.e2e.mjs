// Job 06 „Nebeneinander arbeiten“, Use Case 5 (job.md). Das Kontextmenü kommt über den Hauptprozess
// (`host.*`); was auf der Platte verschwindet, meldet der Dateiwächter.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, inPage, keys, test } from '../../support/harness.mjs'
import {
  chooseInEntryMenu,
  goTo,
  menuOf,
  project,
  restoreMenus,
  sidebarTab,
  tabNamed,
  tabNames
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  askDialog,
  useStartState,
  closeField,
  editorIn,
  fields,
  fileRow,
  note,
  panesOf,
  remembered,
  second,
  third
} from './ausgangslage.mjs'

const gone = 'weg.md'
const back = () => byRole('button', 'Zurück')
const forward = () => byRole('button', 'Vor')
const fieldWith = (text) => fields().filter({ hasText: text })
/** Der lose Tab mit der Datei `name` und der erste Workspace-Tab (app-rahmen/96). */
const looseTab = (name) => tabNamed(`${name}, loser Tab, Tab 1 von 2`)
const workspaceTab = () => tabNamed(/^Workspace, /)
/** Die Dateien der Felder in Lesereihenfolge, wie ihre Kopfzeilen sie nennen. */
const shownFiles = () =>
  inPage(() =>
    [...document.querySelectorAll('section[data-pane]')].map(
      // ohne Namen: Gelesen wird das Attribut title in inPage am DOM, dort gibt es kein byRole.
      (field) => field.querySelector('.file-label h1')?.getAttribute('title') ?? ''
    )
  )

async function openBeside(name, entry) {
  await menuOf(fileRow(name))
  await chooseInEntryMenu(entry)
}

nordlicht(({ openProject }) => {
  test.describe('Nebeneinander arbeiten › Frühere Anordnung zurückholen', () => {
    useStartState()
    test.afterEach(async () => {
      await restoreMenus()
      await rm(join(project, gone), { force: true })
    })

    test('Zurück und Vor stellen Anordnungen her, ohne Ungespeichertes zu verlieren', async () => {
      test.setTimeout(120_000)

      await test.step('Umgebung Nordlicht öffnen, README.md anklicken', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow('README.md').click()
        await expect.poll(shownFiles).toEqual(['README.md'])
      })

      await test.step(`Rechtsklick auf ${note}, „Rechts daneben öffnen“`, async () => {
        await openBeside(note, 'Rechts daneben öffnen')
        await expect.poll(shownFiles).toEqual(['README.md', note])
      })

      await test.step('„ neu“ ans Ende tippen', async () => {
        await editorIn(fields().nth(1)).click()
        await inPage(() => {
          // ohne Namen: Die Schreibmarke setzt nur das DOM-Element in inPage, dort gibt es kein byRole.
          const field = document.querySelector('section.active textarea')
          field.setSelectionRange(field.value.length, field.value.length)
        })
        await keys(' neu')
        await expect(editorIn(fields().nth(1))).toHaveValue('notiz neu')
      })

      await test.step(`Rechtsklick auf ${second}, „Darunter öffnen“`, async () => {
        await openBeside(second, 'Darunter öffnen')
        await expect.poll(shownFiles).toEqual(['README.md', note, second])
      })

      await test.step('Gehe zu › Vergrößern', async () => {
        await goTo('maximize')
        await expect(byRole('button', 'Anordnung wiederherstellen')).toBeVisible()
      })

      await test.step('„Zurück“', async () => {
        await back().click()
        await expect.poll(shownFiles).toEqual(['README.md', note])
        await expect(byRole('button', 'Anordnung wiederherstellen')).toBeHidden()
        await expect(askDialog()).not.toBeAttached()
        await expect(editorIn(fields().nth(1))).toHaveValue('notiz neu')
      })

      await test.step('„Zurück“ zu README.md allein fragt nach notiz.txt; „Abbrechen“', async () => {
        // Ohne behaltene Anordnung (app-rahmen/92) verließe notiz.txt mit Ungespeichertem den Workspace-Tab.
        await back().click()
        await expect(askDialog()).toContainText(note)
        await byRole('button', 'Abbrechen', askDialog()).click()
        await expect(askDialog()).not.toBeAttached()
        await expect.poll(shownFiles).toEqual(['README.md', note])
        await expect(editorIn(fieldWith(note))).toHaveValue('notiz neu')
      })

      await test.step('layouts.json: README.md und notiz.txt, das rechte Feld aktiv', async () => {
        await expect
          .poll(async () => {
            const stored = await remembered()
            return stored && { active: stored.active, panes: panesOf(stored.root) }
          })
          .toEqual({
            active: 1,
            panes: [
              { kind: 'file', path: 'README.md' },
              { kind: 'file', path: note }
            ]
          })
      })

      await test.step('„Vor“', async () => {
        await forward().click()
        await expect.poll(shownFiles).toEqual(['README.md', note, second])
        await expect(forward()).toBeDisabled()
      })

      await test.step(`✕ am Feld von ${note}, „Verwerfen“`, async () => {
        await closeField(fieldWith(note)).click()
        await byRole('button', 'Verwerfen', askDialog()).click()
        await expect.poll(shownFiles).toEqual(['README.md', second])
        expect(await readFile(join(project, note), 'utf8')).toBe('notiz')
      })
    })

    // Jeder Tab führt seinen eigenen Verlauf (app-rahmen/96): Der Wechsel des Tabs ist kein Schritt.
    test('Zurück und Vor wirken nur im vorderen Tab, jeder Tab mit seinem eigenen Verlauf', async () => {
      test.setTimeout(120_000)

      await test.step('Umgebung Nordlicht öffnen, README.md und dann notiz.txt anklicken', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow('README.md').click()
        await fileRow(note).click()
        await expect.poll(tabNames).toEqual([`${note}, loser Tab, Tab 1 von 1`])
        await expect(back()).toBeEnabled()
      })

      await test.step('„Neuer Workspace-Tab“', async () => {
        await byRole('button', 'Neuer Workspace-Tab').click()
        await expect(workspaceTab()).toHaveAttribute('aria-selected', 'true')
        await expect(back()).toBeDisabled()
        await expect(forward()).toBeDisabled()
      })

      await test.step('Den losen Tab anklicken', async () => {
        await looseTab(note).click()
        await expect(looseTab(note)).toHaveAttribute('aria-selected', 'true')
        await expect(back()).toBeEnabled()
      })

      await test.step('„Zurück“', async () => {
        await back().click()
        await expect(looseTab('README.md')).toHaveAttribute('aria-selected', 'true')
        await expect(workspaceTab()).toBeVisible()
        await expect(forward()).toBeEnabled()
      })

      await test.step('Den Workspace-Tab anklicken, dann wieder den losen', async () => {
        await workspaceTab().click()
        await expect(back()).toBeDisabled()
        await expect(forward()).toBeDisabled()
        await looseTab('README.md').click()
        await expect(forward()).toBeEnabled()
      })

      await test.step('„Vor“', async () => {
        await forward().click()
        await expect(looseTab(note)).toHaveAttribute('aria-selected', 'true')
        await expect.poll(tabNames).toHaveLength(2)
      })
    })

    test('Eine gelöschte Datei fällt beim Zurück weg, ihr Nachbar bekommt den Platz', async () => {
      test.setTimeout(120_000)

      await test.step('Umgebung Nordlicht öffnen, README.md anklicken', async () => {
        await writeFile(join(project, gone), 'weg')
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow('README.md').click()
        await expect.poll(shownFiles).toEqual(['README.md'])
      })

      await test.step(`Rechtsklick auf ${gone}, „Rechts daneben öffnen“`, async () => {
        await openBeside(gone, 'Rechts daneben öffnen')
        await expect.poll(shownFiles).toEqual(['README.md', gone])
      })

      await test.step(`Rechtsklick auf ${third}, „Darunter öffnen“`, async () => {
        await openBeside(third, 'Darunter öffnen')
        await expect.poll(shownFiles).toEqual(['README.md', gone, third])
      })

      await test.step(`${gone} auf der Platte löschen`, async () => {
        await rm(join(project, gone))
        await expect(fileRow(gone)).not.toBeAttached()
      })

      await test.step('„Zurück“', async () => {
        await back().click()
        await expect.poll(shownFiles).toEqual(['README.md'])
        await expect(askDialog()).not.toBeAttached()
      })

      await test.step('„Vor“', async () => {
        await forward().click()
        await expect.poll(shownFiles).toEqual(['README.md', third])
      })
    })
  })
})
