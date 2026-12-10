import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import {
  Key,
  clickClosingWindow,
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  pause,
  pointer,
  releaseInput,
  switchTo,
  test,
  waitUntil,
  windows,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  explorerRow,
  backToGrid,
  switchFolder,
  isMac,
  expectWindows,
  withDialogs,
  pick,
  preview,
  expectGrid
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Datei bearbeiten', () => {
    const editor = (scope = '.file-preview') => find(`${scope} [aria-label="Text der Datei"]`)
    const mark = (scope = '.file-preview') => find(`${scope} .dirty`)
    const dialog = () => find('dialog.ask-dialog')
    const choose = async (label) => {
      await expect(dialog()).toBeVisible()
      await find(`button=${label}`, dialog()).click()
      await expect(dialog()).not.toBeAttached()
    }
    const notice = () => find('.file-preview .banner[role="alert"]')
    const read = (file) => readFile(file, 'utf8')
    const colored = () => find('.code span[style*="color"]', preview())

    /** Ein Eintrag im File-Menü, so wie das Kürzel ihn auslöst. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInFileMenu = (label) =>
      host.menu
        .click(['Datei', label], { window: projectName })
        .then(({ accelerator, checked }) => [accelerator, checked])
    const save = () => chooseInFileMenu('Speichern')

    /** Stellt die Schreibmarke ans Ende des Textfelds, das dabei den Fokus bekommt, und tippt. */
    // Der Parameter heißt `text`, weil `keys` die Funktion des Gerüsts ist.
    async function typeAtEnd(text, scope = '.file-preview') {
      // Eine eben geöffnete Hälfte lädt ihren Text noch: erst warten, bis das Feld da ist.
      await expect(find(`${scope} [aria-label="Text der Datei"]`)).toBeVisible()
      await inPage((selector) => {
        const field = document.querySelector(`${selector} [aria-label="Text der Datei"]`)
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      }, scope)
      await keys(text)
    }

    /** Beginnt, `row` zu ziehen, und bleibt über dem Rand stehen. */
    async function dragToEdge(row, side) {
      const content = await inPage(() => {
        const { x, width } = document.querySelector('.content').getBoundingClientRect()
        return { x: Math.round(x), width: Math.round(width) }
      })
      // In der Randzone des Feldes, innerhalb des äußeren Streifens von 28 px (app-rahmen/38).
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
      // Wie `perform(true)`: Die Taste bleibt gedrückt, der Aufrufer lässt mit `releaseInput` los.
    }

    const created = []
    async function make(name, content) {
      const file = join(project, name)
      created.push(file)
      await writeFile(file, content)
      return file
    }
    test.afterEach(async () => {
      await Promise.all(created.splice(0).map((file) => rm(file, { force: true })))
    })

    /**
     * Verlässt die Vorschau im Vollbild und verwirft dabei alles, was noch offen ist. Zurück zum
     * Raster fragt nicht, die Anordnung bleibt (app-rahmen/43), und eine andere Datei kommt in ein
     * neues Feld daneben (terminal/35): Erst das ✕ am Feld der geänderten Datei fragt.
     */
    async function leaveDiscarding() {
      await make('verworfen.txt', 'verworfen')
      await explorerRow('verworfen.txt').click()
      await expect(editor('section.field.active .file-preview')).toHaveValue('verworfen')
      await find('section.field:nth-of-type(1) button[aria-label="Feld schließen"]').click()
      await choose('Verwerfen')
      await expect(editor()).toHaveValue('verworfen')
      await keys(Key.Escape)
    }

    test.describe('Bearbeiten und Speichern', () => {
      test('ändert Text direkt in der Vorschau, zeigt ein * und speichert mit Cmd+S', async () => {
        const file = await make('bearbeiten.ts', 'const a = 1\nconst b = 2\n')
        await openProject()
        await explorerRow('bearbeiten.ts').click()
        await expect(editor()).toBeVisible()
        await expect(colored()).toBeVisible()
        await expect(mark()).not.toBeAttached()

        await typeAtEnd('// neu')
        await expect(mark()).toHaveText('*', innerText)
        // Farben und Zeilennummern bleiben beim Tippen.
        await expect(find('.gutter', preview())).toHaveText('1\n2\n3', innerText)
        await expect(find('.layer', preview())).toContainText('// neu', innerText)
        await expect(colored()).toBeVisible()
        expect(await read(file)).toBe('const a = 1\nconst b = 2\n')

        const [accelerator] = await save()
        expect(accelerator).toMatch(/\+S$/)
        await expect(mark()).not.toBeAttached()
        expect(await read(file)).toBe('const a = 1\nconst b = 2\n// neu')

        // Von Hand rückgängig gemacht, verschwindet das * ebenfalls.
        await typeAtEnd('x')
        await expect(mark()).toBeVisible()
        await keys(Key.Backspace)
        await expect(mark()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('hält die Schreibmarke beim Tippen im sichtbaren Teil und die Nummern auf Höhe der Zeilen', async () => {
        const lines = Array.from({ length: 80 }, (_, index) => `const z${index} = ${index}`)
        await make('lang-bearbeiten.ts', `${lines.join('\n')}\n`)
        await openProject()
        await explorerRow('lang-bearbeiten.ts').click()
        await expect(editor()).toBeVisible()
        await typeAtEnd(['const ende = 1', Key.Enter, 'const noch = 2'])
        await waitUntil(
          () =>
            inPage(() => {
              const body = document.querySelector('[aria-label="Inhalt der Datei"]')
              return body.scrollTop > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 30
            }),
          { timeoutMsg: 'Die Schreibmarke ist nicht ins Bild gerückt.' }
        )
        // Textfeld und Darstellung gleich groß: Die letzte Nummer steht neben der letzten Zeile.
        await expect(find('.gutter', preview())).toContainText('82', innerText)
        // Die Darstellung zieht nach dem Tippen einen Frame später nach: warten statt einmal messen.
        await waitUntil(
          () =>
            inPage(() => {
              const field = document.querySelector('.file-preview textarea').scrollHeight
              const layer = document.querySelector('.file-preview .layer').getBoundingClientRect().height
              return Math.abs(field - layer) <= 2
            }),
          { timeoutMsg: 'Textfeld und Darstellung sind nicht gleich hoch.' }
        )
        await leaveDiscarding()
        await expectGrid()
      })

      test('schreibt nur in das aktive Feld', async () => {
        const left = await make('links.txt', 'links')
        const right = await make('rechts.txt', 'rechts')
        await openProject()
        await explorerRow('links.txt').click()
        await expect(editor()).toBeVisible()
        await dragToEdge(find('[role="treeitem"][title="rechts.txt"]'), 'right')
        await releaseInput()
        await expect(findAll('.file-preview')).toHaveCount(2)

        await typeAtEnd(' L', 'section.field:nth-of-type(1) .file-preview')
        await typeAtEnd(' R', 'section.field:nth-of-type(2) .file-preview')
        await expect(mark('section.field:nth-of-type(1) .file-preview')).toBeVisible()
        await expect(mark('section.field:nth-of-type(2) .file-preview')).toBeVisible()
        // Das rechte Feld ist aktiv.
        await save()
        await expect(mark('section.field:nth-of-type(2) .file-preview')).not.toBeAttached()
        expect(await read(right)).toBe('rechts R')
        expect(await read(left)).toBe('links')
        await expect(mark('section.field:nth-of-type(1) .file-preview')).toBeVisible()

        await typeAtEnd('!', 'section.field:nth-of-type(1) .file-preview')
        await save()
        await expect(mark('section.field:nth-of-type(1) .file-preview')).not.toBeAttached()
        expect(await read(left)).toBe('links L!')
        await keys(Key.Escape)
        await keys(Key.Escape)
        await expectGrid()
      })

      test('macht Eingaben rückgängig, stellt sie wieder her und kopiert ohne Zeilennummern', async () => {
        await make('system.txt', 'eins\nzwei')
        await openProject()
        await explorerRow('system.txt').click()
        await typeAtEnd(' drei')
        await expect(editor()).toHaveValue('eins\nzwei drei')
        // Der Browser fasst die Eingabe in Schritten zusammen.
        await inPage(() => {
          for (let i = 0; i < 6; i++) document.execCommand('undo')
        })
        await expect(editor()).toHaveValue('eins\nzwei')
        await expect(mark()).not.toBeAttached()
        await inPage(() => {
          for (let i = 0; i < 6; i++) document.execCommand('redo')
        })
        await expect(editor()).toHaveValue('eins\nzwei drei')
        await expect(mark()).toBeVisible()

        const before = await host.clipboard.read()
        try {
          await inPage(() => {
            const field = document.querySelector('.file-preview textarea')
            field.focus()
            field.select()
            document.execCommand('copy')
          })
          const copied = await host.clipboard.read()
          expect(copied.replaceAll('\r\n', '\n')).toBe('eins\nzwei drei')
        } finally {
          await host.clipboard.write(before)
        }
        await leaveDiscarding()
        await expectGrid()
      })
    })

    test.describe('Ungespeicherte Änderungen nicht verlieren', () => {
      test('fragt weder beim Zurück ins Raster noch bei einer anderen Datei daneben, aber wenn sie ihr Feld verlässt; „Abbrechen“ lässt alles, wie es war (app-rahmen/43, terminal/35)', async () => {
        const file = await make('rueckfrage.txt', 'eins')
        await make('andere.txt', 'andere')
        const first = 'section.field:nth-of-type(1)'
        const second = 'section.field:nth-of-type(2)'
        const fields = () => findAll('section.field')
        await openProject()
        await explorerRow('rueckfrage.txt').click()
        await typeAtEnd(' zwei')
        // Esc und Zurück zum Raster fragen nicht: Die Änderungen bleiben in der Anordnung.
        await keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toBeAttached()
        await explorerRow('rueckfrage.txt').click()
        await expect(editor()).toHaveValue('eins zwei')
        await expect(mark()).toBeVisible()

        // Eine andere Datei kommt in ein neues Feld daneben: Nichts verlässt ein Feld, also fragt nichts.
        await explorerRow('andere.txt').click()
        await expect(fields()).toHaveCount(2)
        await expect(editor(`${second} .file-preview`)).toHaveValue('andere')
        await expect(dialog()).not.toBeAttached()
        await expect(editor(`${first} .file-preview`)).toHaveValue('eins zwei')
        await expect(mark(`${first} .file-preview`)).toBeVisible()

        // ✕ am Feld der geänderten Datei fragt; „Abbrechen“ lässt alles, wie es war.
        const close = () => find(`${first} button[aria-label="Feld schließen"]`).click()
        await close()
        await expect(dialog()).toContainText('ungespeicherte Änderungen', innerText)
        await choose('Abbrechen')
        await expect(fields()).toHaveCount(2)
        await expect(editor(`${first} .file-preview`)).toHaveValue('eins zwei')

        // Esc im Dialog bricht ab.
        await close()
        await expect(dialog()).toBeVisible()
        await keys(Key.Escape)
        await expect(dialog()).not.toBeAttached()
        await expect(editor(`${first} .file-preview`)).toHaveValue('eins zwei')

        // „Verwerfen“ schließt das Feld, ohne zu schreiben.
        await close()
        await choose('Verwerfen')
        await expect(fields()).toHaveCount(1)
        await expect(editor()).toHaveValue('andere')
        expect(await read(file)).toBe('eins')

        // „Speichern“ schreibt und schließt es; Zurück zum Raster dazwischen fragt nicht.
        await explorerRow('rueckfrage.txt').click()
        await expect(editor(`${second} .file-preview`)).toHaveValue('eins')
        await typeAtEnd('!', `${second} .file-preview`)
        await backToGrid()
        await expectGrid()
        await expect(dialog()).not.toBeAttached()
        await explorerRow('rueckfrage.txt').click()
        await find(`${second} button[aria-label="Feld schließen"]`).click()
        await choose('Speichern')
        await expect(fields()).toHaveCount(1)
        await expect(editor()).toHaveValue('andere')
        expect(await read(file)).toBe('eins!')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('fragt beim Wechseln der Umgebung, bevor das alte Fenster sich schließt', async () => {
        const folder = join(e2eRoot, 'andere-umgebung')
        await mkdir(folder, { recursive: true })
        const file = await make('wechsel.txt', 'wechsel')
        const first = await openProject()
        await explorerRow('wechsel.txt').click()
        await typeAtEnd('!')
        await withDialogs(async ({ choose }) => {
          await pick(choose, folder)
          await switchFolder().click()
          // Das neue Fenster ist da, das alte fragt.
          await waitUntil(async () => windows().length === 2)
          await switchTo(first)
          await expect(dialog()).toBeVisible()
          await find('button=Abbrechen', dialog()).click()
          await expect(dialog()).not.toBeAttached()
          await expectWindows(projectName, 'andere-umgebung')
          await expect(editor()).toHaveValue('wechsel!')

          await switchFolder().click()
          await expect(dialog()).toBeVisible()
          // Das alte Fenster schließt sich mit der Antwort.
          await clickClosingWindow(find('button=Verwerfen', dialog()))
          await expectWindows('andere-umgebung')
        })
        expect(await read(file)).toBe('wechsel')
        await rm(folder, { recursive: true, force: true })
      })

      test('fragt beim Schließen des Fensters und beim Beenden der App', async () => {
        const file = await make('fenster.txt', 'fenster')
        await openProject()
        await explorerRow('fenster.txt').click()
        await typeAtEnd('!')
        const closeWindow = () => host.window.close(projectName)

        await closeWindow()
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(editor()).toHaveValue('fenster!')

        // Cmd+Q: Die App bleibt offen.
        await host.quit()
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(mark()).toBeVisible()

        // Unter Windows und Linux endet die App mit dem letzten Fenster.
        if (!isMac) return leaveDiscarding()
        await closeWindow()
        await expect(dialog()).toBeVisible()
        // Das Fenster schließt sich mit der Antwort.
        await clickClosingWindow(find('button=Verwerfen', dialog()))
        await expectWindows()
        expect(await read(file)).toBe('fenster')
      })
    })

    test.describe('Änderung von außen', () => {
      test('lädt ohne * still nach', async () => {
        const file = await make('still.txt', 'erste Fassung')
        await openProject()
        await explorerRow('still.txt').click()
        await expect(editor()).toHaveValue('erste Fassung')
        await writeFile(file, 'zweite Fassung')
        await expect(editor()).toHaveValue('zweite Fassung')
        await expect(notice()).not.toBeAttached()
        await expect(mark()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('behält beim stillen Nachladen Auswahl und Scrollstand', async () => {
        const text = (marker) => Array.from({ length: 120 }, (_, n) => `Zeile ${n} ${marker}`).join('\n')
        const file = await make('stand.txt', text('a'))
        await openProject()
        await explorerRow('stand.txt').click()
        await expect(editor()).toHaveValue(text('a'))
        const state = () =>
          inPage(() => {
            const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
            const scroller = document.querySelector('.file-preview [aria-label="Inhalt der Datei"]')
            return { start: field.selectionStart, end: field.selectionEnd, top: scroller.scrollTop }
          })
        await inPage(() => {
          const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
          const scroller = document.querySelector('.file-preview [aria-label="Inhalt der Datei"]')
          field.focus()
          field.setSelectionRange(20, 25)
          scroller.scrollTop = 600
        })
        const before = await state()
        expect(before).toEqual({ start: 20, end: 25, top: expect.any(Number) })
        expect(before.top).toBeGreaterThan(0)

        await writeFile(file, text('b'))
        await expect(editor()).toHaveValue(text('b'))
        expect(await state()).toEqual(before)
        await expect(mark()).not.toBeAttached()

        // Wird der Text kürzer, bleibt die Auswahl innerhalb.
        await writeFile(file, 'kurz')
        await expect(editor()).toHaveValue('kurz')
        const after = await state()
        expect([after.start, after.end]).toEqual([4, 4])
        await keys(Key.Escape)
        await expectGrid()
      })
    })
  })
})
