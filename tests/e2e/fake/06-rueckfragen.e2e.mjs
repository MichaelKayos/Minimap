import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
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
  textOf,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, backToGrid, isWindows, withDialogs, assetShot } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Rückfragen und Hinweise (Feinschliff 16)', () => {
    test('erklärt jede Berechtigung im Dialog und zeigt die gemerkte Wahl auf der Karte', async () => {
      const choicesFile = (await host.paths.userData()) + '/new-session.json'
      const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await find('button.new-options').click()
        const form = find('dialog.new-session-dialog')
        await expect(form).toBeVisible()
        await expect(find('.caption=Aufwand (Effort)', form)).toBeVisible()
        // Jede Berechtigung im Dropdown; die gewählte zeigt darunter den Wert für claude in
        // Schreibmaschinenschrift und eine Zeile Erklärung.
        const modeSelect = find('select[aria-describedby="permission-mode-note"]', form)
        const codes = []
        for (const option of await findAll('option', modeSelect).all()) codes.push(await option.getAttribute('value'))
        expect(codes).toEqual(['', 'manual', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'bypassPermissions'])
        await expect(find('.mode-note', form)).not.toBeAttached()
        for (const code of codes.slice(1)) {
          await modeSelect.selectOption({ value: code })
          await expect(find('.mode-note code', form)).toHaveText(code)
          expect((await textOf(find('.mode-note', form))).length).toBeGreaterThan(code.length + 10)
        }
        await modeSelect.selectOption({ value: '' })
        // Modelle beim Namen.
        expect(
          (await findAll('option', findAll('select', form).nth(0)).allInnerTexts()).map((text) => text.trim())
        ).toEqual(expect.arrayContaining(['Opus', 'Sonnet']))
        await assetShot('16-neue-session-de')
        await findAll('select', form).nth(0).selectOption({ value: 'opus' })
        await modeSelect.selectOption({ value: 'plan' })
        // Mit diesem Auftrag gelingt der Start im Test (tests/fakes/platform.ts).
        await find('textarea', form).fill('langsamer Start')
        await find('button*=Starten', form).click()
        await expect(form).not.toBeAttached()
        await expect(find('.start-steps')).not.toBeAttached({ timeout: 15_000 })
        await backToGrid()
        await expect(find('.new-card .quick-choices')).toHaveText('opus · plan', innerText)
        // „Zurücksetzen“ im Dialog vergisst sie.
        await find('button.new-options').click()
        await expect(find('button.reset', form)).toBeVisible()
        await find('button.reset', form).click()
        await expect(find('.new-card .quick-choices')).not.toBeAttached()
        await expect(find('button.reset', form)).not.toBeAttached()
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()
      } finally {
        await writeFile(agentsFile, agents)
        await rm(choicesFile, { force: true })
      }
    })

    /** Eine Session mit Transkript, die im Hintergrund läuft. Gibt die Aufräumarbeit zurück. */
    async function backgroundSession(sessionId, id, title) {
      const root = process.env.MINIMAP_E2E_ROOT
      const agentsFile = join(root, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${sessionId}.jsonl`)
      const origin = { sessionId, cwd: project, timestamp: new Date().toISOString() }
      await writeFile(
        transcript,
        [
          { ...origin, type: 'user', message: { role: 'user', content: 'Probe' } },
          {
            ...origin,
            type: 'assistant',
            message: { role: 'assistant', model: 'claude-sonnet-5-5', content: [{ type: 'text', text: 'Erledigt.' }] }
          },
          { type: 'custom-title', sessionId, customTitle: title }
        ]
          .map((line) => JSON.stringify(line))
          .join('\n') + '\n'
      )
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...JSON.parse(agents),
          { sessionId, id, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }
        ])
      )
      return async () => {
        await writeFile(agentsFile, agents)
        await rm(transcript, { force: true })
      }
    }

    /** Beendet die Session über das Quadrat auf ihrer Kachel, unter Windows mit Rückfrage. */
    async function stopOnTile(title, id) {
      await waitUntil(
        () =>
          readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${id}`)).then(
            () => true,
            () => false
          ),
        { timeoutMsg: 'Das Terminal der Session hing nicht an.' }
      )
      await find(
        'button[aria-label="Session beenden"]',
        find(`//article[.//h2[normalize-space(.)="${title}"]]`)
      ).click()
      if (isWindows) await find('button.confirm', find('dialog.stop-question')).click()
    }

    test('zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems', async () => {
      const title = 'Beenden scheitert'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000017', 'stopfehler17', title)
      try {
        await withDialogs(async ({ message }) => {
          await openProject()
          await stopOnTile(title, 'stopfehler17')
          const notice = find('.operation-stack .window-notice')
          await expect(notice).toContainText(`„${title}“ ließ sich nicht beenden.`, innerText)
          await expect(find('.notice-detail', notice)).toContainText('could not reach the session', innerText)
          expect(await message.calls()).toEqual([])
          await find('button=Schließen', notice).click()
          await expect(notice).not.toBeAttached()
        })
      } finally {
        await cleanUp()
      }
    })

    test('setzt eine eben beendete Session über „Fortsetzen“ im Hinweis fort', async () => {
      const title = 'Rückgängig-Probe'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000016', 'zurueck16', title)
      try {
        await openProject()
        await stopOnTile(title, 'zurueck16')
        const stack = find('.operation-stack')
        await expect(stack).toContainText('Session beendet', innerText)
        // Solange die Maus auf dem Hinweis liegt, bleibt er, auch über seine 5 s hinaus.
        await find('button.undo-stop', stack).hover()
        await pause(5600)
        await expect(find('button.undo-stop', stack)).toBeVisible()
        await find('button.undo-stop', stack).click()
        // Das Fortsetzen hängt wieder ein Terminal an: das der neuen ID.
        await waitUntil(
          () =>
            readFile(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-weiter16')).then(
              () => true,
              () => false
            ),
          { timeoutMsg: 'Die Session lief nicht wieder an.' }
        )
        await expect(find('button.undo-stop')).not.toBeAttached()
      } finally {
        await cleanUp()
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-weiter16'), { force: true })
      }
    })

    test('öffnet die Rückfrage „Beenden“ mit Fokus auf „Abbrechen“; Enter beendet nicht', async () => {
      // Nur unter Windows fragt die App bei einer Kachel mit Terminal.
      test.skip(!isWindows, 'Nur unter Windows fragt die App bei einer Kachel mit Terminal.')
      const title = 'Rückfrage-Probe'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000018', 'frage18', title)
      try {
        await openProject()
        await waitUntil(() =>
          readFile(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-frage18')).then(
            () => true,
            () => false
          )
        )
        await find(
          'button[aria-label="Session beenden"]',
          find(`//article[.//h2[normalize-space(.)="${title}"]]`)
        ).click()
        const question = find('dialog.stop-question')
        await expect(question).toBeVisible()
        expect(await inPage(() => document.activeElement?.classList.contains('cancel'))).toBe(true)
        await expect(find('button.confirm', question)).toContainClass('danger')
        await expect(find('button.cancel kbd', question)).toHaveText('Esc', innerText)
        await keys(Key.Enter)
        await expect(question).not.toBeAttached()
        await expect(find('.operation-stack')).not.toBeAttached()
        expect(await readFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), 'utf8')).toContain('frage18')
      } finally {
        await cleanUp()
      }
    })
  })
})
