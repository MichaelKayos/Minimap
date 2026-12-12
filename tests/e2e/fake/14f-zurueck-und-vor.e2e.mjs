import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import { Key, expect, find, findAll, inPage, innerText, keys, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { project, goTo, menuOf, chooseInEntryMenu, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { openInWorkspace } from './support/workspace-fields.mjs'

nordlicht(({ openProject }) => {
  test.describe('Zurück und Vor mit Anordnungen (app-rahmen/44)', () => {
    const second = 'zurueck-zwei.md'
    const third = 'zurueck-drei.md'
    const note = 'zurueck-notiz.txt'
    const layoutsFile = join(e2eRoot, 'profile', 'layouts.json')
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')
    const backButton = () => find('button.history-back')
    const forwardButton = () => find('button.history-forward')
    const askDialog = () => find('dialog.ask-dialog')
    const editor = () => find(`section.field .file-preview [aria-label="Text der Datei"]`)
    const restoreButton = () => find('button.maximize-pane[aria-label="Anordnung wiederherstellen"]')

    /** Die Felder in Lesereihenfolge: Datei (leer ohne), ob aktiv, Breite; dazu die Breite des Hauptbereichs. */
    const shown = () =>
      inPage(() => ({
        area: Math.round(document.querySelector('.arrangement').getBoundingClientRect().width),
        fields: [...document.querySelectorAll('section.field')].map((field) => ({
          name: field.querySelector('.file-label h1')?.getAttribute('title') ?? '',
          active: field.classList.contains('active'),
          width: Math.round(field.getBoundingClientRect().width)
        }))
      }))
    /** Wartet, bis die Felder diese Dateien zeigen und, bei mehreren, das Feld `active` aktiv ist. */
    async function expectFields(names, active) {
      let last
      await waitUntil(
        async () => {
          last = (await shown()).fields
          return (
            JSON.stringify(last.map(({ name }) => name)) === JSON.stringify(names) &&
            (active === undefined || last[active]?.active === true)
          )
        },
        { timeoutMsg: `Erwartet ${JSON.stringify(names)} mit Feld ${active} aktiv.` }
      ).catch((error) => {
        throw new Error(`${error.message} Zu sehen: ${JSON.stringify(last)}`)
      })
    }
    /** Was in `layouts.json` für die Umgebung steht. */
    const remembered = async () => {
      const stored = JSON.parse(await readFile(layoutsFile, 'utf8').catch(() => '{}'))
      return Object.entries(stored).find(([key]) => key !== 'version')?.[1]
    }
    const panesOf = (node) => (node.kind === 'pane' ? [node.content] : node.children.flatMap(panesOf))
    const near = (a, b) => Math.abs(a - b) <= 3

    async function openBeside(name, entry) {
      try {
        await menuOf(fileRow(name))
        await chooseInEntryMenu(entry)
      } finally {
        await restoreMenus()
      }
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
      await writeFile(join(project, note), 'notiz')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
      await rm(join(project, note), { force: true })
    })

    test('Teilen, Öffnen und Schließen ergeben je einen Eintrag; Zurück stellt drei Schritte mit ihrem aktiven Feld wieder her, Aktivieren, Teiler und Vergrößern zählen nicht', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expectFields(['README.md'])
      await openBeside(second, 'Rechts daneben öffnen')
      await expectFields(['README.md', second], 1)
      await openBeside(third, 'Darunter öffnen')
      await expectFields(['README.md', second, third], 2)
      // Kein Eintrag: das linke Feld aktivieren, den Teiler ziehen, vergrößern und wiederherstellen.
      await fields().nth(0).click()
      await expectFields(['README.md', second, third], 0)
      await find('[role="separator"][aria-label="Teiler zwischen den Feldern"][aria-orientation="vertical"]').focus()
      await keys(Key.ArrowRight, Key.ArrowRight)
      await goTo('maximize')
      await expect(restoreButton()).toBeVisible()
      await goTo('maximize')
      await expect(restoreButton()).not.toBeAttached()
      // Die Dateisuche öffnet die Notiz in einem neuen Feld neben dem aktiven (terminal/35),
      // rechts oder darunter; in Lesereihenfolge folgt sie so oder so dem README.
      await openInWorkspace(note)
      await expectFields(['README.md', note, second, third], 1)
      // Schließen: ✕ am Feld der zweiten Datei.
      await find(`section.field:has(.file-label h1[title="${second}"]) button[aria-label="Feld schließen"]`).click()
      await expectFields(['README.md', note, third], 1)
      // Zurück hebt das Vergrößern auf.
      await goTo('maximize')
      await expect(restoreButton()).toBeVisible()

      await backButton().click()
      await expectFields(['README.md', note, second, third], 1)
      await expect(restoreButton()).not.toBeAttached()
      await expect(askDialog()).not.toBeAttached()
      // Die wiederhergestellte Teilung beginnt mit gleichen Anteilen: Die Spalte des README ist so breit
      // wie die der zweiten Datei, ob die Notiz rechts daneben oder darunter kam.
      const { fields: restored } = await shown()
      expect(near(restored[0].width, restored[2].width)).toBe(true)
      await backButton().click()
      await expectFields(['README.md', second, third], 0)
      await backButton().click()
      await expectFields(['README.md', second], 1)
      // Was Zurück zeigt, ist die Anordnung des Fensters und wird so gemerkt.
      await waitUntil(
        async () => {
          const stored = await remembered()
          return (
            stored?.active === 1 &&
            JSON.stringify(panesOf(stored.root)) ===
              JSON.stringify([
                { kind: 'file', path: 'README.md' },
                { kind: 'file', path: second }
              ])
          )
        },
        { timeoutMsg: 'layouts.json hat die wiederhergestellte Anordnung nicht.' }
      )

      // Vor geht denselben Weg zurück.
      await expect(forwardButton()).toBeEnabled()
      await forwardButton().click()
      await expectFields(['README.md', second, third], 0)
      await forwardButton().click()
      await expectFields(['README.md', note, second, third], 1)
      await forwardButton().click()
      await expectFields(['README.md', note, third], 1)
      await expect(forwardButton()).toBeDisabled()
    })

    test('verliert beim Zurück und Vor keine Änderungen: Die Detailansicht lässt die Anordnung stehen, erst ✕ am Feld fragt', async () => {
      await openProject()
      await fileRow('README.md').click()
      await openBeside(note, 'Rechts daneben öffnen')
      await expectFields(['README.md', note], 1)
      await expect(editor()).toHaveValue('notiz')
      await inPage(() => {
        const field = document.querySelector('section.field.active textarea')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await keys(' neu')
      await expect(find('section.field.active .file-label .dirty')).toBeVisible()
      // Dieselbe Ansicht der Datei: Eine Marke an ihrem Element überlebt nur, wenn nichts neu lädt.
      await inPage(() => (document.querySelectorAll('section.field .file-preview')[1].dataset.e2e = 'gleich'))
      await openBeside(second, 'Darunter öffnen')
      await expectFields(['README.md', note, second], 2)

      // Die Notiz bleibt in ihrem Feld: keine Rückfrage, die Änderungen bleiben.
      await backButton().click()
      await expectFields(['README.md', note], 1)
      await expect(askDialog()).not.toBeAttached()
      await expect(editor()).toHaveValue('notiz neu')
      await expect(find('section.field:nth-of-type(2) .file-preview')).toHaveAttribute('data-e2e', 'gleich')

      // Der Eintrag davor ist README.md in der Detailansicht. Die Anordnung mit der Notiz bleibt
      // dahinter stehen (GLOSSARY.md, Detailansicht): Nichts verlässt ein Feld, also keine Rückfrage.
      const workspaceEditor = () => find('section.field:not(.detail) .file-preview [aria-label="Text der Datei"]')
      await backButton().click()
      await expect(find('.item-detail .file-preview h1')).toContainText('README', innerText)
      await expect(askDialog()).not.toBeAttached()
      await expect(workspaceEditor()).toHaveValue('notiz neu')
      await expect(forwardButton()).toBeEnabled()
      await forwardButton().click()
      await expectFields(['README.md', note], 1)
      await expect(askDialog()).not.toBeAttached()
      await expect(editor()).toHaveValue('notiz neu')
      await expect(find('section.field:nth-of-type(2) .file-preview')).toHaveAttribute('data-e2e', 'gleich')

      // Erst ✕ am Feld der Notiz nähme sie aus der Anordnung: Das fragt; „Abbrechen“ lässt alles stehen.
      const closeNote = () => find('section.field:nth-of-type(2) button[aria-label="Feld schließen"]').click()
      await closeNote()
      await expect(askDialog()).toContainText('ungespeicherte Änderungen', innerText)
      await find('button=Abbrechen', askDialog()).click()
      await expect(askDialog()).not.toBeAttached()
      await expectFields(['README.md', note], 1)
      await expect(editor()).toHaveValue('notiz neu')

      // „Verwerfen“: Das Feld geht, die Datei bleibt, wie sie war.
      await closeNote()
      await find('button=Verwerfen', askDialog()).click()
      await expectFields(['README.md'])
      expect(await readFile(join(project, note), 'utf8')).toBe('notiz')
    })

    test('eine Datei, die es nicht mehr gibt, fällt beim Wiederherstellen weg; ihr Nachbar bekommt den Platz', async () => {
      const gone = 'zurueck-weg.md'
      await writeFile(join(project, gone), 'weg')
      try {
        await openProject()
        await openInWorkspace('README.md')
        await openBeside(gone, 'Rechts daneben öffnen')
        await expectFields(['README.md', gone], 1)
        // Die dritte Datei kommt in ein neues Feld neben dem aktiven (terminal/35).
        await openInWorkspace(third)
        await expectFields(['README.md', gone, third], 2)
        await rm(join(project, gone), { force: true })
        await expect(fileRow(gone)).not.toBeAttached()

        await backButton().click()
        await expectFields(['README.md'])
        await expect(askDialog()).not.toBeAttached()
        const {
          area,
          fields: [only]
        } = await shown()
        expect(near(only.width, area)).toBe(true)
        // Der nächste Schritt zurück zeigt etwas anderes, nicht dieselbe Anordnung noch einmal.
        await backButton().click()
        await expect(find(`h2=${sessionTitles.active}`)).toBeVisible()
        // Vor führt wieder in die Anordnung, dann zur dritten Datei; die gelöschte fehlt auch dort.
        await forwardButton().click()
        await expectFields(['README.md'])
        await forwardButton().click()
        await expectFields(['README.md', third], 1)
      } finally {
        await rm(join(project, gone), { force: true })
      }
    })

    test('rollt der Hauptbereich, ist das aktive Feld nach dem Wiederherstellen im Bild', async () => {
      await openProject()
      await fileRow('README.md').click()
      // Leere Felder rechts, bis die Mindestbreite den Hauptbereich zum Rollen bringt.
      for (let more = 0; more < 8; more += 1) await goTo('splitRight')
      await waitUntil(
        () =>
          inPage(() => {
            const area = document.querySelector('.arrangement')
            return area.scrollWidth > area.clientWidth
          }),
        { timeoutMsg: 'Der Hauptbereich rollt nicht.' }
      )
      // Aktiv wird das erste leere Feld, gleich rechts neben dem README.
      const count = await inPage(() => document.querySelectorAll('section.field').length)
      for (let step = 0; step < count - 2; step += 1) await goTo('paneLeft')
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      const activeInView = () =>
        inPage(() => {
          const area = document.querySelector('.arrangement').getBoundingClientRect()
          const field = document.querySelector('section.field.active').getBoundingClientRect()
          return Math.min(field.right, area.right) - Math.max(field.left, area.left) >= Math.min(field.width, 200) - 1
        })
      const scrollAway = () =>
        inPage(() => {
          const area = document.querySelector('.arrangement')
          area.scrollTo(area.scrollWidth, 0)
        })
      // Die Datei füllt das leere aktive Feld (terminal/35): dieselbe ID, dieselbe Zahl der Felder.
      await openInWorkspace(second)
      await expect(find('section.field:nth-of-type(2) .file-label h1')).toHaveAttribute('title', second)
      await expect(fields()).toHaveCount(count)
      await scrollAway()
      await waitUntil(async () => !(await activeInView()), { timeoutMsg: 'Das aktive Feld rollt nicht aus dem Bild.' })

      await backButton().click()
      await expect(find(`section.field .file-label h1[title="${second}"]`)).not.toBeAttached()
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      await waitUntil(activeInView, { timeoutMsg: 'Das aktive Feld ist nach Zurück nicht im Bild.' })
      await scrollAway()
      await forwardButton().click()
      await expect(find('section.field:nth-of-type(2) .file-label h1')).toHaveAttribute('title', second)
      await waitUntil(activeInView, { timeoutMsg: 'Das aktive Feld ist nach Vor nicht im Bild.' })
    })
  })
})
