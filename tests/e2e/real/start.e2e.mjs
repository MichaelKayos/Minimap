// Zweite E2E-Stufe (Ticket 18): Die App läuft mit der echten Plattform. Nur
// `claude` ist nachgebaut (tests/fake-claude) und liegt vorn im PATH, unter
// Windows als `claude.cmd` wie nach einer Installation über npm. So laufen
// Auflösen, Starten über Pipes und das Terminal durch den echten Code.
import { readdir, readFile, rename } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import {
  expect,
  find,
  inPage,
  Key,
  keys,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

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

/** Öffnet die Umgebung Polarstern von der Startseite und wechselt in ihr Fenster. */
async function openPolarstern() {
  const known = windows()
  await find('button*=Polarstern').click()
  const project = await waitUntil(() => windows().find((candidate) => !known.includes(candidate)), {
    timeoutMsg: 'Die Umgebung öffnete kein Fenster.'
  })
  await switchTo(project)
}

test.describe('Zweite Stufe: echte Plattform, nachgebautes claude', () => {
  test('prüft claude beim Start über das nachgebaute Programm', async () => {
    await expect(find('h1=Startseite')).toBeVisible()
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

  test('startet eine Session, hängt sich an und gibt Eingaben weiter', async () => {
    await openPolarstern()
    // Ohne Sessions zeigt die Umgebung keine Zähler (Feinschliff 10), nur „Neue Session“.
    await expect(find('button*=Neue Session', find('main'))).toBeVisible()

    await find('button*=Neue Session', find('main')).click()
    await waitUntil(called('--bg'), { timeoutMsg: '`claude --bg` kam nicht beim nachgebauten claude an.' })
    const jobs = await readdir(join(claudeDir, 'jobs'))
    expect(jobs).toHaveLength(1)
    const [attachId] = jobs

    await waitUntil(called('attach', attachId), { timeoutMsg: `\`claude attach ${attachId}\` lief nicht.` })
    await waitUntil(async () => (await terminalText()).includes('Bereit.'), {
      timeout: 30_000,
      timeoutMsg: 'Das Terminal zeigt die Ausgabe des nachgebauten claude nicht.'
    })
    expect(await terminalText()).toContain('Nachgebaut')

    // Vor der Freigabe übergibt die App vorgetippte Zeichen als Bracketed Paste.
    // Erst danach kommt „hallo“ als zusammenhängende normale Eingabe an.
    await expect(find('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-helper-textarea')).toBeFocused()
    await keys('hallo')
    const input = join(claudeDir, `fake-input-${attachId}`)
    await waitUntil(async () => (await readFile(input, 'utf8').catch(() => '')).includes('hallo'), {
      timeoutMsg: 'Die Eingabe kam im nachgebauten claude nicht an.'
    })
  })

  test('läuft ohne mitgeliefertes ConPTY mit dem eingebauten weiter und schreibt es ins Protokoll (Feinschliff 21)', async () => {
    test.skip(process.platform !== 'win32', 'ConPTY gibt es nur unter Windows.')
    // Der Helfer prüft bei jedem Terminal, ob conpty.dll und OpenConsole.exe da sind.
    const nodePty = dirname(createRequire(import.meta.url).resolve('node-pty/package.json'))
    const openConsole = join(nodePty, 'prebuilds', `win32-${process.arch}`, 'conpty', 'OpenConsole.exe')
    const hidden = `${openConsole}.feinschliff21`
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
    // Der Helfer prüft beim ersten Terminal und merkt es sich: Die Datei fehlt
    // darum schon beim Start der App.
    await rename(openConsole, hidden)
    try {
      await restartApp()
      await expect(find('h1=Startseite')).toBeVisible()
      await openPolarstern()
      await waitUntil(missingLogged, { timeoutMsg: 'Das fehlende ConPTY steht nicht in main.log.' })
      // Mit dem ConPTY von Windows zeigt das Terminal der Session aus dem Fall davor trotzdem seine Ausgabe.
      await waitUntil(async () => (await allTerminals()).some((text) => text.includes('Bereit.')), {
        timeout: 30_000,
        timeoutMsg: 'Ohne mitgeliefertes ConPTY zeigt das Terminal nichts.'
      })
    } finally {
      await rename(hidden, openConsole)
    }
  })

  // Nach den Fällen davor läuft die Session aus „startet eine Session …“ noch.
  test('fragt beim Beenden mit laufender Session im Fenster, nicht mit einer Meldung des Systems (app-rahmen/27)', async () => {
    await waitUntil(
      () =>
        inPage(() => [...document.querySelectorAll('.status-word')].some((word) => word.textContent.includes('läuft'))),
      { timeout: 20_000, timeoutMsg: 'Keine Session hat den Status „läuft“.' }
    )
    const native = await host.mockDialog('message')
    const question = find('dialog.quit-question')
    const appStillOpen = async () => expect(await host.window.count()).toBeGreaterThan(0)
    try {
      await host.quit()
      await expect(question).toBeVisible()
      await expect(find('h1', question)).toHaveText('Minimap beenden? 1 Session arbeitet noch.')
      await expect(question).toContainText('Sessions, die du nicht beendest, laufen im Hintergrund weiter.')
      await expect(find('button.stop', question)).toHaveText('1 laufende beenden')
      await expect(find('button.cancel', question)).toContainText('Abbrechen')
      // Vorgewählt ist, was nichts beendet.
      await expect(find('button.keep', question)).toHaveText('Im Hintergrund weiterlaufen lassen')
      await expect(find('button.keep', question)).toBeFocused()

      await keys(Key.Escape)
      await expect(question).not.toBeAttached()
      await appStillOpen()

      await host.quit()
      await find('button.cancel', question).click()
      await expect(question).not.toBeAttached()
      await appStillOpen()
      expect(await native.calls()).toEqual([])
    } finally {
      await native.restore()
    }
  })
})
