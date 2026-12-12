import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  Key,
  containing,
  expect,
  find,
  findAll,
  holdKey,
  inPage,
  innerText,
  keys,
  releaseKey,
  test,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, backToGrid, showFeatures } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import {
  agentsFile,
  card,
  closeDetails,
  details,
  dismiss,
  minimapDir,
  openCard,
  ticket,
  useBoardTickets,
  waitForFile
} from './support/workflow-board.mjs'

nordlicht(({ openProject }) => {
  test.describe('Workflow-Board (workflow-board/09)', () => {
    useBoardTickets()

    test('merkt sich „Danach gleich eine Session starten“ je Dialog und zeigt die gestartete Session (workflow-board/39, 53)', async () => {
      // Mit diesem Auftrag gelingt `claude --bg` in der nachgebauten Plattform ohne Rückfrage (tests/fakes/platform.ts).
      await mkdir(minimapDir, { recursive: true })
      await writeFile(join(minimapDir, 'workflow.json'), JSON.stringify({ version: 1, prompt: 'langsamer Start' }))
      await openProject()
      const settingsFile = join(await host.paths.userData(), 'settings.json')
      await showFeatures()
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()
      const ticketBox = () => find('input', find('label*=Session am Ticket starten', find('dialog[open]')))
      const openTicketDialog = async () => {
        await closeDetails()
        await find('button*=Neues Ticket', find('.board-page')).click()
        await expect(find('dialog[open] h1')).toHaveText('Neues Ticket', innerText)
      }
      const openBugDialog = async () => {
        await closeDetails()
        await find('.board-page .new-split .more').click()
        await find('button[role="menuitem"]*=Neuer Bug', find('.board-page')).click()
        await expect(find('dialog[open] h1')).toHaveText('Neuer Bug', innerText)
      }
      const setBox = async (on) => {
        if ((await ticketBox().isChecked()) !== on) await ticketBox().click()
        if (on) await expect(ticketBox()).toBeChecked()
        else await expect(ticketBox()).not.toBeChecked()
      }

      // „Neues Ticket“ mit Session: Die Session kommt ins Vollbild, Zurück führt ins Board mit dem Ticket (workflow-board/53).
      await openTicketDialog()
      await setBox(true)
      await find('dialog[open] input[type="text"]').fill('Direkt')
      // Der Pfeil öffnet die Auswahl über dem Dialog; Esc führt zurück in „Neues Ticket“ (session-templates/05).
      await find('button[aria-label="Vorlage wählen …"]', find('dialog[open]')).click()
      await expect(find('dialog.template-picker')).toBeVisible()
      await expect(find('dialog.template-picker')).toContainText('Für das neue Ticket', innerText)
      await expect(find('dialog.template-picker textarea')).toHaveValue(containing('langsamer Start'))
      await keys(Key.Escape)
      await expect(find('dialog.template-picker')).not.toBeAttached()
      await expect(find('dialog[open] h1')).toHaveText('Neues Ticket', innerText)
      await expect(find('dialog[open] input[type="text"]')).toHaveValue('Direkt')
      await find('button*=Anlegen + Ticket bearbeiten', find('dialog[open]')).click()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await expect(find('h1=Alpha')).not.toBeVisible()
      await waitForFile(
        ticket('04-direkt.md'),
        (text) => text.includes('sessions: ["00000000-0000-4000-8000-000000000009"]'),
        'Die Session hängt nicht am Ticket.'
      )
      await expect(find('.bar .ticket-link')).toContainText('#04', innerText)
      await backToGrid()
      await expect(find('h1=Alpha')).toBeVisible()
      await expect(find('h2', details())).toHaveText('#04 Direkt', innerText)
      await expect(find('.state.session', card('04'))).toBeVisible()
      // Neue Tickets stehen ohne `stage` in der Spalte von needs-triage (workflow-board/44).
      expect(await readFile(ticket('04-direkt.md'), 'utf8')).not.toContain('stage:')
      await expect(find('.ticket-id=#04', find('section.column*=Eingang'))).toBeVisible()
      await waitForFile(
        settingsFile,
        (text) => JSON.parse(text).workflowTicketSession === true,
        'Die Wahl fehlt in settings.json'
      )

      // Gemerkt: Der nächste Dialog beginnt mit der Wahl. Abbrechen merkt nichts.
      await openTicketDialog()
      await expect(ticketBox()).toBeChecked()
      await ticketBox().click()
      await dismiss()
      await openTicketDialog()
      await expect(ticketBox()).toBeChecked()
      // Ohne Session angelegt: ab jetzt abgewählt.
      await setBox(false)
      await find('dialog[open] input[type="text"]').fill('Ohne')
      await find('button*=Ticket anlegen', find('dialog[open]')).click()
      await expect(find('h2', details())).toHaveText('#05 Ohne', innerText)
      await waitForFile(
        settingsFile,
        (text) => JSON.parse(text).workflowTicketSession === false,
        'Die neue Wahl fehlt in settings.json'
      )
      await openTicketDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()

      // „Neuer Bug“ merkt sich seine Wahl getrennt.
      await openBugDialog()
      const bugBefore = await ticketBox().isChecked()
      await setBox(!bugBefore)
      await dismiss()
      await openBugDialog()
      await setBox(false)
      await find('dialog[open] input[type="text"]').fill('Bug ohne Session')
      await find('textarea', find('label*=Was passiert', find('dialog[open]'))).fill('Etwas.')
      await find('button*=Bug anlegen', find('dialog[open]')).click()
      await expect(find('h2', details())).toHaveText('#06 Bug ohne Session', innerText)
      await waitForFile(
        settingsFile,
        (text) => JSON.parse(text).workflowBugSession === false,
        'Die Wahl für Bugs fehlt in settings.json'
      )
      // Ticket wieder an: Der Bug bleibt aus.
      await openTicketDialog()
      await setBox(true)
      await find('dialog[open] input[type="text"]').fill('Sieben')
      // Ohne Start: Der Haken zählt erst beim Anlegen. Hier bleibt es bei der Wahl, gemerkt wird sie trotzdem nicht.
      await dismiss()
      await openBugDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()
      await openTicketDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()
      const settings = JSON.parse(await readFile(settingsFile, 'utf8'))
      expect([settings.workflowTicketSession, settings.workflowBugSession]).toEqual([false, false])
    })

    test('füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor (session-templates/07)', async () => {
      await openProject()
      // Esc in der Auswahl ist verbraucht: Wer im Fenster danach auf Esc hört (etwa der Filter des Rasters), lässt es.
      await inPage(() => {
        window.minimapEscapes = []
        window.minimapEscapeSpy = (event) => {
          if (event.key === 'Escape') window.minimapEscapes.push(event.defaultPrevented)
        }
        window.addEventListener('keydown', window.minimapEscapeSpy)
      })
      try {
        const arrow = find('.new-card .new-template button.arrow')
        const picker = find('dialog.template-picker')
        const form = find('dialog.new-session-dialog')
        await arrow.click()
        await expect(find('h1', picker)).toHaveText('Neue Session mit Vorlage', innerText)
        // Der Pfeil liegt über der Fläche von „Neue Session“: Er startet keine Session.
        await expect(find('.start-steps')).not.toBeAttached()
        // Die Vorgaben für „Session ohne Feature“, keine davon ist Standard.
        expect((await findAll('.option-name', picker).allInnerTexts()).map((name) => name.trim())).toEqual([
          'Grilling ohne Ticket',
          'Idee zu Feature',
          'Recherche ohne Ticket',
          'Worktree vorbereiten'
        ])
        await expect(find('.chip.standard', picker)).not.toBeAttached()
        await expect(find('textarea', picker)).toHaveValue(/^\/grilling\n\n/)
        await keys(Key.Escape)
        await expect(picker).not.toBeAttached()
        expect(await inPage(() => window.minimapEscapes)).toEqual([true])
        await expect(arrow).toBeFocused()
        await expect(form).not.toBeAttached()

        // „Weiter“ öffnet „Neue Session“ mit dem (geänderten) Prompt; Ordner und Modell bleiben wählbar.
        await arrow.click()
        await find('label*=Worktree vorbereiten', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing('Bereite diesen Ordner für die Arbeit vor.'))
        await find('textarea', picker).fill('Bereite den Worktree vor, dann warte.')
        await find('button*=Weiter', picker).click()
        await expect(picker).not.toBeAttached()
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue('Bereite den Worktree vor, dann warte.')
        await expect(find('.ticket-preset', form)).not.toBeAttached()
        await expect(find('.caption=Startordner', form)).toBeVisible()
        await expect(form.getByRole('combobox', { name: 'Modell', exact: true })).toBeVisible()
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()

        // Der Knopf daneben öffnet den Dialog wie bisher mit leerem Prompt.
        await find('button.new-options').click()
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue('')
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()
      } finally {
        await inPage(() => window.removeEventListener('keydown', window.minimapEscapeSpy))
      }
    })

    test('öffnet über „Mit Optionen…“ den Dialog mit Ticket-Block und fragt vor einem Start bei laufender Session (session-templates/11)', async () => {
      // *frei* gilt erst nach fünf Sekunden; dazu zwei Starts.
      test.setTimeout(120_000)
      const agents = await readFile(agentsFile, 'utf8')
      const zwei = ticket('02-zwei.md')
      try {
        await openProject()
        await showFeatures()
        await find('button.feature-row*=Alpha').click()
        await expect(find('h1=Alpha')).toBeVisible()
        const before = await readFile(zwei, 'utf8')

        // Im Auswahldialog neben „Session starten“ ein sichtbarer zweiter Knopf; der geänderte Prompt geht mit.
        await find('button[aria-label="Vorlage wählen …"]', card('02')).click()
        const picker = find('dialog.template-picker')
        await expect(picker).toBeVisible()
        await expect(find('button[type="submit"]', picker)).toContainText('Session starten', innerText)
        await find('textarea', picker).fill('Eigener Auftrag für #02')
        await find('button=Mit Optionen…', picker).click()
        await expect(find('dialog.template-picker')).not.toBeAttached()
        const form = find('dialog.new-session-dialog')
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue('Eigener Auftrag für #02')
        // Der Ticket-Block wie früher: Ticket, Wechsel in die Zielspalte der Vorlage, Ordner und Optionen wählbar.
        await expect(find('.ticket-path', form)).toContainText('.scratch/alpha/issues/02-zwei.md', innerText)
        await expect(find('.move-ticket', form)).toContainText('Bauen', innerText)
        await expect(find('.move-ticket input', form)).toBeChecked()
        await expect(find('.linked-notice', form)).not.toBeAttached()
        await expect(find('button.options-summary', form)).toBeVisible()
        await keys(Key.Escape)
        await expect(find('dialog.new-session-dialog')).not.toBeAttached()
        expect(await readFile(zwei, 'utf8')).toBe(before)

        // Alt+Klick auf den Start überspringt die Auswahl: derselbe Dialog mit der Standard-Vorlage; der Tooltip sagt es.
        await expect(find('button.main', card('02'))).toHaveAttribute('title', containing('Alt+Klick: mit Optionen'))
        await holdKey(Key.Alt)
        try {
          await find('button.main', card('02')).click()
        } finally {
          await releaseKey(Key.Alt)
        }
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue(containing('.scratch/alpha/issues/02-zwei.md'))
        await expect(find('.move-ticket input', form)).toBeChecked()
        await keys(Key.Escape)
        await expect(find('dialog.new-session-dialog')).not.toBeAttached()
        expect(await readFile(zwei, 'utf8')).toBe(before)

        // Eine laufende Session am Ticket: im Hintergrund, nach fünf Sekunden *frei*. Die Karte bietet Öffnen und Start.
        const live = {
          sessionId: '00000000-0000-4000-8000-000000000003',
          id: 'rueckfrage11',
          kind: 'background',
          status: 'idle',
          cwd: project,
          startedAt: Date.now()
        }
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), live]))
        await writeFile(
          zwei,
          `---
sessions: ["${live.sessionId}"]
---
${before}`
        )
        await expect(find('.state.session', card('02'))).toContainText('frei', { ...innerText, timeout: 20_000 })
        const linked = await readFile(zwei, 'utf8')
        const question = find('dialog[open]')

        // Ein Klick auf den Start fragt erst; „Abbrechen“ tut nichts und gibt den Fokus zurück.
        await find('button.main', card('02')).click()
        await expect(find('h1', question)).toHaveText('#02 hat schon eine laufende Session', innerText)
        await expect(find('button*=Zur Session wechseln', question)).toBeFocused()
        await expect(find('button*=Trotzdem neue starten', question)).toBeVisible()
        await find('button*=Abbrechen', question).click()
        await expect(find('dialog[open]')).not.toBeAttached()
        await expect(find('button.main', card('02'))).toBeFocused()
        expect(await readFile(zwei, 'utf8')).toBe(linked)

        // Dasselbe in den Details; Esc bricht ab.
        await openCard('02')
        await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
        await find('button.main', find('footer', details())).click()
        await expect(find('h1', question)).toHaveText('#02 hat schon eine laufende Session', innerText)
        await keys(Key.Escape)
        await expect(find('dialog[open]')).not.toBeAttached()
        expect(await readFile(zwei, 'utf8')).toBe(linked)

        // „Zur Session wechseln“ öffnet die laufende Session.
        await find('button.main', find('footer', details())).click()
        await find('button*=Zur Session wechseln', question).click()
        await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        // Zurück (Strg+Umschalt+G) führt ins Board, aus dem die Session kam, nicht ins Raster (workflow-board/38).
        await backToGrid()
        await expect(find('h1=Alpha')).toBeVisible()
        await expect(find('h1=Sessions')).not.toBeVisible()

        // „Trotzdem neue starten“ startet eine zweite Session am Ticket.
        await closeDetails()
        await find('button.main', card('02')).click()
        await find('button*=Trotzdem neue starten', question).click()
        await expect(find('.start-terminal')).toBeVisible()
        // Die nachgebaute CLI fragt nach dem Vertrauen: Nein. So bleibt das Ticket, wie es ist.
        await waitUntil(async () =>
          (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
            'Vertraust du diesem Ordner?'
          )
        )
        await keys('n')
        await expect(find('.start-steps li.failed')).toBeVisible()
        expect(await readFile(zwei, 'utf8')).toBe(linked)
      } finally {
        await writeFile(agentsFile, agents)
      }
    })
  })
})
