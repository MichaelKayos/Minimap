// Zweite E2E-Stufe (Ticket 18): Die App läuft mit der echten Plattform. Nur
// `claude` ist nachgebaut (tests/fake-claude) und liegt vorn im PATH, unter
// Windows als `claude.cmd` wie nach einer Installation über npm. So laufen
// Auflösen, Starten über Pipes und das Terminal durch den echten Code.
import { $, browser, expect } from '@wdio/globals'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const claudeDir = join(process.env.MINIMAP_E2E_ROOT, 'claude')

/** Die Aufrufe des nachgebauten `claude`, in ihrer Reihenfolge. */
async function calls() {
  const text = await readFile(join(claudeDir, 'fake-calls.jsonl'), 'utf8').catch(() => '')
  return text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
}

const called = (...prefix) => async () =>
  (await calls()).some((args) => prefix.every((part, index) => args[index] === part))

/** Der Text im Terminal des Vollbilds. */
const terminalText = () => browser.execute(() => {
  const terminal = document.querySelector('.fullscreen:not(.hidden) .host')?.minimapTerminal
  if (!terminal) return ''
  const buffer = terminal.buffer.active
  const lines = []
  for (let row = 0; row < buffer.length; row += 1) lines.push(buffer.getLine(row)?.translateToString(true) ?? '')
  return lines.join('\n')
})

describe('Zweite Stufe: echte Plattform, nachgebautes claude', () => {
  after(async () => {
    // Wie in minimap.e2e.mjs: Der Inspector muss vor dem Ende getrennt sein.
    await browser.electron.execute(() => {
      setImmediate(() => process.getBuiltinModule('node:inspector').close())
    }).catch(() => {})
  })

  it('prüft claude beim Start über das nachgebaute Programm', async () => {
    await expect($('h1=Startseite')).toBeDisplayed()
    await browser.waitUntil(called('attach', '--help'), { timeoutMsg: 'Die Prüfung beim Start lief nicht über das nachgebaute claude.' })
    expect(await calls()).toEqual(expect.arrayContaining([['agents', '--json'], ['attach', '--help']]))
  })

  it('startet eine Session, hängt sich an und gibt Eingaben weiter', async () => {
    const known = await browser.getWindowHandles()
    await $('button*=Polarstern').click()
    let project
    await browser.waitUntil(async () => {
      project = (await browser.getWindowHandles()).find((handle) => !known.includes(handle))
      return !!project
    }, { timeoutMsg: 'Die Umgebung öffnete kein Fenster.' })
    await browser.switchToWindow(project)
    // Ohne Sessions zeigt die Umgebung keine Zähler (Feinschliff 10), nur „Neue Session“.
    await expect($('button*=Neue Session')).toBeDisplayed()

    await $('button*=Neue Session').click()
    await browser.waitUntil(called('--bg'), { timeoutMsg: '`claude --bg` kam nicht beim nachgebauten claude an.' })
    const jobs = await readdir(join(claudeDir, 'jobs'))
    expect(jobs).toHaveLength(1)
    const [attachId] = jobs

    await browser.waitUntil(called('attach', attachId), { timeoutMsg: `\`claude attach ${attachId}\` lief nicht.` })
    await browser.waitUntil(async () => (await terminalText()).includes('Bereit.'), {
      timeout: 30_000,
      timeoutMsg: 'Das Terminal zeigt die Ausgabe des nachgebauten claude nicht.'
    })
    expect(await terminalText()).toContain('Nachgebaut')

    await browser.keys('hallo')
    const input = join(claudeDir, `fake-input-${attachId}`)
    await browser.waitUntil(async () => (await readFile(input, 'utf8').catch(() => '')).includes('hallo'), {
      timeoutMsg: 'Die Eingabe kam im nachgebauten claude nicht an.'
    })
  })
})
