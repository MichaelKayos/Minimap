// Seitenleiste mit Session-Baum (sessions/42): Reiter, Baum, Suche, Ticket-Überschriften,
// „gestartet aus“ und die Breite. Eigene App, eigenes Fenster; die Logik des Baums prüft
// tests/unit/renderer/src/sessions/session-tree.test.ts, hier nur die Wege durch die echte Oberfläche.
import { appendFile, mkdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  ensureClaude,
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  page,
  pointer,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

const root = e2eRoot
const project = join(root, projectName)
const transcripts = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
const agentsFile = join(root, 'agents.json')
const settingsFile = join(root, 'profile', 'settings.json')
const scratch = join(project, '.scratch', 'baum')
const sessionId = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`
/** Die gestartete Session: Ihre ID beginnt anders als die der Vorlage, denn die kurze ID im Transkript muss sie eindeutig nennen. */
const childId = 'abcd1234-0000-4000-8000-000000000016'
const transcriptOf = (id) => join(transcripts, `${id}.jsonl`)

const tab = (name) => find(`#sidebar-tab-${name}`)
const aside = () => find('aside#environment-explorer')
const treeRows = () => findAll('#session-tree li[role="treeitem"]')
const treeRow = (title) => find(`#session-tree li[aria-label^="${title}, "]`)
const search = () => find('input[aria-label="Session suchen"]')
const separator = () => find('[role="separator"][aria-label="Breite der Seitenleiste"]')
const explorerRow = (name) => find(`[role="treeitem"]*=${name}`)
const labels = () => treeRows().evaluateAll((rows) => rows.map((row) => row.getAttribute('aria-label')))
/** Der Fokus steht in diesem Baum (der Reiter-Baum selbst oder eine Zeile darin). */
const focusIn = (panel) =>
  inPage((wanted) => !!document.activeElement?.closest(`#sidebar-panel-${wanted} [role="tree"]`), panel)

/** Gehe zu › … über das Menü, im Fenster des Projekts, wie die Kürzel es auslösen. */
const goTo = (id) => host.menu.clickId(id, { window: { containing: projectName } })

/** Öffnet das Projekt von der Startseite und wartet, bis das Raster da ist. */
async function openProject() {
  await expect(find('h1=Startseite')).toBeVisible()
  const known = windows()
  await find(`button*=${projectName}`).click()
  const handle = await waitUntil(() => windows().find((candidate) => !known.includes(candidate)), {
    timeoutMsg: 'Es wurde kein neues Fenster geöffnet.'
  })
  await switchTo(handle)
  await expect(find('button*=Beendet (')).toBeVisible()
}

/** Eine Session, die im Hintergrund läuft und sich deshalb im Vollbild öffnen lässt. */
const background = (id, attachId) => ({
  sessionId: id,
  id: attachId,
  kind: 'background',
  status: 'idle',
  cwd: project,
  startedAt: Date.now()
})

async function showSessions() {
  await tab('sessions').click()
  await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
  await expect(find('#session-tree')).toBeVisible()
}

/** Die Einträge „Alle Sessions“ und „Features“ über dem Session-Baum. */
const viewRow = (name) => find(`button.view-row*=${name}`, find('#sidebar-panel-sessions nav.views'))

/** Zurück ins Raster über „Alle Sessions“, damit der nächste Fall von dort ausgeht. */
async function backToGrid() {
  await showSessions()
  await viewRow('Alle Sessions').click()
  await expect(find('h1=Sessions')).toBeVisible()
}

/** Ein Feature „Baum“ mit Ticket 01, an dem eine Session hängt (sonst die aktive). */
async function seedTicket(linked = sessionId(2)) {
  await mkdir(join(scratch, 'issues'), { recursive: true })
  await writeFile(join(scratch, 'spec.md'), '---\ndescription: "Test des Session-Baums."\n---\n# Baum\n')
  await writeFile(
    join(scratch, 'issues', '01-ansicht.md'),
    `---
sessions: ["${linked}"]
---
# 01: Ansicht prüfen

**What to build:** Die Ansicht.

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] a
`
  )
}

/** Das offene Kontextmenü des Baums und seine Einträge. */
const treeMenu = () => find('.session-tree-panel [role="menu"]')
const menuEntries = () =>
  findAll('.session-tree-panel [role="menuitem"]').evaluateAll((items) =>
    items.map((item) => item.querySelector('span').textContent.trim())
  )
const focusedKey = () => inPage(() => document.activeElement?.getAttribute('data-key'))

test.describe('Session-Baum (sessions/42)', () => {
  let seededAgents

  test.beforeAll(async () => {
    seededAgents = await readFile(agentsFile, 'utf8')
    await rm(join(root, 'claude-fehlt'), { force: true })
    await ensureClaude()
    await openProject()
  })

  test.afterEach(async () => {
    await writeFile(agentsFile, seededAgents)
  })

  test.afterAll(async () => {
    await writeFile(agentsFile, seededAgents)
    await rm(scratch, { recursive: true, force: true })
    await rm(transcriptOf(childId), { force: true })
  })

  test('wechselt per Klick, Menü und Tastatur zwischen Explorer und Sessions und merkt den Reiter', async () => {
    await expect(aside()).toHaveAttribute('aria-label', 'Seitenleiste')
    await expect(tab('explorer')).toHaveAttribute('aria-selected', 'true')
    await expect(explorerRow('README.md')).toBeVisible()
    await expect(find('#session-tree')).not.toBeVisible()

    await tab('sessions').click()
    await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
    await expect(find('#session-tree')).toBeVisible()
    await expect(explorerRow('README.md')).not.toBeVisible()

    // Strg+Umschalt+E: der Explorer, der Fokus in seinem Baum.
    await goTo('go-explorer')
    await expect(tab('explorer')).toHaveAttribute('aria-selected', 'true')
    await expect(explorerRow('README.md')).toBeVisible()
    await waitUntil(() => focusIn('explorer'), { timeoutMsg: 'Der Fokus steht nicht im Explorer.' })

    // Strg+Umschalt+S: die Sessions, der Fokus auf einer Zeile; Pfeiltasten gehen weiter.
    await goTo('go-sessions')
    await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
    await waitUntil(() => focusIn('sessions'), { timeoutMsg: 'Der Fokus steht nicht im Session-Baum.' })
    const focusedLabel = () => inPage(() => document.activeElement?.getAttribute('aria-label'))
    const first = await focusedLabel()
    await keys(Key.ArrowDown)
    await waitUntil(
      async () => {
        const now = await focusedLabel()
        return !!now && now !== first
      },
      { timeoutMsg: 'Pfeil nach unten hat die Zeile nicht gewechselt.' }
    )
    await keys(Key.ArrowUp)
    await waitUntil(async () => (await focusedLabel()) === first, { timeoutMsg: 'Pfeil nach oben kam nicht zurück.' })

    // Der Reiter gilt je Ordner und bleibt über einen Neustart.
    await restartApp()
    await openProject()
    await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
    await expect(find('#session-tree')).toBeVisible()
    // Der Reiter bleibt im Profil: Den Explorer wieder einstellen, damit die Fälle danach nicht betroffen sind.
    await tab('explorer').click()
    await expect(tab('explorer')).toHaveAttribute('aria-selected', 'true')
  })

  test('zeigt die Sessions als Baum, fasst Beendete zusammen und öffnet eine Session im Vollbild', async () => {
    await showSessions()
    // Die Vorlage ist älter als eine Woche; ein frischer Eintrag macht die beendete Session „kürzlich“.
    const finished = transcriptOf(sessionId(3))
    await appendFile(
      finished,
      `${JSON.stringify({ type: 'custom-title', sessionId: sessionId(3), customTitle: sessionTitles.finished })}\n`
    )
    await utimes(finished, new Date(), new Date())

    await expect(find('li.kind-loose')).toHaveAttribute('aria-label', /^Ohne Ticket/)
    await expect(find('li.kind-fold')).toHaveAttribute('aria-label', '1 beendete Session')
    await expect(find('li.kind-fold')).toHaveAttribute('aria-expanded', 'false')
    const closed = await labels()
    expect(closed.some((label) => label.startsWith(`${sessionTitles.review}, `))).toBe(true)
    expect(closed.some((label) => label.startsWith(`${sessionTitles.active}, `))).toBe(true)
    // Archivierte fehlen; Beendete stehen erst, wenn die Zeile „1 beendet“ aufgeklappt ist.
    expect(closed.some((label) => label.startsWith(sessionTitles.archived))).toBe(false)
    expect(closed.some((label) => label.startsWith(sessionTitles.finished))).toBe(false)
    await find('li.kind-fold').click()
    await expect(treeRow(sessionTitles.finished)).toBeVisible()
    await expect(treeRow(sessionTitles.finished)).toHaveAttribute('aria-level', '3')

    // Läuft die Session im Hintergrund, steht sie nicht mehr unter „beendet“ und lässt sich öffnen.
    await writeFile(agentsFile, JSON.stringify([...JSON.parse(seededAgents), background(sessionId(3), 'baum42')]))
    await expect(find('li.kind-fold')).not.toBeAttached()
    await expect(treeRow(sessionTitles.finished)).toHaveAttribute('aria-level', '2')
    await treeRow(sessionTitles.finished).click()
    await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
    // Im Vollbild ist keine der beiden Übersichten über dem Baum die aktuelle.
    await expect(find('#sidebar-panel-sessions .view-row[aria-current]')).not.toBeAttached()
    await expect(treeRow(sessionTitles.finished)).toHaveAttribute('aria-current', 'true')
    await expect(treeRow(sessionTitles.active)).not.toHaveAttribute('aria-current', /.*/)
    await backToGrid()
  })

  test('sucht Sessions: filtert, zeigt „keine Treffer“, öffnet den ersten Treffer mit Enter und leert mit Esc', async () => {
    await showSessions()
    await search().fill('datei')
    await expect(findAll('#session-tree li.kind-session')).toHaveCount(1)
    await expect(find('#session-tree li.kind-session mark')).toHaveText('Datei')
    await expect(treeRow(sessionTitles.active)).toBeVisible()

    await search().fill('zzz')
    await expect(find('.session-tree-panel .empty p')).toHaveText('Keine Session passt zu „zzz“.', innerText)
    await expect(find('#session-tree li.kind-terminals')).toBeVisible()
    await expect(findAll('#session-tree li.kind-session')).toHaveCount(0)
    await find('button=Suche leeren').click()
    await expect(search()).toHaveValue('')
    await expect(search()).toBeFocused()
    await expect(find('#session-tree')).toBeVisible()

    // Esc leert die Suche.
    await search().fill('abstimmen')
    await expect(findAll('#session-tree li.kind-session')).toHaveCount(1)
    await keys(Key.Escape)
    await expect(search()).toHaveValue('')
    await expect(treeRow(sessionTitles.active)).toBeVisible()

    // Enter öffnet den ersten Treffer im Vollbild.
    await writeFile(agentsFile, JSON.stringify([...JSON.parse(seededAgents), background(sessionId(3), 'baum42')]))
    await search().fill('startseite')
    await expect(findAll('#session-tree li.kind-session')).toHaveCount(1)
    await keys(Key.Enter)
    await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
    await expect(treeRow(sessionTitles.finished)).toHaveAttribute('aria-current', 'true')
    await backToGrid()
    await search().fill('')
  })

  test('hängt Sessions eines Tickets unter dessen Überschrift „Feature › Nr Titel“', async () => {
    await showSessions()
    try {
      await seedTicket()
      const heading = find('#session-tree li.kind-ticket')
      await expect(heading).toBeVisible({ timeout: 20_000 })
      await expect(heading).toContainText('Baum › 01 Ansicht prüfen', innerText)
      await expect(heading).toHaveAttribute('aria-level', '1')
      // Die Überschrift nennt auch, was unter ihr geschieht (671f8f12): Die Session läuft.
      await expect(heading).toHaveAttribute('aria-label', 'Baum, Ticket 01 Ansicht prüfen, 1 läuft')
      // Die Session steht gleich darunter, eine Ebene tiefer.
      const [next, level] = await inPage(() => {
        const row = document.querySelector('#session-tree li.kind-ticket').nextElementSibling
        return [row.getAttribute('aria-label'), row.getAttribute('aria-level')]
      })
      expect(next.startsWith(`${sessionTitles.active}, `)).toBe(true)
      expect(level).toBe('2')
    } finally {
      await rm(scratch, { recursive: true, force: true })
    }
    await expect(find('#session-tree li.kind-ticket')).not.toBeAttached({ timeout: 20_000 })
  })

  test('hängt eine mit „claude --bg“ gestartete Session eine Ebene tiefer unter die startende (gestartet aus)', async () => {
    await showSessions()
    const now = Date.now()
    const line = (entry) => `${JSON.stringify({ sessionId: childId, cwd: project, ...entry })}\n`
    // Erst die gestartete Session, dann der Aufruf mit der Antwort im Transkript der startenden.
    await writeFile(
      join(transcripts, `${childId}.jsonl`),
      line({
        type: 'user',
        timestamp: new Date(now).toISOString(),
        message: { role: 'user', content: 'Prüfe den Baum.' }
      }) + line({ type: 'custom-title', customTitle: 'Baumkind' })
    )
    await writeFile(
      agentsFile,
      JSON.stringify([
        ...JSON.parse(seededAgents),
        { sessionId: childId, kind: 'interactive', status: 'busy', cwd: project, startedAt: now }
      ])
    )
    const parent = sessionId(1)
    await appendFile(
      transcriptOf(parent),
      `${JSON.stringify({
        sessionId: parent,
        cwd: project,
        type: 'assistant',
        timestamp: new Date(now - 2000).toISOString(),
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'toolu_baum42',
              name: 'Bash',
              input: { command: 'claude --bg --name=baumkind -- "Prüfe den Baum."' }
            }
          ]
        }
      })}\n` +
        `${JSON.stringify({
          sessionId: parent,
          cwd: project,
          type: 'user',
          timestamp: new Date(now).toISOString(),
          message: {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: 'toolu_baum42',
                content: `backgrounded · ${childId.slice(0, 8)} · baumkind`
              }
            ]
          }
        })}\n`
    )

    await expect(treeRow('Baumkind')).toBeVisible({ timeout: 30_000 })
    // „gestartet aus“ kommt erst mit der nächsten Meldung nach der ersten Liste: Das Kind rückt dann unter die Startende.
    const placement = () =>
      inPage((title) => {
        const rows = [...document.querySelectorAll('#session-tree li[role="treeitem"]')]
        const at = rows.findIndex((row) => row.getAttribute('aria-label')?.startsWith(`${title}, `))
        const child = rows[at + 1]
        return [
          Number(rows[at]?.getAttribute('aria-level')),
          Number(child?.getAttribute('aria-level')),
          !!child?.getAttribute('aria-label')?.startsWith('Baumkind, ')
        ]
      }, sessionTitles.review)
    await waitUntil(
      async () => {
        const [parentLevel, childLevel, followsParent] = await placement()
        return followsParent && childLevel === parentLevel + 1
      },
      { timeout: 30_000, timeoutMsg: 'Die gestartete Session steht nicht unter der startenden.' }
    )
    // Zugeklappt verschwindet das Kind, aufgeklappt kommt es zurück.
    await treeRow(sessionTitles.review).focus()
    await keys(Key.ArrowLeft)
    await expect(treeRow('Baumkind')).not.toBeAttached()
    await keys(Key.ArrowRight)
    await expect(treeRow('Baumkind')).toBeVisible()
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
