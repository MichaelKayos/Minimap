import { expect, find, inPage, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { chooseInEntryMenu, explorerRow, menuOf, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

const kept = () => inPage(() => window.minimap.shell.kept())

nordlicht(({ openProject }) => {
  test('„Terminal schließen“ widerruft auch einen noch geprüften Startordner (terminal/71)', async () => {
    await openProject()
    let gate
    try {
      await menuOf(explorerRow('src'))
      gate = await host.holdFolderKind('src')
      await chooseInEntryMenu('Terminal hier öffnen')
      await waitUntil(gate.started)
      const pane = find('.shell-pane')
      await expect(pane).toBeVisible()
      expect(await kept()).toEqual([])

      await pane.locator('button.pane-more').click()
      await find('button[role="menuitem"]*=Terminal schließen').click()
      await expect(pane).not.toBeAttached()
      expect(await kept()).toEqual([])
      await gate.release()
      expect(await kept()).toEqual([])
      await expect(find('article.shell')).not.toBeAttached()
    } finally {
      await gate?.release()
      await restoreMenus()
    }
  })
})
