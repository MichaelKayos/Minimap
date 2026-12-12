import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  Key,
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  pause,
  test,
  textOf,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { explorerRow, showFeatures, lockTicket, capture } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import {
  backToFeatures,
  card,
  closeDetails,
  details,
  openCard,
  scratch,
  ticket,
  useBoardTickets,
  waitForFile
} from './support/workflow-board.mjs'

nordlicht(({ openProject }) => {
  test.describe('Workflow-Board (workflow-board/09)', () => {
    useBoardTickets()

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
  })
})
