// Auswahl und Links in den vorhandenen Terminals (terminal/69).
import { expect, find, inPage, Key, keys, pause, pointer, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { isMac, waitForCalls } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

const shellHost = '.shell-pane .stage .host'
const sessionHost = '.pane:not(.preview) .host'
const longLine = 'Auswahl 漢字 e\u0301 🧭 ' + 'z'.repeat(290) + ' Ende'
const anchor = 'Anker 1120'
const originalWidth = 1030
const wideWidth = 1280
const height = 800

/** Schreibt am Renderer-Eingang, damit die Folge auf jeder PTY-Plattform dieselbe ist. */
function writeOutput(selector, ...chunks) {
  return inPage(
    async ({ selector, chunks }) => {
      const terminal = document.querySelector(selector)?.minimapTerminal
      if (!terminal) throw new Error('Das Terminal fehlt.')
      for (const chunk of chunks) await new Promise((done) => terminal.write(chunk, done))
    },
    { selector, chunks }
  )
}

/** Das erste sichtbare Pufferstück, unabhängig vom Zeichner (DOM oder WebGL). */
function scrollState(selector, needle) {
  return inPage(
    ({ selector, needle }) => {
      const terminal = document.querySelector(selector)?.minimapTerminal
      const buffer = terminal?.buffer.active
      if (!buffer) return undefined
      if (needle) {
        for (let row = 0; row < buffer.length; row += 1) {
          if (buffer.getLine(row)?.translateToString(true) === needle) {
            terminal.scrollToLine(row)
            break
          }
        }
      }
      return {
        cols: terminal.cols,
        before: buffer.getLine(0)?.translateToString(true),
        top: buffer.getLine(buffer.viewportY)?.translateToString(true),
        viewport: buffer.viewportY,
        base: buffer.baseY
      }
    },
    { selector, needle }
  )
}

function selectLongLine(selector) {
  return inPage((selector) => {
    const terminal = document.querySelector(selector)?.minimapTerminal
    const buffer = terminal?.buffer.active
    if (!buffer) return undefined
    for (let row = buffer.viewportY; row < buffer.viewportY + terminal.rows; row += 1) {
      if (!buffer.getLine(row)?.translateToString(true).startsWith('Auswahl ')) continue
      let last = row
      while (buffer.getLine(last + 1)?.isWrapped) last += 1
      terminal.focus()
      terminal.selectLines(row, last)
      return { rows: last - row + 1, selection: terminal.getSelection().trimEnd() }
    }
    return undefined
  }, selector)
}

/** Koordinaten wie beim Link-Anbieter, ohne eine DOM-Zeile vorauszusetzen. */
function linkPosition(text) {
  return inPage((text) => {
    const element = document.querySelector('.shell-pane .stage .host')
    const terminal = element?.minimapTerminal
    const screen = element?.querySelector('.xterm-screen')?.getBoundingClientRect()
    const cell = terminal?._core?._renderService?.dimensions?.css?.cell
    if (!terminal || !screen || !cell) return undefined
    const buffer = terminal.buffer.active
    for (let row = 0; row < terminal.rows; row += 1) {
      const col = (buffer.getLine(buffer.viewportY + row)?.translateToString(true) ?? '').indexOf(text)
      if (col >= 0)
        return { x: screen.x + (col + text.length / 2) * cell.width, y: screen.y + (row + 0.5) * cell.height }
    }
    return undefined
  }, text)
}

nordlicht(({ openProject }) => {
  for (const kind of ['Shell', 'Session']) {
    test(`${kind} behält lange Unicode-Ausgabe beim Scrollen und kopiert die umgebrochene Auswahl`, async () => {
      await openProject()
      await host.viewport.set(originalWidth, height)
      const selector = kind === 'Shell' ? shellHost : sessionHost
      const previousClipboard = await host.clipboard.read()
      try {
        if (kind === 'Shell') {
          await find('.new-actions button.new-terminal').click()
          await expect(find('.shell-pane .connecting')).not.toBeAttached()
        } else {
          await find('article.has-live').first().click()
          await expect(find('.pane:not(.preview) .start-steps')).not.toBeVisible()
        }
        await expect(find(`${selector} .xterm-screen`)).toBeVisible()

        const initial = Array.from({ length: 1119 }, (_, i) => `Anker ${i + 1}\r\n`).join('')
        const tail = Array.from({ length: 80 }, (_, i) => `Danach ${i + 1}\r\n`).join('')
        // Eine UTF-16-Grenze liegt mitten im Emoji. Beide Chunks gelangen geordnet an xterm.js.
        const split = longLine.indexOf('🧭') + 1
        await writeOutput(
          selector,
          '\r\n' + initial + anchor + '\r\n' + longLine.slice(0, split),
          longLine.slice(split) + '\r\n' + tail
        )
        const before = await scrollState(selector, anchor)
        expect(before?.viewport).toBeGreaterThan(0)
        expect(before?.viewport).toBeLessThan(before?.base ?? 0)
        expect(before?.top).toBe(anchor)
        expect(before?.before).toMatch(/^Anker [1-9]\d+$/)
        expect((await selectLongLine(selector))?.selection).toBe(longLine)

        // Weitere Ausgabe zieht den Leser nicht ans Ende. Nach dem Ändern der Breite lässt sich
        // dieselbe Stelle wieder aufsuchen; die Zeile lässt sich dort vollständig auswählen.
        await writeOutput(selector, 'Spätere Ausgabe\r\n')
        expect((await scrollState(selector, undefined))?.top).toBe(anchor)
        await host.viewport.set(wideWidth, height)
        await waitUntil(async () => ((await scrollState(selector, undefined))?.cols ?? 0) > (before?.cols ?? 0))
        await host.viewport.set(originalWidth, height)
        await waitUntil(async () => (await scrollState(selector, undefined))?.cols === before?.cols)
        expect((await scrollState(selector, anchor))?.top).toBe(anchor)
        const selected = await selectLongLine(selector)
        expect(selected?.rows).toBeGreaterThan(1)
        expect(selected?.selection).toBe(longLine)

        await expect(find(`${selector} .xterm-helper-textarea`)).toBeFocused()
        await host.clipboard.clear()
        if (isMac) await inPage(() => document.execCommand('copy'))
        else await keys(Key.Ctrl, 'c')
        await waitUntil(async () => (await host.clipboard.read()).trimEnd() === longLine, {
          timeoutMsg: 'Die umgebrochene Auswahl kam nicht unverändert in die Zwischenablage.'
        })
      } finally {
        await host.clipboard.write(previousClipboard)
        await host.viewport.clear()
      }
    })
  }

  test('die Shell öffnet Web-Links und zeigt normale Dateipfade als Text', async () => {
    const url = 'https://example.invalid/shell'
    const path = 'src/navigation.ts'
    const external = await host.mockShell('openUrl')
    try {
      await external.resolveWith(undefined)
      await openProject()
      await find('.new-actions button.new-terminal').click()
      await expect(find('.shell-pane .connecting')).not.toBeAttached()
      await expect(find(`${shellHost} .xterm-screen`)).toBeVisible()
      await writeOutput(shellHost, `\r\n${url}\r\n${path}\r\n`)
      const web = await linkPosition(url)
      const file = await linkPosition(path)
      if (!web || !file) throw new Error('Link und Pfad müssen im sichtbaren Puffer liegen.')

      const pointerClass = find(`${shellHost} .xterm-cursor-pointer`)
      await pointer.move(web.x, web.y)
      await expect(pointerClass).toBeAttached()
      await pointer.down()
      await pointer.up()
      await waitForCalls(external, 1)
      expect(await external.calls()).toEqual([[url]])
      await expect(find('dialog.link-question')).not.toBeAttached()

      await pointer.move(file.x, file.y)
      await expect(pointerClass).not.toBeAttached()
      // Ein Dateilink würde den Hauptprozess nach der Datei fragen.
      await pause(150)
      await expect(pointerClass).not.toBeAttached()
      await pointer.down()
      await pointer.up()
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await external.calls()).toEqual([[url]])
    } finally {
      await external.restore()
    }
  })
})
