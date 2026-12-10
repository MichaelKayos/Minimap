import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import { Key, expect, find, keys, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, sessionHeading, backToGrid } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Umbenennen', () => {
    const root = e2eRoot
    const agentsFile = join(root, 'agents.json')
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${sessionId}.jsonl`)
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const pencilOf = (title) => find('.rename', tileOf(title))
    const nameField = () => find('.rename-dialog input')
    const received = () => readFile(join(root, 'eingabe-umbenennen'), 'utf8')
    let agents
    let history

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      history = await readFile(transcript, 'utf8')
    })

    test.afterEach(async () => {
      await writeFile(agentsFile, agents)
      await writeFile(transcript, history)
    })

    async function enterName(name) {
      await expect(nameField()).toBeFocused()
      // Der alte Titel ist markiert. Tippen ersetzt ihn.
      await keys(name)
      await keys(Key.Enter)
      await expect(find('.rename-dialog')).not.toBeAttached()
    }

    test('zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎', async () => {
      await openProject()
      // Das native Menü lässt sich nicht bedienen: Der Hauptprozess merkt es sich.
      await host.contextMenu.capture()
      const menuOf = async (title) => {
        await host.contextMenu.forget()
        await tileOf(title).click({ button: 'right' })
        await waitUntil(() => host.contextMenu.captured())
        return host.contextMenu.items()
      }
      try {
        expect(await menuOf(sessionTitles.review)).toContainEqual(['Umbenennen: Im Terminal /rename tippen.', false])
      } finally {
        await host.contextMenu.restore()
      }
    })

    test('tippt /rename in das Terminal der App, aus Kopfzeile und Kachel', async () => {
      const label = 'Startseite entwerfen'
      await writeFile(
        join(root, 'eingabeumbenennen.json'),
        JSON.stringify([join(root, 'eingabe-umbenennen'), transcript, agentsFile, label])
      )
      const agent = {
        sessionId,
        id: 'eingabeumbenennen',
        name: label,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
      await openProject()
      await find('.live', tileOf(sessionTitles.finished)).click()
      // Umbenennen steht im ⋯-Menü der Kopfzeile (app-rahmen/38); *frei* gilt erst nach fünf Sekunden.
      const pencil = find('[role="menuitem"]=Umbenennen …')
      // Das offene Menü folgt dem Stand: Der Eintrag wird bedienbar, ohne es neu zu öffnen.
      await find('header.bar button.pane-more').click()
      await expect(pencil).toBeVisible()
      await expect(pencil).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
      await pencil.click()
      await enterName('Aus der Kopfzeile')
      await expect(find('h1=Aus der Kopfzeile')).toBeVisible()
      expect(await received()).toBe('/rename Aus der Kopfzeile\r')

      await backToGrid()
      await expect(pencilOf('Aus der Kopfzeile')).toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 })
      await pencilOf('Aus der Kopfzeile').click()
      await enterName('Aus der Kachel')
      await expect(sessionHeading('Aus der Kachel')).toBeVisible()
      expect(await received()).toBe('/rename Aus der Kopfzeile\r/rename Aus der Kachel\r')
    })
  })
})
