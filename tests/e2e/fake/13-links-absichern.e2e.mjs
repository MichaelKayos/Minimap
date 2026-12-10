import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  exists,
  expect,
  find,
  inPage,
  innerText,
  keys,
  pause,
  pointer,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  explorerRow,
  backToGrid,
  showInFolder,
  menuOf,
  chooseInEntryMenu,
  restoreMenus,
  withDialogs,
  waitForCalls,
  capture
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Links und Öffnen absichern (Feinschliff 18)', () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const received = (attachId) => readFile(join(e2eRoot, `eingabe-${attachId}`), 'utf8')
    let agents

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
    })

    /** Die Mitte eines Textes im Terminal, in Koordinaten des Fensters. */
    const centerOf = (text) =>
      inPage((wanted) => {
        // Aus Puffer und Zellgröße gerechnet: Zeilen im DOM gibt es nur unter Windows, unter macOS zeichnet WebGL.
        const host = document.querySelector('.pane:not(.preview) .host')
        const terminal = host?.minimapTerminal
        const cell = terminal?._core?._renderService?.dimensions?.css?.cell
        const screen = host?.querySelector('.xterm-screen')?.getBoundingClientRect()
        if (!terminal || !cell || !screen) return undefined
        const buffer = terminal.buffer.active
        for (let row = 0; row < terminal.rows; row += 1) {
          const at = (buffer.getLine(buffer.viewportY + row)?.translateToString(true) ?? '').indexOf(wanted)
          if (at < 0) continue
          return {
            x: Math.round(screen.x + (at + wanted.length / 2) * cell.width),
            y: Math.round(screen.y + (row + 0.5) * cell.height)
          }
        }
        return undefined
      }, text)

    /** Fährt über den Text, bis xterm den Link erkannt hat (das Ziel steht dann daneben). */
    async function hoverAndClick(text) {
      let point
      await waitUntil(
        async () => {
          point = await centerOf(text)
          // Erst auf eine leere Zelle derselben Zeile: xterm meldet das Darüberfahren nur beim Wechsel der Zelle.
          await pointer.move(point.x + 300, point.y)
          await pause(50)
          await pointer.move(point.x, point.y)
          await pause(150)
          return exists(find('.link-tip'))
        },
        { timeout: 10000, interval: 300 }
      )
      return point
    }

    /** Klickt an der Stelle, in einer Folge mit der Bewegung: xterm will Drücken und Loslassen auf demselben Link. */
    const clickAt = async (point) => {
      await pointer.move(point.x, point.y)
      await pause(100)
      await pointer.down()
      await pause(50)
      await pointer.up()
    }

    test('fragt vor einem Link, dessen Text ein anderes Ziel nennt, und öffnet einen ehrlichen direkt', async () => {
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...JSON.parse(agents),
          {
            sessionId: '00000000-0000-4000-8000-000000000003',
            id: 'link18',
            kind: 'background',
            status: 'idle',
            cwd: project,
            startedAt: Date.now()
          }
        ])
      )
      const external = await host.mockShell('openUrl')
      try {
        await external.resolveWith(undefined)
        await openProject()
        await find('article.has-live').click()
        await waitUntil(() =>
          received('link18').then(
            () => true,
            () => false
          )
        )
        await waitUntil(async () => !!(await centerOf('docs.example.com/hilfe')))

        // Über dem Link steht sein echtes Ziel.
        const hidden = await hoverAndClick('docs.example.com/hilfe')
        await expect(find('.link-tip')).toHaveText('https://evil.example.net/x', innerText)
        await clickAt(hidden)
        const question = find('dialog.link-question')
        await expect(question).toBeVisible()
        await expect(find('code.address', question)).toHaveText('https://evil.example.net/x', innerText)
        await expect(find('button.cancel', question)).toBeFocused()
        await capture('link-rueckfrage')
        // Bis „Öffnen“ geht nichts an den Browser.
        await pause(300)
        expect(await external.calls()).toEqual([])
        // Esc lehnt ab: nichts öffnet, der Fokus ist zurück im Terminal.
        await keys('Escape')
        await expect(question).not.toBeAttached()
        await expect(find('.pane:not(.preview) .xterm-helper-textarea')).toBeFocused()
        expect(await external.calls()).toEqual([])

        await clickAt(await hoverAndClick('docs.example.com/hilfe'))
        await expect(question).toBeVisible()
        await find('button.confirm', question).click()
        await waitForCalls(external, 1)
        expect(await external.calls()).toEqual([['https://evil.example.net/x']])
        await expect(question).not.toBeAttached()

        // Nennt der Text das Ziel, öffnet der Klick ohne Rückfrage.
        await clickAt(await hoverAndClick('https://example.com/gleich'))
        await waitForCalls(external, 2)
        expect((await external.calls())[1]).toEqual(['https://example.com/gleich'])
        await expect(find('dialog.link-question')).not.toBeAttached()
      } finally {
        await external.restore()
        await writeFile(agentsFile, agents)
        await backToGrid()
      }
    })

    /** Fährt über den Text, bis xterm ihn als Link zeigt (Handzeiger) oder `timeout` um ist. */
    async function hoverFileLink(text, timeout = 10000) {
      let point
      const pointerShown = () => exists(find('.pane:not(.preview) .xterm-cursor-pointer'))
      await waitUntil(
        async () => {
          point = await centerOf(text)
          await pointer.move(point.x + 300, point.y)
          await pause(50)
          await pointer.move(point.x, point.y)
          await pause(150)
          return pointerShown()
        },
        { timeout, interval: 300 }
      ).catch(() => undefined)
      return { point, linked: await pointerShown() }
    }

    test('öffnet einen Dateipfad aus der Ausgabe im Feld daneben und zeigt ihn im Explorer (terminal/59)', async () => {
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...JSON.parse(agents),
          {
            sessionId: '00000000-0000-4000-8000-000000000003',
            id: 'datei55',
            kind: 'background',
            status: 'idle',
            cwd: project,
            startedAt: Date.now()
          }
        ])
      )
      const external = await host.mockShell('openUrl')
      try {
        await external.resolveWith(undefined)
        await openProject()
        await find('article.has-live').click()
        await waitUntil(() =>
          received('datei55').then(
            () => true,
            () => false
          )
        )
        await waitUntil(async () => !!(await centerOf('src/navigation.ts')))

        // Einen Pfad, den es nicht gibt, zeigt das Terminal nicht als Link.
        expect((await hoverFileLink('fehlt/weg.ts', 2000)).linked).toBe(false)

        // Unterstrichen und mit Handzeiger, ohne Tooltip; ein Klick öffnet die Datei im Feld daneben.
        const { point, linked } = await hoverFileLink('src/navigation.ts')
        expect(linked).toBe(true)
        expect(await exists(find('.link-tip'))).toBe(false)
        await clickAt(point)
        await expect(find('.file-preview')).toBeVisible()
        await expect(find('header .path')).toHaveText('src/navigation.ts', innerText)
        await expect(find('.pane:not(.preview) .host')).toBeVisible()
        await expect(find('[role="treeitem"][title="src/navigation.ts"][aria-selected="true"]')).toBeVisible()
        expect(await external.calls()).toEqual([])
      } finally {
        await external.restore()
        await writeFile(agentsFile, agents)
        await backToGrid()
      }
    })

    test('springt beim Klick auf pfad:zeile:spalte und pfad:zeile zu dieser Stelle im Editor (terminal/60)', async () => {
      const lines = Array.from({ length: 80 }, (_, index) => `export const zeile${index + 1} = ${index + 1}`)
      const file = join(project, 'src', 'zeilen.ts')
      await writeFile(file, lines.join('\n') + '\n')
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...JSON.parse(agents),
          {
            // Wie die Fälle davor eine Session der Fixtures, die nicht archiviert ist (…0004 ist es: keine Kachel).
            sessionId: '00000000-0000-4000-8000-000000000003',
            id: 'zeile56',
            kind: 'background',
            status: 'idle',
            cwd: project,
            startedAt: Date.now()
          }
        ])
      )
      try {
        await openProject()
        await find('article.has-live').click()
        await waitUntil(() =>
          received('zeile56').then(
            () => true,
            () => false
          )
        )
        await waitUntil(async () => !!(await centerOf('src/zeilen.ts:42:7')))

        const { point, linked } = await hoverFileLink('src/zeilen.ts:42:7')
        expect(linked).toBe(true)
        await clickAt(point)
        await expect(find('.file-preview')).toBeVisible()
        await expect(find('header .path')).toHaveText('src/zeilen.ts', innerText)

        // Die Schreibmarke steht in Zeile 42 an Spalte 7, die Zeile oben im Bild.
        const offset = lines.slice(0, 41).join('\n').length + 1 + 6
        await waitUntil(async () => {
          const caret = await inPage(() => document.querySelector('.file-preview textarea')?.selectionStart)
          return caret === offset
        })
        const { top, height, scrolled } = await inPage(() => {
          const scroller = document.querySelector('.file-preview .body')
          return { top: scroller.scrollTop, height: scroller.clientHeight, scrolled: scroller.scrollHeight }
        })
        if (scrolled > height) {
          const lineTop = 12 + 41 * 22
          expect(lineTop - top).toBeGreaterThanOrEqual(0)
          expect(lineTop - top).toBeLessThan(height / 3)
        }

        // pfad:zeile ohne Spalte: Die Schreibmarke steht am Anfang der Zeile 20, im schon offenen Feld.
        const line20 = await hoverFileLink('src/zeilen.ts:20')
        expect(line20.linked).toBe(true)
        await clickAt(line20.point)
        const start = lines.slice(0, 19).join('\n').length + 1
        await waitUntil(async () => {
          const caret = await inPage(() => document.querySelector('.file-preview textarea')?.selectionStart)
          return caret === start
        })
        expect(await inPage(() => document.querySelectorAll('.file-preview').length)).toBe(1)
      } finally {
        await writeFile(agentsFile, agents)
        await backToGrid()
        await rm(file, { force: true })
      }
    })

    test('fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe', async () => {
      const script = join(project, 'start18.bat')
      await writeFile(script, '@echo off\r\necho Hallo\r\n')
      const openPath = await host.mockShell('openPath')
      const showItem = await host.mockShell('reveal')
      try {
        await openPath.resolveWith(null)
        await withDialogs(async ({ message }) => {
          await openProject()
          // Abbrechen: nichts startet, nichts wird gezeigt.
          await message.resolveWith(2)
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(message, 1)
          const [, options] = (await message.calls())[0]
          expect(options.message).toBe('„start18.bat“ kann ein Programm starten. Trotzdem öffnen?')
          expect(options.buttons).toEqual([showInFolder, 'Öffnen', 'Abbrechen'])
          expect(options.defaultId).toBe(0)
          expect(options.cancelId).toBe(2)
          await pause(300)
          expect(await openPath.calls()).toEqual([])
          expect(await showItem.calls()).toEqual([])

          // Die Vorgabe zeigt die Datei im Ordner, statt sie zu starten.
          await message.resolveWith(0)
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(showItem, 1)
          expect(await openPath.calls()).toEqual([])

          // Erst „Öffnen“ startet sie.
          await message.resolveWith(1)
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(openPath, 1)
          expect((await openPath.calls())[0]?.[0]).toMatch(/start18\.bat$/)
        })
      } finally {
        await restoreMenus()
        await openPath.restore()
        await showItem.restore()
        await rm(script, { force: true })
      }
    })
  })
})
