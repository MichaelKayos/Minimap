import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  find,
  holdKey,
  inPage,
  innerText,
  keys,
  pause,
  releaseKey,
  test,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Datei suchen', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const search = () => find('dialog.file-search')
    const field = () => find('input', search())
    const firstHit = () => find('[role="option"][aria-selected="true"]', search())

    /** „Datei suchen“ im Menü. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInMenu = () =>
      host.menu.click(['Datei', 'Datei suchen …'], { window: projectName }).then(({ accelerator }) => accelerator)

    /** Die markierte Zeile des Baums, wenn sie ganz im sichtbaren Teil liegt. */
    const markedRowInView = () =>
      inPage(() => {
        const row = document.querySelector('[role="treeitem"][aria-selected="true"]')
        if (!row) return undefined
        const view = row.closest('[role="tree"]').parentElement.parentElement.getBoundingClientRect()
        const { top, bottom } = row.getBoundingClientRect()
        return top >= view.top && bottom <= view.bottom ? row.title : undefined
      })

    const waitForMarkedRow = (path) =>
      waitUntil(async () => (await markedRowInView()) === path, {
        timeoutMsg: `„${path}“ ist im Baum nicht markiert zu sehen.`
      })

    // Die Dateien bleiben liegen. Der Testordner verschwindet nach dem Lauf.
    test.beforeAll(async () => {
      await mkdir(join(project, 'viele'), { recursive: true })
      await Promise.all([
        ...Array.from({ length: 150 }, (_, n) => writeFile(join(project, 'viele', `eintrag-${n}.txt`), '')),
        writeFile(join(project, 'viele', 'zuletzt-ziel.txt'), 'Ziel')
      ])
    })

    test('öffnet mit der Lupe, zeigt bei Enter die Datei und scrollt im Baum zu ihr', async () => {
      await openProject()
      await find('button[aria-label="Datei suchen"]').click()
      await expect(field()).toBeFocused()
      await field().fill('zulziel')
      await expect(firstHit()).toHaveText('zuletzt-ziel.txt', innerText)
      await keys(Key.Enter)
      await expect(search()).not.toBeAttached()
      await expect(find('header .path')).toHaveText('viele/zuletzt-ziel.txt', innerText)
      await waitForMarkedRow('viele/zuletzt-ziel.txt')
    })

    test('öffnet sich nicht über einem Dialog', async () => {
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      await expect(find('dialog[open] h1')).toHaveText('Neue Session', innerText)
      await chooseInMenu()
      // Dass nichts geschieht, lässt sich nur abwarten.
      await pause(500)
      await expect(search()).not.toBeAttached()
      await keys(Key.Escape)
    })

    test('liegt über dem Terminal, das Esc erst nach dem Schließen wieder bekommt', async () => {
      const agents = await readFile(agentsFile, 'utf8')
      const received = () => readFile(join(root, 'eingabe-demo0035'), 'utf8')
      const focusedClass = () => inPage(() => document.activeElement.className)
      try {
        await writeFile(
          agentsFile,
          JSON.stringify([
            ...JSON.parse(agents),
            {
              sessionId: '00000000-0000-4000-8000-000000000003',
              id: 'demo0035',
              kind: 'background',
              status: 'idle',
              cwd: project,
              startedAt: Date.now()
            }
          ])
        )
        await openProject()
        await expect(find('article.has-live')).toBeVisible()
        await waitUntil(() =>
          received().then(
            () => true,
            () => false
          )
        )
        await find('article.has-live').click()
        await waitUntil(async () => (await focusedClass()) === 'xterm-helper-textarea')

        await chooseInMenu()
        await expect(field()).toBeFocused()
        await keys('nav')
        await expect(firstHit()).toHaveText('navigation.ts', innerText)
        await keys(Key.Escape)
        await expect(search()).not.toBeAttached()
        await waitUntil(async () => (await focusedClass()) === 'xterm-helper-textarea')
        await pause(300)
        expect(await received()).toBe('')

        await keys(Key.Escape)
        await waitUntil(async () => (await received()) !== '')
        expect(await received()).toBe('\x1b')
        await expect(find('.pane:not(.preview)')).toBeVisible()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })
  })
})
