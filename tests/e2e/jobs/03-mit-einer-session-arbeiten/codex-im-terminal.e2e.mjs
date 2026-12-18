// Job 03 „Mit einer Session arbeiten“, Use Case 10 (job.md). „Codex im Terminal“ ist experimentell und
// erst nach der Freigabe in den Einstellungen wählbar; die Journey schaltet nur diese Freigabe um. Statt
// Codex startet der E2E-Build tests/e2e/fixtures/direct-agent.cjs mit denselben Argumenten wie die App
// (tests/e2e/build/main.ts): Es schreibt seine Argumente als `ARGS-<base64>` und je Enter `PTY-<pid>-<n>`.
import { Key, byRole, expect, find, findAll, inPage, keys, page, test } from '../../support/harness.mjs'
import { showProjectGrid } from '../../support/shared.mjs'
import { joinedBuffer } from '../../support/terminal-text.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

// Ein Auftrag, den eine Shell zerlegen oder auswerten würde.
const prompt = '--model "A B" & %PATH%'
const newSessionDialog = () => byRole('dialog', 'Neue Session')
// ohne Namen: Das Feld eines Terminals hat keinen zugänglichen Namen, nur seine Kopfzeile und sein Terminal.
const terminalPane = () => find('.shell-pane')
const terminalInput = () => byRole('textbox', 'Terminal input', terminalPane())
/** Die Kachel eines Terminals im Raster, am Knopf erkannt, der es öffnet. */
const terminalTiles = () => findAll('article').filter({ has: byRole('button', /^Terminal öffnen: /) })
/** Was das Terminal im Feld zeigt, umbrochene Zeilen wieder als eine. */
const output = () => joinedBuffer('.shell-pane .stage .host')
/** Die Terminals, die der Hauptprozess für dieses Fenster hält. */
const kept = () => inPage(() => window.minimap.shell.kept())
/** Die PID des Prozesses im Terminal, aus seiner ersten Zeile. */
const pidOf = async () => /PTY-(\d+)-0/.exec(await output())?.[1]

/** Schaltet nur die experimentelle Freigabe von „Codex im Terminal“ um, wie in den Einstellungen. */
const allowCodexTerminal = (direct) =>
  inPage(async (direct) => {
    const api = window.minimap.providers
    const { value } = await api.preferences()
    const { file: _file, last: _last, ...expected } = value
    const result = await api.savePreferences({ ...expected, direct, expected, confirm: true })
    return 'reason' in result ? result.reason : result.value.direct
  }, direct)

async function pressEnter() {
  await terminalInput().focus()
  await keys(Key.Enter)
}

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Codex im Terminal starten', () => {
    test.afterEach(async () => {
      // Scheitert die Journey vor dem Schließen, liefe Codex weiter (es kennt kein `exit`), und das
      // Schließen des Fensters fragte nach ihm: Der Hauptprozess schließt jedes Terminal des Fensters.
      await inPage(async () => {
        for (const { terminalId } of await window.minimap.shell.kept()) window.minimap.terminal.close({ terminalId })
      }).catch(() => undefined)
      await allowCodexTerminal(false).catch(() => undefined)
    })

    test('Codex bekommt den Auftrag als ein Argument, und sein Terminal übersteht das Neuladen', async () => {
      let pid
      let shellId

      await test.step('Umgebung Nordlicht öffnen, „Codex im Terminal“ freigeben', async () => {
        await openProject()
        expect(await allowCodexTerminal(true)).toBe(true)
        expect(await kept()).toEqual([])
      })

      await test.step('„Mit Optionen“: Anbieter Claude Code', async () => {
        await byRole('button', 'Mit Optionen').click()
        await expect(byRole('combobox', 'Anbieter', newSessionDialog())).toHaveValue('claude')
      })

      await test.step('Anbieter „Codex“: Session-Art Terminal', async () => {
        await byRole('combobox', 'Anbieter', newSessionDialog()).selectOption({ label: 'Codex' })
        await expect(byRole('combobox', 'Session-Art', newSessionDialog())).toHaveValue('terminal:codex')
      })

      await test.step('Auftrag mit Anführungszeichen, & und %PATH%, „Starten“', async () => {
        await byRole('textbox', /^Erste Nachricht/, newSessionDialog()).fill(prompt)
        await byRole('button', /^Starten/, newSessionDialog()).click()
        // Neben den laufenden Sessions der Vorlage startet die App ohne Rückfrage (ADR 0024).
        await expect(terminalPane()).toBeVisible()
      })

      await test.step('Das Terminal von Codex: der Auftrag kam unverändert als ein Argument', async () => {
        await expect.poll(pidOf).toMatch(/^\d+$/)
        pid = await pidOf()
        expect(await output()).toContain(`ARGS-${Buffer.from(JSON.stringify(['--', prompt])).toString('base64')}`)
      })

      await test.step('Der Hauptprozess hält es als laufendes Terminal von Codex', async () => {
        const [first] = await kept()
        expect(first).toMatchObject({ agent: 'codex', ended: false, shellId: expect.stringMatching(/^agent-/) })
        shellId = first.shellId
      })

      await test.step('Enter: Codex bekommt die Taste', async () => {
        await pressEnter()
        await expect.poll(output).toContain(`PTY-${pid}-1`)
      })

      await test.step('Neu laden: genau eine Kachel mit dem Terminal im Raster', async () => {
        await page().reload()
        await showProjectGrid()
        await expect(byRole('button', /^Beendet \(/)).toBeVisible()
        await expect(terminalTiles()).toHaveCount(1)
      })

      await test.step('Kachel öffnen: dasselbe Terminal mit seiner Ausgabe', async () => {
        await byRole('button', /^Terminal öffnen: /, terminalTiles()).click()
        await expect.poll(output).toContain(`PTY-${pid}-1`)
        expect(await kept()).toMatchObject([{ shellId, agent: 'codex', ended: false }])
      })

      await test.step('Enter: derselbe Prozess antwortet', async () => {
        await pressEnter()
        await expect.poll(output).toContain(`PTY-${pid}-2`)
      })

      await test.step('„Weitere Aktionen“ › „Terminal schließen“, bestätigen: kein Terminal mehr', async () => {
        await byRole('button', 'Weitere Aktionen', terminalPane()).click()
        await byRole('menuitem', 'Terminal schließen').click()
        // Codex läuft noch: Die Rückfrage nennt das Programm („… läuft noch. Schließen?“).
        await byRole('button', /^Terminal schließen/, byRole('dialog', / läuft noch\. Schließen\?$/)).click()
        await expect(terminalTiles()).toHaveCount(0)
        await expect.poll(kept).toEqual([])
      })
    })
  })
})
