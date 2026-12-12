// Seitenleiste mit Session-Baum (sessions/42), zweiter Teil: Kontextmenü, Tickets, „Alle Sessions“ und
// „Features“, Strg+F, Tooltip, Session ohne bekannten Ort und die Breite. Den ersten Teil und die Logik des Baums
// siehe 22-session-baum.e2e.mjs; die Hilfen stehen in support/session-tree.mjs.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  ensureClaude,
  expect,
  find,
  inPage,
  innerText,
  keys,
  page,
  pointer,
  restartApp,
  test,
  waitUntil
} from '../support/harness.mjs'
import {
  agentsFile,
  aside,
  backToGrid,
  focusedKey,
  goTo,
  menuEntries,
  openProject,
  project,
  root,
  scratch,
  search,
  seedTicket,
  separator,
  sessionId,
  settingsFile,
  showSessions,
  tab,
  treeMenu,
  treeRow,
  viewRow
} from './support/session-tree.mjs'

test.describe('Session-Baum (sessions/42)', () => {
  let seededAgents

  test.beforeAll(async () => {
    seededAgents = await readFile(agentsFile, 'utf8')
    await rm(join(root, 'claude-fehlt'), { force: true })
    await ensureClaude()
    // Die Datei davor (22-session-baum) ließ das Fenster der Umgebung offen; nach dem Neustart steht die Startseite da.
    await restartApp()
    await openProject()
  })

  test.afterEach(async () => {
    await writeFile(agentsFile, seededAgents)
  })

  test.afterAll(async () => {
    await writeFile(agentsFile, seededAgents)
    await rm(scratch, { recursive: true, force: true })
  })

  test('Kontextmenü: Rechtsklick und Umschalt+F10 zeigen die Einträge der Zeile, Esc gibt den Fokus zurück', async () => {
    await showSessions()
    const row = treeRow(sessionTitles.active)
    await row.click({ button: 'right' })
    await expect(treeMenu()).toHaveAttribute('aria-label', `Aktionen für „${sessionTitles.active}“`)
    expect(await menuEntries()).toEqual([
      'Öffnen',
      'Daneben öffnen',
      'In rechte Seitenleiste verschieben',
      'Umbenennen …',
      'Session beenden',
      'Archivieren'
    ])
    await keys(Key.Escape)
    await expect(treeMenu()).not.toBeAttached()
    await expect(row).toBeFocused()

    // Das Menü der Überschrift ist auch über die Tastatur erreichbar.
    const loose = find('#session-tree li.kind-loose')
    await expect(loose).toHaveAttribute('aria-expanded', 'true')
    await loose.focus()
    await page().keyboard.press('Shift+F10')
    expect(await menuEntries()).toEqual(['Neue Session hier starten', 'Zuklappen'])
    await find('[role="menuitem"]=Zuklappen').click()
    await expect(loose).toHaveAttribute('aria-expanded', 'false')
    await expect(treeRow(sessionTitles.active)).not.toBeAttached()
    await loose.click({ button: 'right' })
    await find('[role="menuitem"]=Aufklappen').click()
    await expect(loose).toHaveAttribute('aria-expanded', 'true')
    await expect(treeRow(sessionTitles.active)).toBeVisible()
  })

  test('Tickets: Klick auf den Titel und „Ticket öffnen“ im Menü öffnen das Ticket im Board', async () => {
    await showSessions()
    const details = () => find('aside.ticket-details h2')
    const closeTicket = async () => {
      await goTo('go-backToGrid')
      await expect(find('h1=Sessions')).toBeVisible()
      await showSessions()
    }
    try {
      await seedTicket()
      const heading = find('#session-tree li.kind-ticket')
      await expect(heading).toBeVisible({ timeout: 20_000 })

      // Der Titel öffnet das Ticket; die Zeile bleibt dabei aufgeklappt.
      await heading.locator('.ticket-title').click()
      await expect(details()).toContainText('Ansicht prüfen')
      await expect(heading).toHaveAttribute('aria-expanded', 'true')
      await closeTicket()

      await heading.click({ button: 'right' })
      await expect(treeMenu()).toHaveAttribute('aria-label', 'Aktionen für „Baum, Ticket 01 Ansicht prüfen, 1 läuft“')
      expect(await menuEntries()).toEqual(['Ticket öffnen', 'Neue Session hier starten', 'Zuklappen'])
      await find('[role="menuitem"]=Ticket öffnen').click()
      await expect(details()).toContainText('Ansicht prüfen')
      await closeTicket()

      // Die Session des Tickets bietet es im Menü ebenfalls an.
      await treeRow(sessionTitles.active).click({ button: 'right' })
      expect(await menuEntries()).toContain('Ticket öffnen')
      await keys(Key.Escape)
    } finally {
      await rm(scratch, { recursive: true, force: true })
    }
    await expect(find('#session-tree li.kind-ticket')).not.toBeAttached({ timeout: 20_000 })
  })

  test('„Alle Sessions“ und „Features“ über dem Baum führen ins Raster und zu den Features und nennen, was dich braucht', async () => {
    await showSessions()
    const all = viewRow('Alle Sessions')
    const features = viewRow('Feature Backlog')
    await expect(all).toHaveAttribute('aria-current', 'page')
    await expect(features).not.toHaveAttribute('aria-current', /.*/)
    try {
      // Am Ticket hängt die wartende Session: „Features“ nennt das statt der Zahl der Features.
      await seedTicket(sessionId(1))
      await expect(features).toHaveAttribute('aria-label', 'Feature Backlog: 1 Ticket braucht dich', {
        timeout: 20_000
      })
      await expect(find('.count.status-needs-you', features)).toHaveText('1 braucht dich', innerText)

      await features.click()
      await expect(find('h1#features-title')).toBeVisible()
      await expect(features).toHaveAttribute('aria-current', 'page')
      await expect(all).not.toHaveAttribute('aria-current', /.*/)
      // Auch im Board eines Features ist „Features“ der aktuelle Ort.
      await find('button.feature-row*=Baum').click()
      await expect(find('h1=Baum')).toBeVisible()
      await expect(features).toHaveAttribute('aria-current', 'page')

      // „Alle Sessions“ schließt das Board und zeigt das Raster.
      await all.click()
      await expect(find('h1=Sessions')).toBeVisible()
      await expect(find('.board-page')).not.toBeAttached()
      await expect(all).toHaveAttribute('aria-current', 'page')
    } finally {
      await rm(scratch, { recursive: true, force: true })
    }
    await expect(features).not.toHaveAttribute('aria-label', /braucht dich/, { timeout: 20_000 })
    await expect(find('#session-tree li.kind-ticket')).not.toBeAttached({ timeout: 20_000 })
  })

  test('Strg+F öffnet die Session-Suche, in der Feature-Übersicht nur mit dem Fokus in der Seitenleiste', async () => {
    const ctrlF = () => keys(process.platform === 'darwin' ? Key.Meta : Key.Control, 'f')
    // Aus dem Raster, mit dem Explorer offen: Reiter „Sessions“, der Fokus in der Suche.
    await tab('explorer').click()
    await find('h1=Sessions').click()
    await ctrlF()
    await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
    await expect(search()).toBeFocused()

    // In der Feature-Übersicht sucht Strg+F dort nach Features (das Suchfeld gibt es erst mit einem Feature) …
    try {
      await seedTicket()
      await tab('explorer').click()
      await goTo('go-features')
      const heading = find('h1#features-title')
      const featureSearch = find('main input[type="search"]')
      await expect(heading).toBeVisible()
      await expect(featureSearch).toBeVisible({ timeout: 20_000 })
      await heading.click()
      await ctrlF()
      await expect(featureSearch).toBeFocused()
      await expect(tab('explorer')).toHaveAttribute('aria-selected', 'true')
      // … mit dem Fokus in der Seitenleiste aber nach Sessions.
      await tab('explorer').click()
      await ctrlF()
      await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
      await expect(search()).toBeFocused()
      await backToGrid()
    } finally {
      await rm(scratch, { recursive: true, force: true })
    }
    // Erst wenn die Überschrift des Tickets weg ist, steht der Baum still für den nächsten Fall.
    await expect(find('#session-tree li.kind-ticket')).not.toBeAttached({ timeout: 20_000 })
  })

  test('Tooltip: zeigt Titel und Status ohne Erklärtext und bleibt nahe am unteren Rand im Fenster', async () => {
    await showSessions()
    const tip = find('#session-tree-tip')
    const row = treeRow(sessionTitles.review)
    await pointer.moveTo(row)
    await expect(tip).toBeVisible()
    await expect(tip).toContainText(sessionTitles.review)
    await expect(tip.locator('.status-word')).toBeVisible()
    await expect(tip).not.toContainText('Rechtsklick')
    await expect(row).toHaveAttribute('aria-describedby', 'session-tree-tip')
    // Neben der Zeile, auf ihrer Höhe.
    const [tipBox, rowBox] = [await tip.boundingBox(), await row.boundingBox()]
    expect(tipBox.x).toBeGreaterThanOrEqual(rowBox.x + rowBox.width)
    expect(Math.round(tipBox.y)).toBe(Math.round(rowBox.y))
    await pointer.move(1, 1)
    await expect(tip).not.toBeAttached()
    await expect(row).not.toHaveAttribute('aria-describedby', /.*/)

    // Steht die Zeile ganz unten, rückt der Tooltip nach oben ins Fenster (8 px Abstand zum Rand).
    try {
      await inPage((title) => {
        const scroller = document.querySelector('.session-tree-panel .scroller')
        const target = document.querySelector(`#session-tree li[aria-label^="${title}, "]`)
        const room = scroller.getBoundingClientRect().bottom - target.getBoundingClientRect().bottom - 2
        scroller.style.paddingTop = `${Math.max(0, room)}px`
      }, sessionTitles.review)
      await pointer.moveTo(row)
      await expect(tip).toBeVisible()
      const placed = async () => {
        const [box, rowTop, height] = [
          await tip.boundingBox(),
          (await row.boundingBox()).y,
          await inPage(() => window.innerHeight)
        ]
        return { box, rowTop, height }
      }
      const { box, rowTop, height } = await placed()
      // Sonst prüfte der Fall nichts: Auf Höhe der Zeile ragte der Tooltip hinaus.
      expect(rowTop + box.height).toBeGreaterThan(height - 8)
      await waitUntil(
        async () => {
          const now = await placed()
          return Math.abs(now.box.y - (now.height - now.box.height - 8)) <= 1
        },
        { timeoutMsg: 'Der Tooltip ragt unten aus dem Fenster.' }
      )
    } finally {
      await pointer.move(1, 1)
      await inPage(() => {
        document.querySelector('.session-tree-panel .scroller').style.paddingTop = ''
      })
    }
  })

  test('zeigt unter einer Session ohne bekannten Ort den Grund, „Erneut versuchen“ und räumt ihn weg, sobald der Ort bekannt ist', async () => {
    await showSessions()
    // Ein Eintrag ohne bekannte Art: Minimap weiß nicht, wo die Session läuft. Die Session war in
    // diesem Lauf noch nie offen; eine offene ginge trotzdem auf.
    const others = JSON.parse(seededAgents).filter((agent) => agent.sessionId !== sessionId(1))
    await writeFile(
      agentsFile,
      JSON.stringify([
        ...others,
        { sessionId: sessionId(1), kind: 'unbekannt', status: 'busy', cwd: project, startedAt: Date.now() }
      ])
    )
    const row = treeRow(sessionTitles.review)
    // Erst wenn die neue Liste da ist („läuft“ statt „wartet“), fehlt der Ort.
    await expect(row).toHaveAttribute('aria-label', `${sessionTitles.review}, läuft`, { timeout: 20_000 })
    const error = find('#session-tree .row-error')
    const alert = find('#session-tree-error')

    await row.click()
    await expect(error).toContainText('Lässt sich nicht öffnen: Minimap weiß noch nicht, wo die Session läuft.')
    await expect(alert).toHaveAttribute('role', 'alert')
    await expect(alert).toContainText('Enter versucht es erneut.')
    await expect(row).toHaveAttribute('aria-describedby', /session-tree-error/)
    await expect(row).toBeFocused()
    await expect(find('h1=Sessions')).toBeVisible()

    // Weiter unbekannt: Der Grund bleibt, der Fokus geht auf die Zeile.
    await find('button=Erneut versuchen', error).click()
    await expect(error).toBeVisible()
    await waitUntil(async () => (await focusedKey()) === `s:${sessionId(1)}`, {
      timeoutMsg: '„Erneut versuchen“ hat die Zeile nicht fokussiert.'
    })

    // Kennt Minimap den Ort wieder (im Terminal), gilt der Grund nicht mehr.
    await writeFile(agentsFile, seededAgents)
    await expect(error).not.toBeAttached({ timeout: 20_000 })
    await expect(alert).not.toBeAttached()
    await expect(row).not.toHaveAttribute('aria-describedby', /session-tree-error/)
  })

  test('ändert die Breite der Seitenleiste mit Maus und Tastatur und merkt sie über einen Neustart', async () => {
    const widthOf = async () => Math.round((await aside().boundingBox()).width)
    const saved = async () => JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}')).sidebarWidth
    await expect(separator()).toBeVisible()
    expect(await widthOf()).toBe(252)

    await pointer.moveTo(separator())
    await pointer.down()
    await pointer.moveBy(40, 0, { duration: 100 })
    await pointer.moveBy(40, 0, { duration: 100 })
    await pointer.up()
    await waitUntil(async () => (await widthOf()) === 332, {
      timeoutMsg: 'Das Ziehen hat die Breite nicht auf 332 gesetzt.'
    })
    await waitUntil(async () => (await saved()) === 332, {
      timeoutMsg: 'settings.json enthält sidebarWidth 332 nicht.'
    })

    await restartApp()
    await openProject()
    await waitUntil(async () => (await widthOf()) === 332, { timeoutMsg: 'Die Breite blieb nach dem Neustart nicht.' })

    // Pfeil nach rechts: 16 px; Enter: die Voreinstellung.
    await separator().focus()
    await keys(Key.ArrowRight)
    await expect(separator()).toHaveAttribute('aria-valuenow', '348')
    expect(await widthOf()).toBe(348)
    await keys(Key.Enter)
    await expect(separator()).toHaveAttribute('aria-valuenow', '252')
    expect(await widthOf()).toBe(252)
    await waitUntil(async () => (await saved()) === 252, {
      timeoutMsg: 'settings.json enthält sidebarWidth 252 nicht.'
    })
  })
})
