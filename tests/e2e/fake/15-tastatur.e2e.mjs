import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from '../fixtures/fixtures.mjs'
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
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  backToGrid,
  listBack,
  isWindows,
  isMac,
  withDialogs,
  waitForCalls,
  liveText
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Mit der Tastatur durch die App (Feinschliff 13)', () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const received = (attachId) => readFile(join(e2eRoot, `eingabe-${attachId}`), 'utf8')
    const tile = () => find('article.has-live')
    const terminalFocused = () =>
      waitUntil(() => inPage(() => document.activeElement?.className === 'xterm-helper-textarea'), {
        timeoutMsg: 'Das Terminal hat den Fokus nicht.'
      })
    let agents

    async function runInBackground(attachId) {
      const agent = {
        sessionId: '00000000-0000-4000-8000-000000000003',
        id: attachId,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
    }
    const attachStarted = (attachId) =>
      waitUntil(() =>
        received(attachId).then(
          () => true,
          () => false
        )
      )

    /**
     * Ein echter Tastendruck im Fenster der Umgebung, wie von der Tastatur: Er
     * geht erst an die Seite und nur, wenn sie ihn nicht abfängt, ans Menü.
     */
    const press = (keyCode, modifiers) => host.window.pressKey(projectName, keyCode, modifiers)
    const ctrlShift = ['control', 'shift']

    async function backToTerminal() {
      if (await find('h1=Sessions').isVisible()) await tile().click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await find('.pane:not(.preview) .host').click()
      await terminalFocused()
    }

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
    })

    // Unter macOS gilt Cmd, das xterm.js nicht anfasst; echte Tasten erreichen
    // das Menü von macOS im Test nicht. Die Werte prüft dort `menu-template.test.ts`.
    ;(isWindows ? test : test.skip)(
      'führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt',
      async () => {
        await runInBackground('kuerzel13')
        await openProject()
        await tile().click()
        await attachStarted('kuerzel13')
        await backToTerminal()
        const before = await received('kuerzel13')
        await withDialogs(async ({ choose }) => {
          // Strg+Umschalt+G: zurück ins Raster.
          await press('G', ctrlShift)
          await expect(find('h1=Sessions')).toBeVisible()
          await expect(find('.pane:not(.preview) .host')).not.toBeVisible()

          // Strg+Umschalt+S: der Reiter „Sessions“ der Seitenleiste, der Fokus im Baum (sessions/42).
          await backToTerminal()
          await press('S', ctrlShift)
          await expect(find('#sidebar-tab-sessions')).toHaveAttribute('aria-selected', 'true')
          await waitUntil(() => inPage(() => !!document.activeElement?.closest('#session-tree')), {
            timeoutMsg: 'Der Fokus steht nicht im Session-Baum.'
          })
          // Strg+Umschalt+E: zurück zum Explorer, der Fokus in seinem Baum.
          await press('E', ctrlShift)
          await expect(find('#sidebar-tab-explorer')).toHaveAttribute('aria-selected', 'true')
          await waitUntil(
            () => inPage(() => !!document.activeElement?.closest('#sidebar-panel-explorer [role="tree"]')),
            { timeoutMsg: 'Der Fokus steht nicht im Explorer.' }
          )

          // Strg+Umschalt+D: rechts ein neues, leeres Feld (app-rahmen/38); sein ✕ schließt es wieder.
          await backToTerminal()
          await press('D', ctrlShift)
          await expect(find('h1=Leeres Feld')).toBeVisible()
          await find('section.field.active button.close-pane').click()
          await expect(findAll('section.field')).toHaveCount(1)

          // Strg+Umschalt+O: die Ordnerauswahl (Strg+O allein bleibt bei claude).
          await backToTerminal()
          await press('O', ctrlShift)
          await waitForCalls(choose, 1)

          // Strg+Umschalt+A: die Session, die dich braucht.
          await backToTerminal()
          await press('A', ctrlShift)
          // Sie kommt in ein neues Feld neben dem Terminal (terminal/35).
          await expect(find('section.field.active h1.title')).toContainText(sessionTitles.review, innerText)
        })
        // Nichts davon kam als Zeichen bei claude an.
        await pause(300)
        expect(await received('kuerzel13')).toBe(before)

        // Gegenprobe: Strg+O ohne Umschalt geht weiter an claude (^O).
        await press('G', ctrlShift)
        await expect(find('h1=Sessions')).toBeVisible()
        await backToTerminal()
        await press('O', ['control'])
        await waitUntil(async () => (await received('kuerzel13')) === `${before}\x0f`, {
          timeoutMsg: 'Strg+O kam nicht bei claude an.'
        })
      }
    )

    // Echte Tasten: Strg+Alt+Pfeil erreicht das Menü auch aus dem Terminal und geht nicht an claude (app-rahmen/41).
    ;(isWindows ? test : test.skip)(
      'Strg+Alt+Pfeil wechselt aus einem Terminal das Feld, ohne dass die PTY etwas bekommt (app-rahmen/41)',
      async () => {
        await runInBackground('feld41')
        await openProject()
        await tile().click()
        await attachStarted('feld41')
        await backToTerminal()
        const before = await received('feld41')
        const activeIndex = () =>
          inPage(() =>
            [...document.querySelectorAll('section.field')].findIndex((field) => field.classList.contains('active'))
          )
        // Strg+Umschalt+D teilt rechts: Das neue, leere Feld ist aktiv.
        await press('D', ctrlShift)
        await expect(find('h1=Leeres Feld')).toBeVisible()
        await waitUntil(async () => (await activeIndex()) === 1, { timeoutMsg: 'Das leere Feld ist nicht aktiv.' })
        // Strg+Alt+Links: zurück ins Terminal links.
        await press('Left', ['control', 'alt'])
        await waitUntil(async () => (await activeIndex()) === 0, {
          timeoutMsg: 'Strg+Alt+Links hat das Feld nicht gewechselt.'
        })
        await terminalFocused()
        // Die Ansage nennt Nummer, Zahl der Felder und Titel (das nachgebaute attach liefert hier noch keinen Status).
        await waitUntil(async () => (await liveText()).startsWith('Feld 1 von 2: '), {
          timeoutMsg: `Die Ansage fehlt: „${await liveText()}“`
        })
        // Aus dem Terminal heraus nach rechts, und ohne Nachbarn nach oben: nichts.
        await press('Right', ['control', 'alt'])
        await waitUntil(async () => (await activeIndex()) === 1, {
          timeoutMsg: 'Strg+Alt+Rechts hat das Feld nicht gewechselt.'
        })
        await press('Left', ['control', 'alt'])
        await waitUntil(async () => (await activeIndex()) === 0, {
          timeoutMsg: 'Strg+Alt+Links hat das Feld nicht gewechselt.'
        })
        await press('Up', ['control', 'alt'])
        await pause(200)
        expect(await activeIndex()).toBe(0)
        // Strg+Umschalt+W schließt das aktive Feld; das Terminal links bleibt allein zurück.
        await press('Right', ['control', 'alt'])
        await waitUntil(async () => (await activeIndex()) === 1, {
          timeoutMsg: 'Strg+Alt+Rechts hat das Feld nicht gewechselt.'
        })
        await press('W', ctrlShift)
        await expect(findAll('section.field')).toHaveCount(1)
        await pause(300)
        // Nichts davon kam als Zeichen bei claude an.
        expect(await received('feld41')).toBe(before)
      }
    )

    test('zeigt die Kürzel in den Tooltips', async () => {
      await runInBackground('tooltip13')
      await openProject()
      const mod = isMac ? 'Cmd' : 'Ctrl'
      await expect(find('.new-session')).toHaveAttribute(
        'title',
        `Klick oder ${mod}+N startet sofort, Alt+Klick oder ${mod}+Shift+N öffnet die Optionen`
      )
      await tile().click()
      // Das Kürzel Strg+Umschalt+S gehört dem Reiter „Sessions“ der Seitenleiste (sessions/42).
      await expect(find('#sidebar-tab-sessions')).toHaveAttribute('title', `Work (${mod}+Shift+S)`)
      // Strg+Umschalt+D teilt rechts, Strg+Umschalt+U unten (app-rahmen/38); das ⋯-Menü nennt die Kürzel.
      await find('header.bar button.pane-more').click()
      await expect(find('.context-menu')).toContainText('Rechts teilen', innerText)
      await expect(find('.context-menu')).toContainText(`${mod}+Shift+D`, innerText)
      await expect(find('.context-menu')).toContainText(`${mod}+Shift+U`, innerText)
      await keys(Key.Escape)
      // Strg+Umschalt+G nennt der Knopf zurück der Listen „Beendet“ und „Archiv“; aus dem Vollbild gibt es nur noch das Kürzel.
      await backToGrid()
      // Vor „Beendet“ steht jetzt „Workspace öffnen“ (app-rahmen/43).
      await find('.list-buttons button:not([disabled]):not(.open-layout):not(.workspace-options)').click()
      await expect(listBack()).toHaveAttribute('title', `Zurück zu den Sessions (${mod}+Shift+G)`)
      await listBack().click()
      await expect(find('h1=Sessions')).toBeVisible()

      // Auf Englisch dieselben Kürzel.
      const chooseLanguage = (label) => host.menu.chooseRadio(label)
      const fixed = await host.language.get()
      await host.language.unset()
      try {
        await chooseLanguage('English')
        await expect(find('.new-session')).toHaveAttribute(
          'title',
          `Click or press ${mod}+N to start right away. Alt+click or ${mod}+Shift+N opens the options.`
        )
        await expect(findAll('#sidebar-panel-sessions .view-row .name')).toHaveText([
          'Workspace',
          'All sessions',
          'Feature Backlog',
          'Inbox'
        ])
        await expect(find('[data-workspace-side]')).toHaveAttribute('title', 'Switch Workspace')
        await find('.list-buttons button:not([disabled]):not(.open-layout):not(.workspace-options)').click()
        await expect(listBack()).toHaveAttribute('title', `Back to sessions (${mod}+Shift+G)`)
        await listBack().click()
        await expect(find('h1=Sessions')).toBeVisible()
      } finally {
        await chooseLanguage('Deutsch')
        await host.language.set(fixed)
      }
    })
  })
})
