import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  Key,
  containing,
  exists,
  expect,
  find,
  findAll,
  holdKey,
  inPage,
  innerText,
  keys,
  pause,
  releaseKey,
  test,
  textOf,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  explorerRow,
  backToGrid,
  showFeatures,
  startTitle,
  lockTicket,
  expectWindows,
  showStartPage,
  capture
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject, start }) => {
  test.describe('Workflow-Board (workflow-board/09)', () => {
    const scratch = join(project, '.scratch')
    // Die geteilte Workflow-Konfiguration liegt in `.minimap/`, unabhängig vom Basisordner.
    const minimapDir = join(project, '.minimap')
    const ticket = (name) => join(scratch, 'alpha', 'issues', name)
    const agentsFile = join(e2eRoot, 'agents.json')
    const card = (number) =>
      find(`//article[contains(@class, "card")][.//span[@class="ticket-id" and normalize-space(.)="#${number}"]]`)
    const details = () => find('aside.ticket-details')
    /**
     * Wechselt per Tastatur zu einem Ticket. Ein Klick träfe bei schmalem Fenster
     * (CI) die offenen Details, die über dem Board liegen.
     */
    const openCard = async (number) => {
      const title = find('.card-title', card(number))
      await title.evaluate((element) => element.focus())
      await keys(Key.Enter)
    }
    /**
     * In einem schmalen Fenster (Windows in CI) liegen offene Ticket-Details
     * über dem Board: vor Klicks ins Board erst schließen.
     */
    const closeDetails = async () => {
      const close = find('aside.ticket-details button[aria-label="Details ausblenden (Esc)"]')
      if (await exists(close)) {
        await close.click()
        await expect(find('aside.ticket-details')).not.toBeAttached()
      }
    }
    /** Zurück zur Feature-Übersicht. */
    const backToFeatures = async () => {
      await closeDetails()
      await find('.board-page button.back').click()
    }
    const waitForFile = (path, check, timeoutMsg) =>
      waitUntil(async () => check(await readFile(path, 'utf8').catch(() => '')), { timeoutMsg })
    /** Esc; mit Eingaben fragt der Dialog erst nach. */
    const dismiss = async () => {
      await keys(Key.Escape)
      await pause(200)
      const discard = find('//dialog[@open]//button[normalize-space(.)="Verwerfen"]')
      if (await exists(discard)) await discard.click()
      await expect(find('dialog[open]')).not.toBeAttached()
    }

    test.beforeEach(async () => {
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      await mkdir(join(scratch, 'alpha', 'issues'), { recursive: true })
      // Alte Tracker-Dateien ohne Frontmatter, wie im Repo.
      // Die Beschreibung eines Features steht nur im Frontmatter.
      await writeFile(join(scratch, 'alpha', 'spec.md'), '---\ndescription: "Erstes Feature."\n---\n# Alpha\n')
      await writeFile(
        ticket('01-eins.md'),
        '# 01: Eins\n\n**What to build:** Grundlage.\n\n**Status:** resolved\n\n- [x] fertig\n'
      )
      await writeFile(
        ticket('02-zwei.md'),
        '# 02: Zwei\n\n**What to build:** Baut auf Eins auf.\n\n**Blocked by:** 01\n\n' +
          '**Status:** ready-for-agent — mit Kommentar\n\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n'
      )
      // Ein langer Titel mit einem langen Wort für die Prüfung im schmalen Fenster.
      await writeFile(
        ticket('03-drei.md'),
        '# 03: Drei mit einem langen Titel und der ' +
          'Donaudampfschifffahrtsgesellschaftskapitänsmützenhalterungsvorschrift\n\n' +
          // Eine lange Beschreibung: In der Liste darf sie die Tabelle nicht verbreitern (workflow-board/46).
          `**What to build:** ${'Eine Beschreibung, die über viele Zeilen ginge, wenn sie nicht umbräche. '.repeat(6)}\n\n` +
          '**Blocked by:** 09\n\n**Status:** needs-info\n'
      )
    })

    test.afterAll(async () => {
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      await rm(join(project, 'docs', 'features'), { recursive: true, force: true })
    })

    test('liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen', async () => {
      await openProject()
      await showFeatures()
      const row = find('button.feature-row*=Alpha')
      await expect(row).toContainText('.scratch/alpha/', innerText)
      await expect(row).toContainText('Erstes Feature.', innerText)
      await expect(row).toContainText('2 offen', innerText)
      await expect(row).toContainText('1 blockiert', innerText)
      await expect(row).toContainText('1 geschlossen', innerText)
      await capture('workflow-features')
      await row.click()

      await expect(find('h1=Alpha')).toBeVisible()
      await expect(find('.ticket-id=#02', find('section.column*=Bereit'))).toBeVisible()
      // Die Nummer des Blockers ist ein eigenes Element (ein Knopf, wenn es das Ticket gibt).
      await expect(find('.state.blocked', card('03'))).toHaveText(/^Blockiert ·\s+#09$/, innerText)
      await find('main input[type="search"]').fill('zwei')
      await expect(find('.result-count')).toHaveText('1 von 3 Tickets', innerText)
      // Leeren per Tastatur: `clearValue` löst kein `input` aus.
      await find('main input[type="search"]').click()
      await keys(Key.End, Key.Backspace, Key.Backspace, Key.Backspace, Key.Backspace)
      await expect(find('.result-count')).toHaveText('3 von 3 Tickets', innerText)
      const toggleTop = () =>
        inPage(() => Math.round(document.querySelector('.filters .toggle').getBoundingClientRect().top))
      const top = await toggleTop()
      await find('label*=Nur offene').click()
      await expect(card('01')).not.toBeAttached()
      // Ohne Geschlossene keine geschlossene Spalte; der Zähler sagt, was fehlt.
      await expect(find('section.column*=Geschlossen')).not.toBeAttached()
      await expect(find('.result-count')).toHaveText('2 von 3 Tickets · 1 geschlossen ausgeblendet', innerText)
      // Der Schalter bleibt, wo er war, auch wenn der Zähler länger wird.
      expect(await toggleTop()).toBe(top)
      // Gemerkt in den Einstellungen des Nutzers und in jedem Board gleich.
      const settingsFile = join(await host.paths.userData(), 'settings.json')
      await waitForFile(
        settingsFile,
        (text) => text.includes('"workflowOpenOnly"') && JSON.parse(text).workflowOpenOnly === true,
        '„Nur offene“ fehlt in settings.json'
      )
      await mkdir(join(scratch, 'gamma', 'issues'), { recursive: true })
      await writeFile(join(scratch, 'gamma', 'spec.md'), '---\ndescription: "Zweites Feature."\n---\n# Gamma\n')
      // Ohne Tickets zeigt ein Board keine Filter: Gamma bekommt eins.
      await writeFile(join(scratch, 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** ready-for-agent\n')
      await backToFeatures()
      await find('button.feature-row*=Gamma').click()
      await expect(find('h1=Gamma')).toBeVisible()
      await expect(find('input', find('label*=Nur offene'))).toBeChecked()
      await backToFeatures()
      await find('button.feature-row*=Alpha').click()
      await expect(find('.result-count')).toHaveText('2 von 3 Tickets · 1 geschlossen ausgeblendet', innerText)
      // Dasselbe per Tastatur: Tab von der Suche zum Filter, Leertaste schaltet.
      await find('main input[type="search"]').click()
      await keys(Key.Tab)
      await expect(find('input', find('label*=Nur offene'))).toBeFocused()
      await keys(Key.Space)
      await expect(card('01')).toBeAttached()
      await expect(find('section.column*=Geschlossen')).toBeAttached()
      await expect(find('.result-count')).toHaveText('3 von 3 Tickets', innerText)
      await waitForFile(
        settingsFile,
        (text) => JSON.parse(text).workflowOpenOnly === false,
        '„Nur offene“ bleibt in settings.json an'
      )

      // Liste: dieselben Tickets in der Reihenfolge der Spalten, mit Suche und Filter; gemerkt wie „Nur offene“.
      await find('button*=Liste', find('.layout')).click()
      await expect(find('.columns')).not.toBeAttached()
      // Verschiebbare Zeilen tragen die Spalte als Auswahl, geschlossene und archivierte als Text.
      const listed = () =>
        inPage(() =>
          [...document.querySelectorAll('.ticket-list tbody tr')].map((row) => {
            const select = row.querySelector('select.column-select')
            const name = select ? select.selectedOptions[0].textContent : row.querySelector('.column-name').textContent
            return `${row.querySelector('.ticket-id').textContent} ${name.trim()}`
          })
        )
      await waitUntil(async () => (await listed()).length === 3, { timeoutMsg: 'Die Liste zeigt nicht alle Tickets.' })
      expect(await listed()).toEqual(['#03 Klären', '#02 Bereit', '#01 Geschlossen'])
      await waitForFile(
        settingsFile,
        (text) => JSON.parse(text).workflowLayout === 'list',
        'Die Liste fehlt in settings.json'
      )
      await find('label*=Nur offene').click()
      await waitUntil(async () => (await listed()).length === 2, {
        timeoutMsg: '„Nur offene“ wirkt nicht auf die Liste.'
      })
      await find('label*=Nur offene').click()
      await find('button*=Zwei', find('.ticket-list')).click()
      await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      await expect(find('.ticket-list tr.selected .ticket-id')).toHaveText('#02', innerText)
      // Neben den Details ist die Liste schmal: Sie bricht in zwei Zeilen je Ticket um
      // und rollt nicht seitlich (1200 × 800 emuliert wie unten).
      await host.viewport.set(1200, 800)
      try {
        await waitUntil(() => inPage(() => window.innerWidth === 1200), {
          timeoutMsg: 'Das Fenster wird nicht 1200 breit.'
        })
        await pause(300)
        const listWidth = await inPage(() => {
          const wrap = document.querySelector('.list-wrap')
          return {
            scroll: wrap.scrollWidth,
            client: wrap.clientWidth,
            head: getComputedStyle(document.querySelector('.ticket-list thead')).position
          }
        })
        expect(listWidth.scroll).toBeLessThanOrEqual(listWidth.client)
        expect(listWidth.head).toBe('absolute')
        // Ohne Details die Tabelle: auch sie bleibt in ihrem Platz.
        await closeDetails()
        await pause(300)
        const tableWidth = await inPage(() => {
          const wrap = document.querySelector('.list-wrap')
          return {
            scroll: wrap.scrollWidth,
            client: wrap.clientWidth,
            head: getComputedStyle(document.querySelector('.ticket-list thead')).position
          }
        })
        expect(tableWidth.scroll).toBeLessThanOrEqual(tableWidth.client)
        expect(tableWidth.head).not.toBe('absolute')
        await find('button*=Zwei', find('.ticket-list')).click()
        await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      } finally {
        await host.viewport.clear()
      }
      await closeDetails()
      await find('button*=Board', find('.layout')).click()
      await expect(find('.columns')).toBeVisible()
      await waitForFile(
        settingsFile,
        (text) => JSON.parse(text).workflowLayout === 'board',
        'Das Board fehlt in settings.json'
      )

      await find('.card-title', card('02')).click()
      await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      // Ein anderes Ticket per Tastatur: Der Fokus steht danach auf dessen Überschrift (workflow-board/25).
      await inPage(() => document.querySelector('.card-title[data-path$="03-drei.md"]').focus())
      await keys(Key.Enter)
      await expect(find('h2', details())).toContainText('#03 Drei', innerText)
      await waitUntil(
        () => inPage(() => document.activeElement === document.querySelector('aside.ticket-details h2')),
        { timeoutMsg: 'Der Fokus steht nicht auf der Überschrift des neuen Tickets.' }
      )
      await openCard('02')
      await expect(details()).toContainText('mit Kommentar', innerText)
      await capture('workflow-ticket')
      const size = await host.window.size({ containing: 'Nordlicht' })
      if (!size) throw new Error('Das Fenster Nordlicht hat keine Größe.')
      const [width, height] = size
      const resize = (w, h) => host.window.resize({ containing: 'Nordlicht' }, w, h)
      try {
        // 1200 × 800 mit offenem Ticket: „Neue Session“ und „Neues Ticket“ bleiben in einer Zeile (workflow-board/28).
        // Die Bildschirme der CI-Runner sind kleiner als 1200 × 800: die Größe emulieren, nicht das Fenster ändern.
        await host.viewport.set(1200, 800)
        let actions
        try {
          await waitUntil(() => inPage(() => window.innerWidth === 1200 && window.innerHeight === 800), {
            timeoutMsg: 'Das Fenster wird nicht 1200 × 800.'
          })
          await pause(300)
          actions = await inPage(() => {
            const top = (selector) => Math.round(document.querySelector(selector).getBoundingClientRect().top)
            return {
              height: document.querySelector('.board-page .actions').getBoundingClientRect().height,
              session: top('.board-page .actions .new-session'),
              ticket: top('.board-page .actions .new-split .main')
            }
          })
        } finally {
          await host.viewport.clear()
        }
        expect(actions.height).toBeLessThanOrEqual(36)
        expect(actions.ticket).toBe(actions.session)

        // Schmales Fenster: Board und Ticket laufen nicht seitlich über.
        await resize(640, height)
        await waitUntil(() => inPage(() => window.innerWidth <= 640), { timeoutMsg: 'Das Fenster wird nicht schmal.' })
        const overflow = await inPage(() =>
          [document.documentElement, document.querySelector('.workflow')].some(
            (element) => element.scrollWidth > element.clientWidth
          )
        )
        expect(overflow).toBe(false)
        await expect(details()).toBeVisible()
        // Die Liste ebenso: Sie rollt in sich, die Seite läuft nicht über.
        await closeDetails()
        await find('button*=Liste', find('.layout')).click()
        await expect(find('.ticket-list')).toBeVisible()
        const listOverflow = await inPage(() =>
          [document.documentElement, document.querySelector('.workflow')].some(
            (element) => element.scrollWidth > element.clientWidth
          )
        )
        expect(listOverflow).toBe(false)
        await find('button*=Board', find('.layout')).click()
        await find('.card-title', card('02')).click()
        await expect(details()).toBeVisible()
      } finally {
        await resize(width, height)
      }
      // Schreibfehler: Die Datei bleibt, wie sie ist, und das Ticket nennt den Grund.
      {
        const before = await readFile(ticket('02-zwei.md'), 'utf8')
        const unlock = await lockTicket(ticket('02-zwei.md'))
        try {
          await find('#ticket-column').selectOption({ value: 'verify' })
          await expect(find('.ticket-notice.error', details())).toContainText('Speichern gescheitert', innerText)
          // Das Feld zeigt wieder die Spalte aus der Datei.
          await expect(find('#ticket-column')).toHaveValue('ready')
        } finally {
          await unlock()
        }
        expect(await readFile(ticket('02-zwei.md'), 'utf8')).toBe(before)
        // Keine temporäre Datei bleibt liegen.
        expect((await readdir(dirname(ticket('02-zwei.md')))).filter((name) => name.endsWith('.tmp'))).toEqual([])
      }
      // Spalte wählen: `stage` kommt ins Frontmatter, der Rest bleibt.
      await find('#ticket-column').selectOption({ value: 'build' })
      await waitForFile(
        ticket('02-zwei.md'),
        (text) => text.startsWith('---\nstage: build\n---\n') && text.includes('— mit Kommentar'),
        'stage fehlt in der Datei'
      )
      await expect(find('.ticket-id=#02', find('section.column*=Bauen'))).toBeVisible()

      // Eine Datei aus dem Explorer aufs Ticket ziehen, eine zweite als Pfad, der fehlt.
      await explorerRow('README.md').dragTo(find('.dropzone', details()))
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('references: ["README.md"]'), 'Referenz fehlt')
      // Dieselbe Datei per Tastatur über die Dateiauswahl: kein zweiter Eintrag.
      await inPage(() =>
        Array.from(document.querySelectorAll('aside.ticket-details button'))
          .find((button) => button.textContent.includes('Datei auswählen'))
          .focus()
      )
      await keys(Key.Enter)
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys('README')
      await waitUntil(async () => (await textOf(find('dialog.file-search'))).includes('README.md'))
      await keys(Key.Enter)
      await expect(find('dialog.file-search')).not.toBeVisible()
      await expect(findAll('.references li', details())).toHaveCount(1)
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('references: ["README.md"]\n')
      // Das Feld für einen Pfad erscheint erst auf Wunsch.
      await expect(find('#ticket-reference-path')).not.toBeAttached()
      await find('button*=Pfad eingeben', details()).click()
      await find('#ticket-reference-path').fill('docs/fehlt.md')
      await find('button*=Hinzufügen').click()
      await expect(find('li.missing', details())).toContainText('docs/fehlt.md', innerText)
      await find('#ticket-reference-path').fill('../draussen.md')
      await find('button*=Hinzufügen').click()
      // Ein Hinweis zur Eingabe sieht anders aus als ein Fehler beim Speichern (workflow-board/26).
      await expect(find('.ticket-notice.hint', details())).toContainText('nicht in diesem Ordner', innerText)
      await expect(find('.ticket-notice.error', details())).not.toBeAttached()
      await find('button[aria-label="Dateireferenz docs/fehlt.md entfernen"]', details()).click()
      await waitForFile(
        ticket('02-zwei.md'),
        (text) => text.includes('references: ["README.md"]\n'),
        'Referenz nicht entfernt'
      )
      await expect(find('li.missing', details())).not.toBeAttached()

      // Parallel geändert: Minimap schreibt nichts und bietet das erneute Anwenden an.
      // Das Board hält neue Stände an, sonst meldet der Wächter die Änderung von
      // außen womöglich vor dem Klick, und es gäbe keinen Konflikt (workflow-board/22).
      const before = await readFile(ticket('02-zwei.md'), 'utf8')
      const outside = before.replace('## Comments\n', '## Comments\n\nVon außen.\n')
      await inPage(() => window.minimapHoldWorkflow(true))
      try {
        await writeFile(ticket('02-zwei.md'), outside)
        // Länger als der Wächter sammelt (120 ms): Ohne Anhalten hätte das Board jetzt den neuen Stand.
        await pause(600)
        await find('.criteria li:nth-child(1) input', details()).click()
        await expect(find('.ticket-notice.error', details())).toContainText('inzwischen geändert', innerText)
        expect(await readFile(ticket('02-zwei.md'), 'utf8')).toBe(outside)
      } finally {
        await inPage(() => window.minimapHoldWorkflow(false))
      }
      // Der Konflikt gehört zu #02: Die Details von #03 zeigen keinen leeren Hinweiskasten (workflow-board/27).
      await openCard('03')
      await expect(find('h2', details())).toContainText('#03 Drei', innerText)
      await expect(find('.notices', details())).not.toBeAttached()
      // Zurück bei #02 steht die Änderung noch zum Anwenden bereit.
      await openCard('02')
      await find('button=Auf neuem Stand anwenden', details()).click()
      await waitForFile(
        ticket('02-zwei.md'),
        (text) => text.includes('- [x] a') && text.includes('Von außen.'),
        'Kriterium fehlt'
      )

      // Schließen erst mit allen Kriterien, und nur nach Rückfrage.
      const closeButton = () => find('button*=Ticket schließen', details())
      await expect(closeButton()).toBeDisabled()
      await find('.criteria li:nth-child(2) input', details()).click()
      await expect(closeButton()).toBeEnabled()
      await closeButton().click()
      await expect(find('h1=#02 schließen?', find('dialog[open]'))).toBeVisible()
      await find('button[type="submit"]', find('dialog[open]')).click()
      await waitForFile(
        ticket('02-zwei.md'),
        (text) => /\*\*Status:\*\* resolved\n/.test(text) && text.includes('resolved_from:'),
        'Status resolved fehlt'
      )
      await expect(find('.ticket-id=#02', find('section.column*=Geschlossen'))).toBeVisible()
      await expect(find('#ticket-column', details())).not.toBeAttached()

      // „Wieder öffnen“ holt den Status vor dem Schließen zurück (workflow-board/31).
      await find('button*=Wieder öffnen', find('footer', details())).click()
      await waitForFile(
        ticket('02-zwei.md'),
        (text) => text.includes('**Status:** ready-for-agent') && !text.includes('resolved_from'),
        'Status nicht wiederhergestellt'
      )
      await expect(find('.ticket-id=#02', find('section.column*=Bauen'))).toBeVisible()
      await expect(find('#ticket-column', details())).toHaveValue('build')

      // Eine Referenz öffnet die Vorschau.
      await find('button.reference*=README.md', details()).click()
      await expect(find('.file-preview [aria-label="Inhalt der Datei"]')).toBeVisible()
    })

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
        await expect(form).toContainText('Vorgabe', innerText)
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
        const arrow = find('.new-card button[aria-label="Vorlage wählen …"]')
        const picker = find('dialog.template-picker')
        const form = find('dialog.new-session-dialog')
        await arrow.click()
        await expect(find('h1', picker)).toHaveText('Neue Session mit Vorlage', innerText)
        await expect(picker).toContainText('Ohne Feature.', innerText)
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
        await expect(findAll('select', form).nth(0)).toBeVisible()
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
