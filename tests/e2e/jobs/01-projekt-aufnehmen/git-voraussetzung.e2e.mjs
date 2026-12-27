// Git-Erkennung und erneute Prüfung über das echte Fenster und die IPC-Grenze.
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, byRole, page, inPage, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

nordlicht(({ startPage, openProject }) => {
  test('zu altes Git lässt das Öffnen zu und die erneute Prüfung erkennt Git 2.45 ohne Repository', async () => {
    const answers = join(e2eRoot, 'git-antworten.json')
    const setVersion = (version) =>
      writeFile(answers, JSON.stringify([{ args: ['--version'], stdout: 'git version ' + version + '\n' }]))
    await startPage()
    try {
      await setVersion('2.44.0')
      await byRole('button', 'Erneut prüfen').click()
      await expect(page().getByRole('status').filter({ hasText: 'Git zu alt' })).toContainText('Git zu alt')
      await expect(page().getByRole('status').filter({ hasText: 'Git zu alt' })).toContainText('2.45')
      await openProject()
      await expect(page().getByRole('status').filter({ hasText: 'Git zu alt' })).toContainText('2.44.0')
      await setVersion('2.45.0')
      await byRole('button', 'Erneut prüfen').click()
      await expect(byRole('button', 'Erneut prüfen')).not.toBeAttached()
      expect(await inPage(() => window.minimap.gitActions.requirement({ refresh: false }))).toMatchObject({
        installation: { state: 'ready', version: '2.45.0' },
        repository: 'no-repo'
      })
    } finally {
      await rm(answers, { force: true })
      await inPage(() => window.minimap.gitActions.requirement({ refresh: true }))
    }
  })
})
