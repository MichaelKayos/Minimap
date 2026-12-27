// Zweite E2E-Stufe (Ticket 18): Die App läuft mit der echten Plattform. Nur
// `claude` ist nachgebaut (tests/fake-claude) und liegt vorn im PATH, unter
// Windows als `claude.cmd` wie nach einer Installation über npm. So laufen
// Auflösen, Starten über Pipes und das Terminal durch den echten Code.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, inPage, Key, keys, restartApp, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { expectMainError } from '../support/logged-errors.mjs'
import { openProject } from '../support/project-window.mjs'

const claudeDir = join(e2eRoot, 'claude')

/** Die Aufrufe des nachgebauten `claude`, in ihrer Reihenfolge. */
async function calls() {
  const text = await readFile(join(claudeDir, 'fake-calls.jsonl'), 'utf8').catch(() => '')
  return text
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

const called =
  (...prefix) =>
  async () =>
    (await calls()).some((args) => prefix.every((part, index) => args[index] === part))

/** Der Text im Terminal des Vollbilds. */
const terminalText = () =>
  inPage(() => {
    const terminal = document.querySelector('.fullscreen:not(.hidden) .host')?.minimapTerminal
    if (!terminal) return ''
    const buffer = terminal.buffer.active
    const lines = []
    for (let row = 0; row < buffer.length; row += 1) lines.push(buffer.getLine(row)?.translateToString(true) ?? '')
    return lines.join('\n')
  })

/**
 * Öffnet die Umgebung Polarstern und wechselt in ihr Fenster. Die Specs des Studios laufen in dieser Stufe vorher
 * und lassen die App offen; `openProject` findet das Fenster am Titel und wartet so lange wie beim Start.
 */
const openPolarstern = () => openProject()

// Titel `<Job> › <Use Case>` nach dem Katalog in docs/e2e-teststrategie.md, Schritte als `test.step`.
// Die Fälle bauen in dieser Reihenfolge aufeinander: Die Session aus „Mit einer Session arbeiten“
// läuft in den Fällen danach weiter. Scheitert einer, laufen die übrigen darum nicht: Der neue Worker beginnt mit dem
// angelegten Profil, ohne die geöffnete Session (testarchitektur/96), und sie scheiterten nur an ihm.
test.describe.configure({ mode: 'serial' })

test.describe('Projekt aufnehmen › Minimap mit claude im PATH starten', () => {
  test('Startseite steht und claude ist über das nachgebaute Programm geprüft', async () => {
    await test.step('Minimap starten', async () => {
      await expect(byRole('heading', 'Startseite')).toBeVisible()
    })
    await test.step('Prüfung von claude abwarten', async () => {
      await waitUntil(called('attach', '--help'), {
        timeoutMsg: 'Die Prüfung beim Start lief nicht über das nachgebaute claude.'
      })
      expect(await calls()).toEqual(
        expect.arrayContaining([
          ['agents', '--json'],
          ['attach', '--help']
        ])
      )
    })
  })
})

test.describe('Mit einer Session arbeiten › Neue Session starten und tippen', () => {
  test('Neue Session zeigt die Ausgabe von claude und nimmt Eingaben an', async () => {
    await test.step('Umgebung Polarstern öffnen', async () => {
      await openPolarstern()
      const { installation } = await inPage(() => window.minimap.gitActions.requirement({ refresh: false }))
      expect(installation, 'Git in der Startumgebung der App').toMatchObject({ state: 'ready' })
      // Ohne Sessions zeigt die Umgebung keine Zähler (Feinschliff 10), nur „Neue Session“.
      await expect(find('button*=Neue Session', find('main'))).toBeVisible()
    })
    const attachId = await test.step('„Neue Session“ klicken', async () => {
      await find('button*=Neue Session', find('main')).click()
      await waitUntil(called('--bg'), { timeoutMsg: '`claude --bg` kam nicht beim nachgebauten claude an.' })
      // Der Aufruf steht schon im Protokoll, während das nachgebaute claude den Auftrag anlegt.
      const jobs = await waitUntil(
        async () => {
          const entries = await readdir(join(claudeDir, 'jobs'))
          return entries.length > 0 ? entries : undefined
        },
        { timeoutMsg: 'Das nachgebaute claude hat keinen Auftrag angelegt.' }
      )
      expect(jobs).toHaveLength(1)
      return jobs[0]
    })
    await test.step('Terminal zeigt die Ausgabe der Session', async () => {
      await waitUntil(called('attach', attachId), { timeoutMsg: `\`claude attach ${attachId}\` lief nicht.` })
      await waitUntil(async () => (await terminalText()).includes('Bereit.'), {
        timeout: 30_000,
        timeoutMsg: 'Das Terminal zeigt die Ausgabe des nachgebauten claude nicht.'
      })
      expect(await terminalText()).toContain('Nachgebaut')
    })
    await test.step('„hallo“ tippen', async () => {
      // Vor der Freigabe übergibt die App vorgetippte Zeichen als Bracketed Paste.
      // Erst danach kommt „hallo“ als zusammenhängende normale Eingabe an.
      await expect(find('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-helper-textarea')).toBeFocused()
      await keys('hallo')
      const input = join(claudeDir, `fake-input-${attachId}`)
      await expect
        .poll(async () => (await readFile(input, 'utf8').catch(() => '')).includes('hallo'), {
          message: 'Die Eingabe kam im nachgebauten claude nicht an.'
        })
        .toBe(true)
    })
  })
})

test.describe('Mit einer Session arbeiten › Terminal ohne mitgeliefertes ConPTY', () => {
  // ConPTY gibt es nur unter Windows; `@nur-windows` listet den Fall nur dort (playwright.config.mjs).
  test(
    'Terminal zeigt mit dem ConPTY von Windows seine Ausgabe, und das Protokoll nennt das Fehlen (Feinschliff 21)',
    { tag: '@nur-windows' },
    async () => {
      // Der Neustart wartet unter Windows bis zu 15 s auf das Ende der App mit laufender Session, dann startet sie
      // neu; zusammen mit dem Öffnen der Umgebung reichen die 45 s eines Falls dafür nicht sicher.
      test.setTimeout(90_000)
      // Das Fehlen steht absichtlich als Fehler im Protokoll (testarchitektur/75).
      expectMainError({ operation: 'Mitgeliefertes ConPTY fehlt' })
      // Der Helfer prüft beim ersten Terminal, ob conpty.dll und OpenConsole.exe da sind. Der
      // E2E-Bau lässt ihn OpenConsole.exe übersehen; die Datei selbst teilen parallele Läufe und
      // andere Arbeitskopien, umbenennen ließe dort Terminals scheitern (reliability/15).
      const logs = await host.paths.logs()
      const missingLogged = async () =>
        (await readFile(join(logs, 'main.log'), 'utf8').catch(() => ''))
          .split('\n')
          .filter(Boolean)
          .map((line) => JSON.parse(line))
          .some((entry) => entry.operation?.startsWith('Mitgeliefertes ConPTY fehlt'))
      const allTerminals = () =>
        inPage(() =>
          [...document.querySelectorAll('.host')].map((host) => {
            const buffer = host.minimapTerminal?.buffer.active
            if (!buffer) return ''
            const lines = []
            for (let row = 0; row < buffer.length; row += 1)
              lines.push(buffer.getLine(row)?.translateToString(true) ?? '')
            return lines.join('\n')
          })
        )
      // Der Fall löst die Meldung absichtlich aus; sonst ließe die Fehlerprüfung (testarchitektur/75) ihn scheitern.
      expectMainError({ operation: 'Mitgeliefertes ConPTY fehlt' })
      // Der Helfer prüft beim ersten Terminal und merkt es sich: Die Datei fehlt
      // darum schon beim Start der App.
      process.env.MINIMAP_E2E_HIDE_CONPTY = '1'
      try {
        await test.step('Minimap ohne mitgeliefertes ConPTY neu starten', async () => {
          await restartApp()
          await expect(find('h1=Startseite')).toBeVisible()
        })
        await test.step('Umgebung Polarstern öffnen', async () => {
          await openPolarstern()
          await expect.poll(missingLogged, { message: 'Das fehlende ConPTY steht nicht in main.log.' }).toBe(true)
        })
        await test.step('Terminal der laufenden Session ansehen', async () => {
          // Mit dem ConPTY von Windows zeigt das Terminal der Session aus dem Fall davor trotzdem seine Ausgabe.
          await expect
            .poll(async () => (await allTerminals()).some((text) => text.includes('Bereit.')), {
              timeout: 30_000,
              message: 'Ohne mitgeliefertes ConPTY zeigt das Terminal nichts.'
            })
            .toBe(true)
        })
      } finally {
        delete process.env.MINIMAP_E2E_HIDE_CONPTY
      }
    }
  )
})

// Nach den Fällen davor läuft die Session aus „Neue Session starten und tippen“ noch.
test.describe('Nichts verlieren › Minimap mit laufender Session beenden', () => {
  test('Rückfrage im Fenster statt einer Meldung des Systems, und Abbrechen lässt die App offen (app-rahmen/27)', async () => {
    await test.step('Umgebung Polarstern öffnen', async () => {
      // Nach dem Neustart im Fall davor ist womöglich nur die Startseite offen. Ihre Liste zeigt die Session als
      // „läuft“, doch ohne Fenster einer Umgebung zählt das Beenden keine und fragt nicht.
      await openPolarstern()
    })
    await test.step('Warten, bis eine Session läuft', async () => {
      await expect
        .poll(
          () =>
            inPage(() =>
              [...document.querySelectorAll('.status-word')].some((word) => word.textContent.includes('läuft'))
            ),
          { timeout: 20_000, message: 'Keine Session hat den Status „läuft“.' }
        )
        .toBe(true)
    })
    const native = await host.mockDialog('message')
    const question = find('dialog.quit-question')
    const appStillOpen = async () => expect(await host.window.count()).toBeGreaterThan(0)
    try {
      await test.step('Minimap beenden', async () => {
        await host.quit()
        await expect(question).toBeVisible()
        await expect(find('h1', question)).toHaveText('Minimap beenden? 1 Session arbeitet noch.')
        await expect(question).toContainText('Sessions, die du nicht beendest, laufen im Hintergrund weiter.')
        await expect(find('button.stop', question)).toHaveText('1 laufende beenden')
        await expect(find('button.cancel', question)).toContainText('Abbrechen')
        // Vorgewählt ist, was nichts beendet.
        await expect(find('button.keep', question)).toHaveText('Im Hintergrund weiterlaufen lassen')
        await expect(find('button.keep', question)).toBeFocused()
      })
      await test.step('Esc drücken', async () => {
        await keys(Key.Escape)
        await expect(question).not.toBeAttached()
        await appStillOpen()
      })
      await test.step('Noch einmal beenden und „Abbrechen“ klicken', async () => {
        await host.quit()
        await find('button.cancel', question).click()
        await expect(question).not.toBeAttached()
        await appStillOpen()
        expect(await native.calls()).toEqual([])
      })
    } finally {
      await native.restore()
    }
  })
})
