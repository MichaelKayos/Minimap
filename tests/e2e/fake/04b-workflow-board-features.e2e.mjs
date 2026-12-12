import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  Key,
  containing,
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  backToGrid,
  showFeatures,
  startTitle,
  lockTicket,
  expectWindows,
  showStartPage
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import {
  agentsFile,
  backToFeatures,
  card,
  closeDetails,
  details,
  scratch,
  ticket,
  useBoardTickets,
  waitForFile
} from './support/workflow-board.mjs'

nordlicht(({ openProject, start }) => {
  test.describe('Workflow-Board (workflow-board/09)', () => {
    useBoardTickets()

    test('legt Feature und Ticket an, startet daraus eine Session und springt zwischen beiden', async () => {
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await showFeatures()
        await find('button*=Neues Feature').click()
        await find('dialog[open] input').fill('Beta Ändern')
        await expect(find('#feature-result')).toHaveText('.scratch/beta-aendern/spec.md · issues/', innerText)
        // Mit dem Haken „Gleich eine Session starten“ nennt der Knopf die Standard-Vorlage (session-templates/05).
        await find('button*=Anlegen + Feature klären', find('dialog[open]')).click()
        // Erst entstehen die Dateien samt Ticket „Erstes Konzept“, dann startet gleich eine Session daran.
        await expect(find('.start-terminal')).toBeVisible()
        expect(await readFile(join(scratch, 'beta-aendern', 'spec.md'), 'utf8')).toContain('title: "Beta Ändern"')
        const concept = join(scratch, 'beta-aendern', 'issues', '01-erstes-konzept.md')
        expect(await readFile(concept, 'utf8')).toContain('# 01: Erstes Konzept')
        await waitUntil(async () =>
          (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
            'Vertraust du diesem Ordner?'
          )
        )
        await keys('j')
        await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        // Die Session hängt am Ticket. Es ist needs-triage und bleibt darum in seiner Spalte (workflow-board/32).
        await waitForFile(
          concept,
          (text) => /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:'),
          'Session fehlt am Ticket „Erstes Konzept“'
        )
        await expect(find('.bar .ticket-link')).toContainText('#01', innerText)
        await backToGrid()
        await expect(find('h1=Beta Ändern')).toBeVisible()
        await expect(find('.ticket-id=#01', find('section.column*=Eingang'))).toBeVisible()
        // Die nachgebaute CLI gibt jedem Start dieselbe ID: Für den Start aus dem Ticket weiter unten fällt diese Session weg.
        await writeFile(agentsFile, agents)

        // Suche in der Übersicht; Enter öffnet den ersten Treffer, die Suche bleibt beim Zurückgehen.
        await backToFeatures()
        const featureSearch = find('input[aria-label="Features suchen"]')
        await featureSearch.click()
        await keys('beta')
        await expect(find('#feature-list-heading')).toHaveText('1 von 2 Features', innerText)
        await expect(find('button.feature-row*=Alpha')).not.toBeAttached()
        await keys(Key.Enter)
        await expect(find('h1=Beta Ändern')).toBeVisible()
        await backToFeatures()
        await expect(featureSearch).toHaveValue('beta')
        await featureSearch.click()
        await keys(Key.End, Key.Backspace, Key.Backspace, Key.Backspace, Key.Backspace, 'x', 'y', 'z')
        await expect(find('.features .empty')).toHaveText('Kein Feature passt zu „xyz“.', innerText)
        await keys(Key.Backspace, Key.Backspace, Key.Backspace)
        // Ohne Suche steht die Zahl nur für Screenreader da: darum über den Inhalt.
        await waitUntil(
          () => inPage(() => document.querySelector('#feature-list-heading').textContent.trim() === '2 Features'),
          { timeoutMsg: 'Die Übersicht zählt nicht 2 Features.' }
        )

        // Namenskollision: Vorhandenes bleibt.
        await find('button*=Neues Feature').click()
        await find('dialog[open] input').fill('Alpha')
        await find('button[type="submit"]', find('dialog[open]')).click()
        await expect(find('dialog[open] .error')).toContainText('existiert bereits', innerText)
        // Mit Eingaben fragt Esc erst nach.
        await keys(Key.Escape)
        await find('button=Verwerfen', find('dialog[open]')).click()
        await expect(find('dialog[open]')).not.toBeAttached()
        expect(await readFile(join(scratch, 'alpha', 'spec.md'), 'utf8')).toBe(
          '---\ndescription: "Erstes Feature."\n---\n# Alpha\n'
        )

        await find('button.feature-row*=Alpha').click()
        await find('button*=Neues Ticket').click()
        await find('dialog[open] input').fill('Vier')
        await find('dialog[open] textarea').fill('Neu aus dem Board.')
        await find('button*=Anlegen + Ticket bearbeiten', find('dialog[open]')).click()
        // Erst entsteht die Datei, dann startet gleich eine Session am Ticket.
        await expect(find('.start-terminal')).toBeVisible()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).toContain('**Status:** needs-triage')
        // Die nachgebaute CLI fragt nach dem Vertrauen: Nein. Ein abgelehnter Start lässt das Ticket, wie es ist.
        await waitUntil(async () =>
          (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
            'Vertraust du diesem Ordner?'
          )
        )
        await keys('n')
        await expect(find('.start-steps li.failed')).toBeVisible()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('sessions:')

        // Bestätigt, aber der Ticket-Ordner ist schreibgeschützt: Die Session läuft,
        // die Verknüpfung scheitert und lässt sich wiederholen.
        const unlock = await lockTicket(ticket('04-vier.md'))
        try {
          await find('button=In Minimap bestätigen').click()
          await waitUntil(async () =>
            (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
              'Vertraust du diesem Ordner?'
            )
          )
          await keys('j')
          await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
          await expect(find('.window-notice')).toContainText('Verknüpfung mit dem Ticket ist gescheitert', innerText)
          expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('sessions:')
        } finally {
          await unlock()
        }
        await backToGrid()
        await expect(find('h2', details())).toHaveText('#04 Vier', innerText)
        await find('button=Erneut verknüpfen', details()).click()
        // Das Ticket bekommt die Session-ID. Es steht noch in der Triage und bleibt darum im Eingang.
        await waitForFile(
          ticket('04-vier.md'),
          (text) => /sessions: \["[^"]+"\]/.test(text),
          'Session-ID fehlt am Ticket'
        )
        expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('stage:')
        await expect(find('.ticket-id=#04', find('section.column*=Eingang'))).toBeVisible()

        // Der Start heißt nach der Standard-Vorlage (session-templates/05). Der Pfeil zeigt die Vorlagen und den
        // gefüllten Prompt nach der Phase, hier Triage; Abbrechen ändert nichts.
        const linkedText = await readFile(ticket('04-vier.md'), 'utf8')
        await expect(find('button.main', find('footer', details()))).toContainText('Ticket bearbeiten', innerText)
        await find('button[aria-label="Vorlage wählen …"]', find('footer', details())).click()
        const form = find('dialog.template-picker')
        await expect(find('h1', form)).toHaveText('Session mit Vorlage starten', innerText)
        await expect(form).toContainText('Standard', innerText)
        await expect(find('input[type="radio"]:checked', form)).toBeFocused()
        await expect(find('textarea', form)).toHaveValue(containing('.scratch/alpha/issues/04-vier.md'))
        await expect(find('textarea', form)).toHaveValue(containing('.scratch/alpha/spec.md'))
        // Triagieren statt umsetzen, und ohne Wechsel in „Bauen“.
        await expect(find('textarea', form)).toHaveValue(containing('Triagiere das Ticket'))
        await expect(find('textarea', form)).not.toHaveValue(containing('Setze das Ticket um'))
        await expect(form).toContainText('Das Ticket bleibt in seiner Spalte.', innerText)
        await keys(Key.Escape)
        await expect(find('dialog.template-picker')).not.toBeAttached()
        await expect(find('button[aria-label="Vorlage wählen …"]', find('footer', details()))).toBeFocused()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).toBe(linkedText)

        // Vom Ticket zur Session und zurück.
        await find('.sessions button', details()).click()
        await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        await expect(find('.bar .ticket-link')).toContainText('#04', innerText)
        // Wohin „Zurück“ aus dieser Session führt (ins Board Alpha, workflow-board/38), prüft der Fall zu „Mit Optionen…“.
        await find('.bar .ticket-link').click()
        await expect(find('h2', details())).toHaveText('#04 Vier', innerText)
        await expect(find('.sessions button', details())).toBeVisible()

        // Der Haken im Dialog folgt der Einstellung und gilt je Ticket: abgewählt keine Session.
        await closeDetails()
        await find('button*=Neues Ticket', find('.board-page')).click()
        const startBox = find('input', find('label*=Session am Ticket starten', find('dialog[open]')))
        await expect(startBox).toBeChecked()
        await startBox.click()
        await find('dialog[open] input[type="text"]').fill('Elf')
        await find('button*=Ticket anlegen', find('dialog[open]')).click()
        await expect(find('h2', details())).toHaveText('#05 Elf', innerText)
        await expect(find('.start-terminal')).not.toBeAttached()
        expect(await readFile(ticket('05-elf.md'), 'utf8')).not.toContain('sessions:')

        // „Neuer Bug“: Typ Bug, die Angaben als Abschnitte, Kriterien für die Behebung, rot markiert auf der Karte.
        await closeDetails()
        await find('.board-page .new-split .more').click()
        await find('button[role="menuitem"]*=Neuer Bug', find('.board-page')).click()
        const bugForm = find('dialog[open]')
        await expect(find('h1', bugForm)).toHaveText('Neuer Bug', innerText)
        await expect(find('select', bugForm)).not.toBeAttached()
        // Ohne Session: Das Häkchen beginnt mit der letzten Wahl dieses Dialogs (workflow-board/39), darum erst nachsehen.
        const bugStart = find('input', find('label*=Session am Ticket starten', bugForm))
        if (await bugStart.isChecked()) await bugStart.click()
        await expect(bugStart).not.toBeChecked()
        await find('input[type="text"]', bugForm).fill('Absturz')
        // Ohne „Was passiert“ geht es nicht; Erwartet und Schritte sind optional.
        await expect(find('button*=Bug anlegen', bugForm)).toBeDisabled()
        await find('textarea', find('label*=Was passiert', bugForm)).fill('Die App stürzt ab.')
        await expect(find('button*=Bug anlegen', bugForm)).toBeEnabled()
        await find('textarea', find('label*=Was passieren sollte', bugForm)).fill('Die Datei öffnet sich.')
        await find('textarea', find('label*=Schritte zum Nachstellen', bugForm)).fill('1. Datei öffnen')
        await find('button*=Bug anlegen', bugForm).click()
        await expect(find('h2', details())).toHaveText('#06 Absturz', innerText)
        await expect(find('.start-terminal')).not.toBeAttached()
        const bugText = await readFile(ticket('06-absturz.md'), 'utf8')
        expect(bugText).toContain('**Type:** bug')
        expect(bugText).toContain('**What to build:** Die App stürzt ab.')
        expect(bugText).toContain(
          '## Was passiert\n\nDie App stürzt ab.\n\n## Was passieren sollte\n\nDie Datei öffnet sich.\n\n## Schritte zum Nachstellen\n\n1. Datei öffnen\n'
        )
        expect(bugText).toContain('- [ ] Ein Test stellt den Fehler nach')
        await expect(find('.kind.bug', card('06'))).toHaveText('Bug', innerText)
        await closeDetails()
        await find('button*=Liste', find('.layout')).click()
        // Unter 800 px Breite blendet die Liste die Spalte Typ aus (CI-Bildschirme): den Inhalt prüfen, nicht die Sichtbarkeit.
        await expect(find('.kind.bug', find('.ticket-list'))).toBeAttached()
        expect(await find('.kind.bug', find('.ticket-list')).evaluate((node) => node.textContent)).toContain('Bug')
        await find('button*=Board', find('.layout')).click()
        // Im Dialog „Neues Ticket“ gibt es den Typ Bug nicht: Dafür ist der eigene Knopf da.
        await closeDetails()
        await find('button*=Neues Ticket', find('.board-page')).click()
        await expect(find('option[value="bug"]', find('dialog[open] select'))).not.toBeAttached()
        await keys(Key.Escape)
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    test('speichert Basisordner und Spalten je Umgebung und liest nach dem Wiederöffnen vom neuen Ort', async () => {
      await mkdir(join(project, 'docs', 'features', 'gamma', 'issues'), { recursive: true })
      await writeFile(
        join(project, 'docs', 'features', 'gamma', 'issues', '01-g.md'),
        '# 01: G\n\n**Status:** claimed\n'
      )
      try {
        await openProject()
        await showFeatures()
        await find('button*=Workflow konfigurieren').click()
        // Die Abschlussspalte bleibt: Ihr Knopf zum Entfernen ist per Tab erreichbar und nennt den Grund (workflow-board/29).
        const closedRow = find(
          '//dialog[@open]//li[contains(@class, "column-row")][.//input[@aria-label="Name der Spalte 6"]]'
        )
        await expect(closedRow).toContainText('Abschlussspalte', innerText)
        await find('input[aria-label="Name der Spalte 6"]', closedRow).click()
        await waitUntil(
          async () => {
            await keys(Key.Tab)
            return inPage(() => document.activeElement?.classList.contains('remove') ?? false)
          },
          { timeout: 3000, interval: 50, timeoutMsg: 'Tab erreicht den Knopf zum Entfernen nicht.' }
        )
        expect(await inPage(() => document.activeElement.closest('li').querySelector('input').value)).toBe(
          'Geschlossen'
        )
        await expect(find('button.remove', closedRow)).toHaveAttribute('aria-disabled', 'true')
        await expect(find('button.remove', closedRow)).toHaveAttribute('aria-label', containing('bleibt'))
        await keys(Key.Enter)
        await expect(findAll('dialog[open] li.column-row')).toHaveCount(6)
        const root = find('dialog[open] input')
        await root.fill('../außen')
        await expect(find('#workflow-root-state')).toContainText('ungültig', innerText)
        await root.fill('docs/fehlt')
        await expect(find('#workflow-root-state')).toContainText('gibt es nicht', innerText)
        // Einen fehlenden Ordner legt „Neues Feature“ an: Speichern geht trotzdem.
        await expect(find('button*=Speichern', find('dialog[open]'))).toBeEnabled()
        await root.fill('docs/features')
        await expect(find('#workflow-root-state')).toContainText('Ordner gefunden.', innerText)
        await find('input[aria-label="Name der Spalte 4"]').fill('Umsetzen')
        // Ohne Sessions: „Neues Feature“ und „Neues Ticket“ legen nur Dateien an.
        await find('label*=„Neues Feature“ gleich', find('dialog[open]')).click()
        await find('label*=„Neues Ticket“ gleich', find('dialog[open]')).click()
        // Die erste Nachricht steht in den Vorlagen (session-templates/06): Der Reiter „Workflow“ hat kein Prompt-Feld mehr.
        expect(await inPage(() => document.querySelectorAll('#workflow-panel-workflow textarea').length)).toBe(0)
        await find('button*=Speichern', find('dialog[open]')).click()
        await expect(find('button.feature-row*=Gamma')).toBeVisible()
        await find('button*=Neues Feature').click()
        await find('dialog[open] input').fill('Delta')
        await find('button*=Feature anlegen', find('dialog[open]')).click()
        await expect(find('h1=Delta')).toBeVisible()
        await expect(find('.start-terminal')).not.toBeAttached()
        expect(await readdir(join(project, 'docs', 'features', 'delta', 'issues'))).toEqual([])
        await find('button*=Neues Ticket').click()
        await expect(find('input', find('label*=Session am Ticket starten', find('dialog[open]')))).not.toBeChecked()
        await find('dialog[open] input').fill('Eins')
        await find('button*=Ticket anlegen', find('dialog[open]')).click()
        await expect(find('aside.ticket-details h2')).toHaveText('#01 Eins', innerText)
        await expect(find('.start-terminal')).not.toBeAttached()
        expect(
          await readFile(join(project, 'docs', 'features', 'delta', 'issues', '01-eins.md'), 'utf8')
        ).not.toContain('sessions:')
        await backToFeatures()

        // Erst auf die Startseite wechseln, dann das Projektfenster schließen: Der Treiber
        // braucht ein offenes Fenster, sonst fehlt ihm der Kontext (Windows in CI).
        start.window = await showStartPage()
        await host.window.closeAllExcept(startTitle)
        await expectWindows(startTitle)
        await openProject()
        await showFeatures()
        await find('button.feature-row*=Gamma').click()
        await expect(find('.ticket-id=#01', find('section.column*=Umsetzen'))).toBeVisible()
      } finally {
        // Zurücksetzen für die anderen Fälle.
        await rm(join(e2eRoot, 'profile', 'workflow.json'), { force: true })
      }
    })
  })
})
