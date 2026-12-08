// Seitenleiste mit Session-Baum (sessions/42): Reiter, Baum, Suche, Ticket-Überschriften,
// „gestartet aus“ und die Breite. Eigene App, eigenes Fenster; die Logik des Baums prüft
// src/renderer/src/session-tree.test.ts, hier nur die Wege durch die echte Oberfläche.
import { appendFile, mkdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from './fixtures.mjs'
import {
  Key, exists, expect, find, findAll, inPage, innerText, keys, main, pointer, restartApp, switchTo, test, waitUntil,
  windows
} from './support/harness.mjs'

const root = process.env.MINIMAP_E2E_ROOT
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
const focusIn = (panel) => inPage((wanted) =>
  !!document.activeElement?.closest(`#sidebar-panel-${wanted} [role="tree"]`), panel)

/** Gehe zu › … über das Menü, im Fenster des Projekts, wie die Kürzel es auslösen. */
const goTo = (id) => main((electron, [name, wanted]) => {
  const window = electron.BrowserWindow.getAllWindows().find((one) => one.getTitle().includes(name))
  electron.Menu.getApplicationMenu().getMenuItemById(wanted).click(undefined, window)
}, [projectName, id])

/** Öffnet das Projekt von der Startseite und wartet, bis das Raster da ist. */
async function openProject() {
  await expect(find('h1=Startseite')).toBeVisible()
  const known = windows()
  await find(`button*=${projectName}`).click()
  const handle = await waitUntil(() => windows().find((candidate) => !known.includes(candidate)),
    { timeoutMsg: 'Es wurde kein neues Fenster geöffnet.' })
  await switchTo(handle)
  await expect(find('button*=Beendet (')).toBeVisible()
}

/** Eine Session, die im Hintergrund läuft und sich deshalb im Vollbild öffnen lässt. */
const background = (id, attachId) => ({
  sessionId: id, id: attachId, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
})

async function showSessions() {
  await tab('sessions').click()
  await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
  await expect(find('#session-tree')).toBeVisible()
}

/** Zurück ins Raster, damit der nächste Fall von dort ausgeht. */
async function backToGrid() {
  const back = find('.context-top button.back')
  if (await exists(back)) await back.click()
  await expect(find('h1=Sessions')).toBeVisible()
}

test.describe('Session-Baum (sessions/42)', () => {
  let seededAgents

  test.beforeAll(async () => {
    seededAgents = await readFile(agentsFile, 'utf8')
    await rm(join(root, 'claude-fehlt'), { force: true })
    const retry = find('button=Erneut prüfen')
    if (await exists(retry)) await retry.click()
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
    await waitUntil(async () => {
      const now = await focusedLabel()
      return !!now && now !== first
    }, { timeoutMsg: 'Pfeil nach unten hat die Zeile nicht gewechselt.' })
    await keys(Key.ArrowUp)
    await waitUntil(async () => (await focusedLabel()) === first, { timeoutMsg: 'Pfeil nach oben kam nicht zurück.' })

    // Der Reiter gilt je Ordner und bleibt über einen Neustart.
    await restartApp()
    await openProject()
    await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
    await expect(find('#session-tree')).toBeVisible()
  })

  test('zeigt die Sessions als Baum, fasst Beendete zusammen und öffnet eine Session im Vollbild', async () => {
    await showSessions()
    // Die Vorlage ist älter als eine Woche; ein frischer Eintrag macht die beendete Session „kürzlich“.
    const finished = transcriptOf(sessionId(3))
    await appendFile(finished, `${JSON.stringify({ type: 'custom-title', sessionId: sessionId(3), customTitle: sessionTitles.finished })}\n`)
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
    await expect(find('.context-top button.back')).toBeVisible()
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
    await expect(find('#session-tree')).not.toBeAttached()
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
      await mkdir(join(scratch, 'issues'), { recursive: true })
      await writeFile(join(scratch, 'spec.md'), '---\ndescription: "Test des Session-Baums."\n---\n# Baum\n')
      await writeFile(join(scratch, 'issues', '01-ansicht.md'), `---
sessions: ["${sessionId(2)}"]
---
# 01: Ansicht prüfen

**What to build:** Die Ansicht.

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] a
`)
      const heading = find('#session-tree li.kind-ticket')
      await expect(heading).toBeVisible({ timeout: 20_000 })
      await expect(heading).toContainText('Baum › 01 Ansicht prüfen', innerText)
      await expect(heading).toHaveAttribute('aria-level', '1')
      await expect(heading).toHaveAttribute('aria-label', 'Baum, Ticket 01 Ansicht prüfen')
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
    await writeFile(join(transcripts, `${childId}.jsonl`),
      line({ type: 'user', timestamp: new Date(now).toISOString(), message: { role: 'user', content: 'Prüfe den Baum.' } }) +
      line({ type: 'custom-title', customTitle: 'Baumkind' }))
    await writeFile(agentsFile, JSON.stringify([...JSON.parse(seededAgents),
      { sessionId: childId, kind: 'interactive', status: 'busy', cwd: project, startedAt: now }]))
    const parent = sessionId(1)
    await appendFile(transcriptOf(parent),
      `${JSON.stringify({
        sessionId: parent, cwd: project, type: 'assistant', timestamp: new Date(now - 2000).toISOString(),
        message: { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_baum42', name: 'Bash',
          input: { command: 'claude --bg --name=baumkind -- "Prüfe den Baum."' } }] }
      })}\n` +
      `${JSON.stringify({
        sessionId: parent, cwd: project, type: 'user', timestamp: new Date(now).toISOString(),
        message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_baum42',
          content: `backgrounded · ${childId.slice(0, 8)} · baumkind` }] }
      })}\n`)

    await expect(treeRow('Baumkind')).toBeVisible({ timeout: 30_000 })
    // „gestartet aus“ kommt erst mit der nächsten Meldung nach der ersten Liste: Das Kind rückt dann unter die Startende.
    const placement = () => inPage((title) => {
      const rows = [...document.querySelectorAll('#session-tree li[role="treeitem"]')]
      const at = rows.findIndex((row) => row.getAttribute('aria-label')?.startsWith(`${title}, `))
      const child = rows[at + 1]
      return [Number(rows[at]?.getAttribute('aria-level')), Number(child?.getAttribute('aria-level')),
        !!child?.getAttribute('aria-label')?.startsWith('Baumkind, ')]
    }, sessionTitles.review)
    await waitUntil(async () => {
      const [parentLevel, childLevel, followsParent] = await placement()
      return followsParent && childLevel === parentLevel + 1
    }, { timeout: 30_000, timeoutMsg: 'Die gestartete Session steht nicht unter der startenden.' })
    // Zugeklappt verschwindet das Kind, aufgeklappt kommt es zurück.
    await treeRow(sessionTitles.review).focus()
    await keys(Key.ArrowLeft)
    await expect(treeRow('Baumkind')).not.toBeAttached()
    await keys(Key.ArrowRight)
    await expect(treeRow('Baumkind')).toBeVisible()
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
    await waitUntil(async () => (await widthOf()) === 332, { timeoutMsg: 'Das Ziehen hat die Breite nicht auf 332 gesetzt.' })
    await waitUntil(async () => (await saved()) === 332, { timeoutMsg: 'settings.json enthält sidebarWidth 332 nicht.' })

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
    await waitUntil(async () => (await saved()) === 252, { timeoutMsg: 'settings.json enthält sidebarWidth 252 nicht.' })
  })
})
