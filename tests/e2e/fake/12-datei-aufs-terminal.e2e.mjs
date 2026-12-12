import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tryFileSymlink } from '../../file-symlink.ts'
import {
  Key,
  containing,
  expect,
  find,
  findAll,
  holdKey,
  inPage,
  innerText,
  keys,
  pause,
  pointer,
  releaseInput,
  releaseKey,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  explorerRow,
  isWindows,
  isMac,
  insertLabel,
  enabledInsert,
  menuOf,
  chooseInEntryMenu,
  restoreMenus
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Datei aufs Terminal ziehen', () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const received = (attachId) => readFile(join(e2eRoot, `eingabe-${attachId}`), 'utf8')
    const spaced = 'Meine Notiz (alt).md'
    // Windows lässt Steuerzeichen im Dateinamen schon beim Anlegen nicht zu.
    const hostile = isWindows ? undefined : 'boese\rrm -rf x.md'
    const hostileFolder = isWindows ? undefined : 'boeser\rordner'
    const outside = 'nach-draussen.json'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const terminal = () => find('.pane:not(.preview)')
    const tile = () => find('article.has-live')
    let agents
    let hasOutsideLink

    /** Die beendete Session läuft für diesen Fall im Hintergrund. */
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

    // Dass nichts geschieht, lässt sich nur abwarten.
    const settle = () => pause(500)

    /** Sobald es die Datei gibt, läuft das nachgebaute `attach`. */
    const attachStarted = (attachId) =>
      waitUntil(() =>
        received(attachId).then(
          () => true,
          () => false
        )
      )

    /** Ohne Abfangen von `dragover` ließe der Browser das Loslassen nicht zu. */
    const acceptsDrag = () =>
      inPage(() => {
        const dataTransfer = new DataTransfer()
        dataTransfer.setData('application/x-minimap-file', 'x')
        const over = new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true })
        document.querySelector('.pane:not(.preview) .host').dispatchEvent(over)
        return over.defaultPrevented
      })

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, spaced), 'alt')
      if (hostile) await writeFile(join(project, hostile), 'böse')
      if (hostileFolder) await mkdir(join(project, hostileFolder))
      hasOutsideLink = await tryFileSymlink(agentsFile, join(project, outside))
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await Promise.all(
        [spaced, hostile, outside]
          .flatMap((name) => (name ? [name] : []))
          .map((name) => rm(join(project, name), { force: true }))
      )
      // Der Ordner ist leer: `rmdir` löscht nur so einen.
      if (hostileFolder) await rmdir(join(project, hostileFolder))
    })

    test('fügt den Pfad ins Terminal im Vollbild ein, ohne abzuschicken', async () => {
      await runInBackground('demo0003')
      await openProject()
      await expect(tile()).toBeVisible()
      await attachStarted('demo0003')

      // Auf die Kachel im Raster: nichts.
      await fileRow('README.md').dragTo(tile())
      await settle()
      expect(await received('demo0003')).toBe('')

      await tile().click()
      await expect(terminal()).toBeVisible()
      expect(await acceptsDrag()).toBe(true)
      await fileRow('README.md').dragTo(terminal())
      const first = '\x1b[200~@README.md \x1b[201~'
      await waitUntil(async () => (await received('demo0003')).includes('README'))
      expect(await received('demo0003')).toBe(first)
      // Danach lässt sich gleich weitertippen.
      expect(await inPage(() => document.activeElement.className)).toBe('xterm-helper-textarea')

      await fileRow(spaced).dragTo(terminal())
      await waitUntil(async () => (await received('demo0003')).includes('Notiz'))
      const both = `${first}\x1b[200~@"${spaced}" \x1b[201~`
      expect(await received('demo0003')).toBe(both)

      // Ein Ordner lässt sich ziehen und fügt seinen Pfad ein, wie eine Datei.
      await expect(fileRow('docs')).toHaveAttribute('draggable', 'true')
      await fileRow('docs').dragTo(terminal())
      const withFolder = `${both}\x1b[200~@docs \x1b[201~`
      await waitUntil(async () => (await received('demo0003')) === withFolder)

      // Verweise nach außen und gefährliche Namen lassen sich nicht ziehen.
      if (hasOutsideLink) await expect(explorerRow(outside)).toHaveAttribute('draggable', 'false')
      if (hostile) {
        const evil = explorerRow('rm -rf x.md')
        await expect(evil).toHaveAttribute('draggable', 'false')
        await evil.dragTo(terminal())
      }
      if (hostileFolder) {
        await expect(find(`[role="treeitem"][title^="boeser"]`)).toHaveAttribute('draggable', 'false')
      }

      // Fremdes beim Loslassen: Text, der etwas abschicken würde, ein
      // nachgemachter Zug aus dem Baum und eine Adresse.
      await inPage(() => {
        for (const data of [
          { 'text/plain': 'echo fremd\r' },
          { 'application/x-minimap-file': 'echo fremd\r' },
          { 'text/uri-list': 'file:///etc/hosts' }
        ]) {
          const dataTransfer = new DataTransfer()
          for (const [type, value] of Object.entries(data)) dataTransfer.setData(type, value)
          for (const type of ['dragover', 'drop']) {
            for (const target of ['.pane:not(.preview) .xterm-screen', '.explorer']) {
              document
                .querySelector(target)
                .dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }))
            }
          }
        }
      })
      await settle()
      expect(await received('demo0003')).toBe(withFolder)

      // Ein Ordner am Rand: keine Randzone, keine Teilung.
      const content = await inPage(() => {
        const rect = document.querySelector('.content').getBoundingClientRect()
        return { x: rect.x, width: rect.width }
      })
      await pointer.moveTo(fileRow('docs'))
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(content.x + content.width - 20, 300)
      await pause(300)
      // Wie `perform(true)`: Die Taste bleibt gedrückt, bis `releaseInput`.
      await expect(find('[data-zone="right"]')).not.toBeAttached()
      await releaseInput()
      await settle()
      await expect(findAll('.file-preview')).toHaveCount(0)
      // Losgelassen über dem Terminal: Der Ordner landet dort wie jeder Zug aufs Terminal.
      await waitUntil(async () => (await received('demo0003')) !== withFolder)
      expect(await received('demo0003')).toBe(`${withFolder}[200~@docs [201~`)
    })

    test('fügt über „In Session einfügen“ im Rechtsklick-Menü ein', async () => {
      await runInBackground('menue003')
      await openProject()
      await expect(tile()).toBeVisible()
      await attachStarted('menue003')
      try {
        // Im Raster gibt es kein Terminal, das Eintrag und Menü bleiben sonst.
        const grid = await menuOf(fileRow('README.md'))
        expect(grid).toContainEqual([insertLabel, false])
        expect(grid.map(([label]) => label)).toContain('Pfad kopieren')

        await tile().click()
        await expect(terminal()).toBeVisible()
        let label
        await waitUntil(async () => (label = enabledInsert(await menuOf(fileRow('README.md')))) !== undefined)
        // Der Eintrag nennt die Session, in die er einfügt.
        expect(label).toMatch(/^In „.+“ einfügen$/)
        await chooseInEntryMenu(label)
        const first = '\x1b[200~@README.md \x1b[201~'
        await waitUntil(async () => (await received('menue003')) === first)
        // Danach lässt sich gleich weitertippen.
        expect(await inPage(() => document.activeElement.className)).toBe('xterm-helper-textarea')

        // Ein Ordner geht wie beim Ziehen mit seinem Pfad.
        expect(enabledInsert(await menuOf(fileRow('docs')))).toBe(label)
        await chooseInEntryMenu(label)
        const both = `${first}\x1b[200~@docs \x1b[201~`
        await waitUntil(async () => (await received('menue003')) === both)

        // Verweise nach außen und gefährliche Namen: wie beim Ziehen gesperrt.
        if (hasOutsideLink) {
          expect(await menuOf(explorerRow(outside))).toContainEqual([insertLabel, false])
        }
        if (hostile) {
          expect(await menuOf(explorerRow('rm -rf x.md'))).toContainEqual([insertLabel, false])
        }

        // Ist ein Feld mit Datei neben der Session aktiv, bleibt die Session das Ziel (app-rahmen/39).
        // Ein Klick auf die Datei zeigte sie allein in der Detailansicht; dann stünde keine Session da.
        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(find('section.field.active .file-preview')).toBeVisible()
        await expect(terminal()).toBeVisible()
        expect(enabledInsert(await menuOf(fileRow('docs')))).toBe(label)
        await chooseInEntryMenu(label)
        await waitUntil(async () => (await received('menue003')) === `${both}\x1b[200~@docs \x1b[201~`)
      } finally {
        await restoreMenus()
      }
    })

    test('öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog mit der Datei im Prompt (session-templates/08)', async () => {
      const newSessionLabel = 'Neue Session mit Datei…'
      await openProject()
      // Erst im Fenster der Umgebung: Ein Locator gehört zu dem Fenster, in dem er entsteht.
      const picker = find('dialog.template-picker')
      const form = find('dialog.new-session-dialog')
      try {
        // Nur Dateien: Ordner haben den Eintrag nicht.
        expect(await menuOf(fileRow('README.md'))).toContainEqual([newSessionLabel, true])
        expect((await menuOf(fileRow('docs'))).map(([label]) => label)).not.toContain(newSessionLabel)

        // „Keine Vorlage“ steht zuerst und ist gewählt: nur die Erwähnung, wie beim Ziehen.
        await menuOf(fileRow(spaced))
        await chooseInEntryMenu(newSessionLabel)
        await expect(find('h1', picker)).toHaveText('Neue Session mit Vorlage', innerText)
        await expect(picker).toContainText(`Mit der Datei ${spaced}`, innerText)
        const names = (await findAll('.option-name', picker).allInnerTexts()).map((name) => name.trim())
        expect(names).toEqual([
          'Keine Vorlage',
          'Grilling ohne Ticket',
          'Idee zu Feature',
          'Recherche ohne Ticket',
          'Worktree vorbereiten'
        ])
        await expect(find('input[type="radio"]:checked', picker)).toBeFocused()
        const mention = `@"${spaced}"`
        // Mit Leerzeichen zum Weiterschreiben.
        await expect(find('textarea', picker)).toHaveValue(`${mention} `)
        // Ohne Platzhalter am Anfang, mit {{datei}} an dessen Stelle (hinter dem Skill).
        await find('label*=Idee zu Feature', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing('Ich habe eine Idee'))
        expect((await find('textarea', picker).inputValue()).startsWith(`${mention}\n\nIch habe eine Idee`)).toBe(true)
        await find('label*=Grilling ohne Ticket', picker).click()
        await expect(find('textarea', picker)).toHaveValue(/^\/grilling @"Meine Notiz \(alt\)\.md"\n\n/)
        await keys(Key.Escape)
        await expect(picker).not.toBeAttached()
        await expect(form).not.toBeAttached()

        // „Weiter“ öffnet „Neue Session“ mit dem Prompt; Ordner und Modell bleiben wählbar.
        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu(newSessionLabel)
        await find('label*=Recherche ohne Ticket', picker).click()
        await find('button*=Weiter', picker).click()
        await expect(picker).not.toBeAttached()
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue(/^\/research @README\.md\n\n/)
        await expect(find('.caption=Startordner', form)).toBeVisible()
        await expect(form.getByRole('combobox', { name: 'Modell', exact: true })).toBeVisible()
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()

        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu(newSessionLabel)
        await find('button*=Weiter', picker).click()
        await expect(find('textarea', form)).toHaveValue('@README.md ')
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()
      } finally {
        await restoreMenus()
      }
    })

    test('nimmt bei „Neue Session mit Datei…“ alle markierten Dateien in Baumreihenfolge mit (session-templates/10)', async () => {
      const extra = 'zz-mehrfach-extra.md'
      await writeFile(join(project, extra), '# extra\n')
      const toggleKey = isMac ? Key.Meta : Key.Ctrl
      const selectedRows = () =>
        inPage(() =>
          [...document.querySelectorAll('#environment-explorer [role="treeitem"][aria-selected="true"]')].map(
            (item) => item.title.split('\n')[0]
          )
        )
      const labels = async (row) => (await menuOf(row)).map(([label]) => label)
      // Im Baum steht die Notiz vor README.md, gewählt wird andersherum; dazu ein Ordner.
      const mentions = `@"${spaced}" @README.md`
      await openProject()
      // Erst im Fenster der Umgebung: Ein Locator gehört zu dem Fenster, in dem er entsteht.
      const picker = find('dialog.template-picker')
      const form = find('dialog.new-session-dialog')
      try {
        await expect(fileRow(extra)).toBeVisible()
        await fileRow('README.md').click({ force: true })
        // Klick mit gedrückter Taste, wie ihn das System schickt.
        await fileRow(spaced).click({ modifiers: [toggleKey] })
        await fileRow('docs').click({ modifiers: [toggleKey] })
        await waitUntil(async () => (await selectedRows()).length === 3, {
          timeoutMsg: 'Die Mehrfachauswahl entstand nicht.'
        })

        // Der markierte Ordner zählt nicht mit; „Löschen …“ bleibt für die ganze Auswahl.
        const items = await labels(fileRow('README.md'))
        expect(items).toContain('Neue Session mit 2 Dateien…')
        expect(items).not.toContain('Neue Session mit Datei…')
        expect(items).toContain('Löschen …')
        // Auf dem Ordner selbst gibt es den Eintrag nicht.
        expect((await labels(fileRow('docs'))).join()).not.toContain('Neue Session')
        // Eine Datei außerhalb der Auswahl: nur sie.
        expect(await labels(fileRow(extra))).toContain('Neue Session mit Datei…')

        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu('Neue Session mit 2 Dateien…')
        await expect(picker).toContainText('Mit 2 Dateien', innerText)
        // Ohne Vorlage: alle Erwähnungen in Baumreihenfolge, mit Leerzeichen zum Weiterschreiben.
        await expect(find('textarea', picker)).toHaveValue(`${mentions} `)
        // Ohne Platzhalter am Anfang, mit {{datei}} an dessen Stelle.
        await find('label*=Idee zu Feature', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing('Ich habe eine Idee'))
        expect((await find('textarea', picker).inputValue()).startsWith(`${mentions}\n\nIch habe eine Idee`)).toBe(true)
        await find('label*=Grilling ohne Ticket', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing(`/grilling ${mentions}\n\n`))
        await find('button*=Weiter', picker).click()
        await expect(form).toBeVisible()
        expect((await find('textarea', form).inputValue()).startsWith(`/grilling ${mentions}\n\n`)).toBe(true)
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()

        // Eine Datei außerhalb der Auswahl gewählt: nur sie im Prompt.
        await menuOf(fileRow(extra))
        await chooseInEntryMenu('Neue Session mit Datei…')
        await expect(picker).toContainText(`Mit der Datei ${extra}`, innerText)
        await expect(find('textarea', picker)).toHaveValue(`@${extra} `)
        await keys(Key.Escape)
        await expect(picker).not.toBeAttached()
      } finally {
        await rm(join(project, extra), { force: true })
        await restoreMenus()
        // Ein Klick ohne Taste hebt die Auswahl auf (die Datei steht im Feld: ausgegraut, daher `force`).
        await fileRow('README.md').click({ force: true })
      }
    })

    // Unter macOS fügt Cmd+V über das Menü ein, dort bleibt alles wie es war.
    ;(isWindows ? test : test.skip)(
      'fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile',
      async () => {
        await runInBackground('tasten03')
        await openProject()
        await tile().click()
        await expect(terminal()).toBeVisible()
        await attachStarted('tasten03')
        const before = await host.clipboard.read()
        try {
          await host.clipboard.write('aus der Ablage')
          await waitUntil(() => inPage(() => document.activeElement.className === 'xterm-helper-textarea'))
          await keys(Key.Ctrl, 'v')
          const pasted = '\x1b[200~aus der Ablage\x1b[201~'
          await waitUntil(async () => (await received('tasten03')) === pasted, {
            timeoutMsg: 'Strg+V hat den Text nicht als Eingefügtes geschickt.'
          })
          await keys(Key.Shift, Key.Enter)
          await waitUntil(async () => (await received('tasten03')) === `${pasted}\n`, {
            timeoutMsg: 'Umschalt+Enter hat keine neue Zeile geschickt.'
          })
        } finally {
          await host.clipboard.write(before)
        }
      }
    )

    // Wie aus dem Snipping Tool (nur Bild) und dem Explorer (Dateien), über .NET gesetzt.
    ;(isWindows ? test : test.skip)(
      'fügt mit Strg+V Bild, Dateien und nichts Einfügbares richtig ein (T14)',
      async () => {
        const windowsClipboard = (script) =>
          execFileSync('powershell', [
            '-NoProfile',
            '-STA',
            '-Command',
            `Add-Type -AssemblyName System.Windows.Forms, System.Drawing; ${script}`
          ])
        await runInBackground('tasten09')
        await openProject()
        await tile().click()
        await expect(terminal()).toBeVisible()
        await attachStarted('tasten09')
        const before = await host.clipboard.read()
        const notice = () => find('.pane:not(.preview) .paste-notice')
        try {
          await waitUntil(() => inPage(() => document.activeElement.className === 'xterm-helper-textarea'))
          windowsClipboard('$b = New-Object System.Drawing.Bitmap 4,4; [System.Windows.Forms.Clipboard]::SetImage($b)')
          await keys(Key.Ctrl, 'v')
          await waitUntil(async () => (await received('tasten09')) === '\x1bv', {
            timeoutMsg: 'Strg+V hat bei einem Bild kein Alt+V geschickt.'
          })
          windowsClipboard(
            [
              '$c = New-Object System.Collections.Specialized.StringCollection',
              "[void]$c.Add('C:\\Ordner mit Leerzeichen\\a.txt'); [void]$c.Add('C:\\b.txt')",
              '[System.Windows.Forms.Clipboard]::SetFileDropList($c)'
            ].join('; ')
          )
          await keys(Key.Ctrl, 'v')
          const paths = '\x1b[200~"C:\\Ordner mit Leerzeichen\\a.txt" C:\\b.txt \x1b[201~'
          await waitUntil(async () => (await received('tasten09')) === `\x1bv${paths}`, {
            timeoutMsg: 'Strg+V hat kopierte Dateien nicht als Pfade eingefügt.'
          })
          await host.clipboard.clear()
          await keys(Key.Ctrl, 'v')
          await expect(notice()).toBeVisible()
          await expect(notice()).toContainText('Nichts zum Einfügen', innerText)
          expect(await received('tasten09')).toBe(`\x1bv${paths}`)
          await notice().waitFor({ state: 'hidden', timeout: 5_000 })
        } finally {
          await host.clipboard.write(before)
        }
      }
    )

    // Claude Code fügt im Mausmodus bei einem gemeldeten Rechtsklick selbst ein: Das gäbe es doppelt.
    ;(isWindows ? test : test.skip)(
      'fügt mit Rechtsklick einmal ein und meldet die rechte Taste nicht im Mausmodus (T14)',
      async () => {
        await runInBackground('maus09')
        await openProject()
        await tile().click()
        await expect(terminal()).toBeVisible()
        await attachStarted('maus09')
        await waitUntil(() =>
          inPage(() => !!document.querySelector('.fullscreen:not(.hidden) .xterm.enable-mouse-events'))
        )
        const before = await host.clipboard.read()
        try {
          await host.clipboard.write('rechts')
          await waitUntil(() => inPage(() => !document.querySelector('.start-steps')))
          await find('.pane:not(.preview) .host').click({ button: 'right' })
          // Bewegungen ohne Taste (SGR: Bit 32 und Taste 3, mit Umschalt usw.) darf claude sehen, Tasten nicht.
          const withoutMoves = async () =>
            (await received('maus09'))
              // oxlint-disable-next-line no-control-regex -- Mausmeldungen sind Steuerfolgen.
              .replace(/\x1b\[<(\d+);\d+;\d+M/g, (report, code) => ((code & 35) === 35 ? '' : report))
          await waitUntil(async () => (await withoutMoves()).includes('rechts'))
          // Etwas Zeit für eine verspätete Meldung der Maus.
          await pause(300)
          expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')

          // Umschalt+Ziehen markiert „Farbe“. Danach geht die Maus weiter, wie zum Rechtsklick.
          const row = await inPage(() => {
            const rect = document.querySelector('.pane:not(.preview) .xterm-rows > div > span').getBoundingClientRect()
            return {
              x: Math.round(rect.left + 2),
              right: Math.round(rect.right - 2),
              y: Math.round(rect.top + rect.height / 2)
            }
          })
          // Früher zwei parallele Ketten (Taste und Maus); hier in zeitlicher Reihenfolge:
          // Umschalt ist von der ersten Mausbewegung bis nach dem Loslassen gedrückt.
          await holdKey(Key.Shift)
          await pointer.move(row.x, row.y)
          await pointer.down({ button: 0 })
          await pointer.move(row.right, row.y, { duration: 100 })
          await pointer.up({ button: 0 })
          await pause(10)
          await releaseKey(Key.Shift)
          await pointer.move(row.right + 40, row.y + 30, { duration: 100 })
          await pointer.move(row.right + 40, row.y + 30)
          await pointer.down({ button: 2 })
          await pointer.up({ button: 2 })
          await waitUntil(async () => (await host.clipboard.read()) === 'Farbe', {
            timeoutMsg: 'Nach dem Bewegen der Maus kopierte der Rechtsklick die Markierung nicht.'
          })
          await pause(300)
          expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')
        } finally {
          await host.clipboard.write(before)
        }
      }
    )
  })
})
