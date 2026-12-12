// Seitenleiste mit Session-Baum (sessions/42): Reiter, Baum, Suche, Ticket-Überschriften,
// „gestartet aus“ und die Breite. Eigene App, eigenes Fenster; die Logik des Baums prüft
// tests/unit/renderer/src/sessions/session-tree.test.ts, hier nur die Wege durch die echte Oberfläche.
import { appendFile, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import { startTitle, windowTitles } from './support/shared.mjs'
import {
  Key,
  ensureClaude,
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  restartApp,
  test,
  waitUntil
} from '../support/harness.mjs'
import {
  agentsFile,
  aside,
  backToGrid,
  background,
  childId,
  explorerRow,
  focusIn,
  goTo,
  labels,
  openProject,
  project,
  root,
  scratch,
  search,
  seedTicket,
  sessionId,
  showSessions,
  tab,
  transcriptOf,
  transcripts,
  treeRow
} from './support/session-tree.mjs'

test.describe('Session-Baum (sessions/42)', () => {
  let seededAgents

  test.beforeAll(async () => {
    seededAgents = await readFile(agentsFile, 'utf8')
    await rm(join(root, 'claude-fehlt'), { force: true })
    // Bei gefilterten Läufen kann die vorige Datei eine Umgebung offen lassen (technik/174).
    if (!(await windowTitles()).includes(startTitle)) await restartApp()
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
})
