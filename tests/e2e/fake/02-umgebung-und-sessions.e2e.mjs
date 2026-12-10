import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { lastReply, projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  expectOnlyWindows,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  page,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  projectCard,
  explorerRow,
  sessionHeading,
  backToGrid,
  listBack,
  sidebarTab,
  treeRow,
  listEntry,
  endedButton,
  openFolder,
  startTitle,
  copyContents,
  expectWindows,
  watchFocus,
  showStartPage,
  withDialogs,
  pick,
  assetShot,
  capture
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject, start, startPage }) => {
  test('öffnet die Umgebung einmal und zeigt Sessions nach Status', async () => {
    await startPage()
    await expect(projectCard()).toContainText('3 Sessions', innerText)
    // Erster Start: Logo und zwei Sätze, was Minimap tut und was als Nächstes (L8, U4).
    await expect(find('.start .logo')).toBeVisible()
    await expect(find('.start .intro')).toHaveText(
      'Minimap zeigt alle Sessions von Claude Code in einem Ordner. Öffne einen Ordner, um zu beginnen.',
      innerText
    )
    await assetShot('startseite')
    if (process.env.MINIMAP_E2E_SCREENSHOTS) {
      // Der temporäre Pfad kann den lokalen Benutzernamen enthalten.
      await inPage((name) => {
        const paths = Array.from(document.querySelectorAll('.card .path'))
        const path = paths.find((el) => el.textContent.endsWith(name))
        if (!path) throw new Error('Pfad der Beispielumgebung fehlt.')
        path.textContent = `/Projekte/${name}`
      }, projectName)
      await capture('startseite')
    }

    const projectWindow = await openProject()
    const counts = find('[aria-label="Sessions je Status"]')
    await expect(counts).toContainText('1 braucht dich', innerText)
    await expect(counts).toContainText('1 läuft', innerText)
    await expect(counts).not.toContainText('beendet', innerText)
    await expect(sessionHeading(sessionTitles.active)).toBeVisible()
    await expect(sessionHeading(sessionTitles.finished)).not.toBeAttached()
    await expect(endedButton()).toHaveText('Beendet (1)', innerText)
    const titles = (await findAll('main h2').allInnerTexts()).map((title) => title.trim())
    expect(titles).toEqual([sessionTitles.review, sessionTitles.active])
    await expect(explorerRow('README.md')).toBeVisible()
    await capture('session-raster')

    start.window = await showStartPage()
    await expectWindows(startTitle, projectName)
    // Die echte IPC-Verarbeitung läuft weiter. Nur der native Finder-Dialog liefert einen Testordner.
    await withDialogs(async ({ choose }) => {
      await pick(choose, project)
      const expectFocused = await watchFocus(projectName)
      await openFolder().click()
      await expectFocused()
      await expectWindows(projectName)
    })
    expectOnlyWindows(projectWindow)
  })

  test('hält den Tastaturfokus im schmalen Explorer und führt ihn beim Zurückgehen ins Raster', async () => {
    await openProject()
    await host.viewport.set(650, 760)
    const toggle = () => find('.sidebar-toggle')
    const tree = () => find('#environment-explorer [role="tree"]')
    const preview = () => find('.file-preview [aria-label="Inhalt der Datei"]')
    try {
      await toggle().click()
      // Der Fokus steht gleich im Baum: Pfeiltasten und Tippen wirken sofort (dateien/23).
      await expect(tree()).toBeFocused()
      await inPage(() => document.querySelector('.new-session').focus())
      // Der Rest des Fensters ist `inert`: Der Fokus bleibt im Baum.
      await expect(tree()).toBeFocused()

      // Die Suche steht in der Titelzeile (app-rahmen/28), die bei offener Schublade `inert` ist: Das Kürzel (der Eintrag im Menü) öffnet sie.
      await host.menu.click(['Datei', 'Datei suchen …'], { window: projectName })
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys(Key.Escape)
      await expect(toggle()).toHaveAttribute('aria-expanded', 'true')

      // Eine Datei im Feld ist ausgegraut (aria-disabled): Playwright klickt sie nur mit `force`, die Maus kann es (app-rahmen/39).
      await explorerRow('README.md').click({ force: true })
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()
      await toggle().click()
      await explorerRow('README.md').click({ force: true })
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()

      await backToGrid()
      const archive = () => find('button*=Archiv (')
      await archive().click()
      await expect(find('.archive h1')).toBeFocused()
      await listBack().click()
      await expect(archive()).toBeFocused()
    } finally {
      await host.viewport.clear()
    }
  })

  test('zeigt das Transkript und führt archivierte Sessions im Archiv', async () => {
    await openProject()
    await endedButton().click()
    // Je Eintrag Datum und eine Zeile der letzten Nachricht (Feinschliff 16, U13).
    const entry = listEntry(sessionTitles.finished)
    await expect(find('time', entry)).toHaveText(/\d/, innerText)
    await expect(find('.last-message', entry)).toHaveText(lastReply, innerText)
    await find('button.title', entry).click()
    const history = find('[aria-label="Verlauf"]')
    await expect(history).toContainText(lastReply, innerText)
    await expect(find(`h1=${sessionTitles.finished}`)).toBeVisible()
    // Nachrichten beider Seiten erscheinen als Markdown.
    await expect(find('.message.user strong', history)).toHaveText('zuletzt geöffneten', innerText)
    await expect(find('.message.assistant h2', history)).toHaveText('Plan für die Startseite', innerText)
    await expect(findAll('.message.assistant li', history)).toHaveCount(2)
    await expect(find('.message.assistant pre span[style*="color"]', history)).toBeVisible()
    // Code-Blöcke haben Zeilennummern, je Block ab 1; der Text daneben nicht.
    expect(
      await inPage(() =>
        [...document.querySelectorAll('[aria-label="Verlauf"] .message.assistant pre')].map((pre) => ({
          reset: getComputedStyle(pre.querySelector('code')).counterReset,
          numbers: [...pre.querySelectorAll('.line')].map((line) => getComputedStyle(line, '::before').content)
        }))
      )
    ).toEqual([
      { reset: 'line 0', numbers: ['counter(line)', 'counter(line)'] },
      { reset: 'line 0', numbers: ['counter(line)'] }
    ])
    expect(
      await inPage(
        () =>
          getComputedStyle(document.querySelector('[aria-label="Verlauf"] .message.assistant li'), '::before').content
      )
    ).toBe('none')
    const copied = await copyContents('[aria-label="Verlauf"] .message.assistant pre')
    expect(copied.trimEnd()).toBe('export const recent = []\nexport const pinned = []')
    const external = await host.mockShell('openUrl')
    try {
      await external.resolveWith(undefined)
      const address = page().url()
      await find('a=Doku', history).click()
      await waitUntil(async () => (await external.calls()).length > 0, {
        timeoutMsg: 'Der Link ging nicht an den Browser.'
      })
      expect(await external.calls()).toEqual([['https://example.invalid/startseite']])
      expect(page().url()).toBe(address)
    } finally {
      await external.restore()
    }
    await capture('leseansicht')

    await backToGrid()
    // Mit Zahl; ein Eintrag öffnet die Leseansicht (U13).
    await find('button=Archiv (1)').click()
    await expect(find('h1=Archiv')).toBeVisible()
    await find('button.title', listEntry(sessionTitles.archived)).click()
    await expect(find(`h1=${sessionTitles.archived}`)).toBeVisible()
    // Sie kommt in ein neues Feld neben der Leseansicht von eben (terminal/35).
    await expect(find('section.field.active [aria-label="Verlauf"]')).toContainText(
      'Die Skizze hält die Ansichten',
      innerText
    )
    await backToGrid()
    await expect(sessionHeading(sessionTitles.active)).toBeVisible()
  })

  test('schließt mit Esc nur die Rückfrage zum Beenden, die Leseansicht bleibt (app-rahmen/34)', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    try {
      // Die arbeitende Session läuft im Hintergrund statt in einem Terminal: Nur dann fragt Beenden.
      const sessionId = '00000000-0000-4000-8000-000000000002'
      const background = {
        sessionId,
        id: 'demo0034',
        kind: 'background',
        status: 'busy',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(
        agentsFile,
        JSON.stringify([...JSON.parse(agents).filter((agent) => agent.sessionId !== sessionId), background])
      )
      await openProject()
      await endedButton().click()
      await find('button.title', listEntry(sessionTitles.finished)).click()
      await expect(find(`h1=${sessionTitles.finished}`)).toBeVisible()
      // Der Hauptprozess liest `agents.json` nur alle 2 s; ein wiederverwendetes Fenster kennt noch den alten Stand.
      // Das Fenster hängt sich gleich selbst an (stores/terminals.ts, syncWithSessions): Dann heißt der Ort `app`.
      // Für die Rückfrage zählt beides (shared/session.ts, runsInBackground).
      await waitUntil(
        () =>
          inPage(
            async (id) =>
              (await window.minimap.sessions.list()).sessions.some(
                (session) =>
                  session.id === id &&
                  session.status === 'running' &&
                  (session.location === 'background' || session.location === 'app')
              ),
            sessionId
          ),
        { timeoutMsg: 'Der Hauptprozess sieht die Session nicht im Hintergrund laufen.' }
      )
      await host.quit()
      const question = find('dialog.quit-question')
      await expect(question).toBeVisible()
      await keys(Key.Escape)
      await expect(question).not.toBeAttached()
      await expectWindows(projectName)
      await expect(find(`h1=${sessionTitles.finished}`)).toBeVisible()
      await expect(find('[aria-label="Verlauf"]')).toContainText(lastReply, innerText)
      await backToGrid()
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('lässt die Stelle stehen, wenn darüber Nachrichten als Markdown erscheinen', async () => {
    const root = e2eRoot
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${sessionId}.jsonl`)
    const original = await readFile(transcript, 'utf8')
    const count = 20
    const origin = { sessionId, cwd: project, timestamp: new Date().toISOString() }
    // Als Markdown ist jede Nachricht anders hoch als im Klartext.
    const lines = /** @type {object[]} */ (
      Array.from({ length: count }, (_, index) => ({
        ...origin,
        type: 'assistant',
        message: {
          role: 'assistant',
          model: 'claude-sonnet-5-5',
          content: [
            {
              type: 'text',
              text: `## Abschnitt ${index + 1}\n\nText\n\n- eins\n- zwei\n\n` + '```ts\nconst wert = 1\n```'
            }
          ]
        }
      }))
    )
    lines.push({ type: 'custom-title', sessionId, customTitle: sessionTitles.finished })
    const plain = () => inPage(() => document.querySelectorAll('.message.plain').length)
    const held = () => inPage(() => window.heldRendering.length)
    try {
      await writeFile(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
      await openProject()
      // Die Antworten des Arbeits-Threads warten, bis der Test sie freigibt.
      await inPage(() => {
        const Original = window.Worker
        window.originalWorker = Original
        window.heldRendering = []
        window.Worker = class extends Original {
          set onmessage(handler) {
            super.onmessage = (event) => window.heldRendering.push(() => handler.call(this, event))
          }
        }
      })
      await endedButton().click()
      await find('button.title', listEntry(sessionTitles.finished)).click()
      await waitUntil(async () => (await plain()) === count && (await held()) === 1)

      // Die neuesten fünf sind dargestellt, die älteren noch Klartext.
      await inPage(() => {
        window.heldRendering.shift()()
      })
      await waitUntil(async () => (await plain()) === count - 5 && (await held()) === 1)
      // Gelesen wird die älteste dargestellte, mit Klartext darüber.
      const before = await inPage(() => {
        const chat = document.querySelector('[aria-label="Verlauf"]')
        const anchor = document.querySelectorAll('.message')[15]
        chat.scrollTop += anchor.getBoundingClientRect().top - chat.getBoundingClientRect().top - 10
        return {
          top: anchor.getBoundingClientRect().top,
          fromEnd: chat.scrollHeight - chat.scrollTop - chat.clientHeight
        }
      })
      // Sonst folgte die Ansicht dem Ende.
      expect(before.fromEnd).toBeGreaterThan(40)

      await waitUntil(async () => {
        await inPage(() => window.heldRendering.splice(0).forEach((deliver) => deliver()))
        return (await plain()) === 0
      })
      const after = await inPage(() => document.querySelectorAll('.message')[15].getBoundingClientRect().top)
      expect(Math.abs(after - before.top)).toBeLessThan(2)
    } finally {
      await inPage(() => {
        window.heldRendering?.splice(0).forEach((deliver) => deliver())
        if (window.originalWorker) window.Worker = window.originalWorker
      })
      await writeFile(transcript, original)
    }
  })

  test('führt beendete Sessions hinter „Beendet“ und bringt eine fortgesetzte ins Raster', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const finishedId = '00000000-0000-4000-8000-000000000003'
    try {
      // Ins Vollbild kommt nur eine Session im Hintergrund.
      const background = {
        sessionId: '00000000-0000-4000-8000-000000000002',
        id: 'demo0021',
        kind: 'background',
        status: 'busy',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), background]))
      await openProject()
      // Weder im Raster noch in den Wegen zu einer anderen Session aus dem Vollbild.
      await expect(sessionHeading(sessionTitles.finished)).not.toBeAttached()
      await expect(endedButton()).toHaveText('Beendet (1)', innerText)
      await sessionHeading(sessionTitles.active).click()
      await expect(find('header.bar')).toBeVisible()
      // „Session daneben öffnen“ bietet nur die Sessions des Rasters an.
      await find('.fullscreen:not(.hidden) button.split-session').click()
      const picker = find('//*[@role="dialog"][.//h1[normalize-space(.)="Session daneben öffnen"]]')
      await expect(find('[data-session="00000000-0000-4000-8000-000000000001"]', picker)).toBeVisible()
      await expect(find(`[data-session="${finishedId}"]`, picker)).not.toBeAttached()
      await keys(Key.Escape)
      await expect(picker).not.toBeAttached()
      // Zur wartenden Session über den Session-Baum der Seitenleiste; die beendete steht dort nicht offen.
      await sidebarTab('sessions').click()
      await expect(treeRow(sessionTitles.review)).toBeVisible()
      await expect(treeRow(sessionTitles.finished)).not.toBeAttached()
      await treeRow(sessionTitles.review).click()
      await expect(find(`h1=${sessionTitles.review}`)).toBeVisible()
      await expect(treeRow(sessionTitles.review)).toHaveAttribute('aria-current', 'true')
      await sidebarTab('explorer').click()
      await backToGrid()

      // Die Liste: nur beendete, nicht archivierte.
      await endedButton().click()
      await expect(find('h1=Beendet')).toBeVisible()
      await expect(listEntry(sessionTitles.finished)).toBeVisible()
      await expect(find(`*=${sessionTitles.archived}`)).not.toBeAttached()

      // Scheitert das Fortsetzen, bleibt der Eintrag samt Meldung.
      await find('button=Fortsetzen').click()
      await expect(find('[role="alert"]')).toContainText('Fortsetzen nicht möglich', innerText)
      await expect(listEntry(sessionTitles.finished)).toBeVisible()

      // Läuft sie danach, verschwindet sie aus der Liste und steht im Raster.
      const agent = {
        sessionId: finishedId,
        id: 'fortgesetzt',
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), background, agent]))
      await expect(find('p=Keine beendeten Sessions.')).toBeVisible()
      await listBack().click()
      await expect(sessionHeading(sessionTitles.finished)).toBeVisible()
      await expect(endedButton()).toHaveText('Beendet (0)', innerText)
      await expect(endedButton()).toBeDisabled()
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('bringt die Art eines gescheiterten Fortsetzens über das echte IPC in die Oberfläche (technik/164)', async () => {
    await openProject()
    await endedButton().click()
    await expect(listEntry(sessionTitles.finished)).toBeVisible()
    // Der Ersatz für Claude Code verlangt bei `--bg --resume` die Bestätigung des Ordners.
    await find('button=Fortsetzen').click()
    const alert = find('[role="alert"][data-failure-kind]')
    await expect(alert).toHaveAttribute('data-failure-kind', 'workspace-trust')
    await expect(alert).toContainText('Claude Code verlangt eine Bestätigung für diesen Ordner.', innerText)
    await expect(alert).not.toContainText('Das hat nicht geklappt', innerText)
    await listBack().click()
  })
})
