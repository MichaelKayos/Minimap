// sandbox-projekt/08: Ist der Ordner eines entfernten Eintrags gelöscht, holt „Rückgängig“ ihn nicht zurück.
import { pathPlatformFor } from '@src/shared/path-containment'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonRecents } from '@src/main/adapters/app-data/recents'
import { createEnvironmentOpener } from '@src/main/environment/open-environment'
import { fakeSystemHost } from '../../fake-system-host'

let root: string
beforeEach(() => (root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-vergessen-')))))
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('holt nur zurück, was es noch gibt', () => {
  const [gone, kept] = [join(root, 'weg'), join(root, 'da')]
  const paths = [gone, kept]
  for (const path of paths) mkdirSync(path)
  writeFileSync(join(root, 'environments.json'), JSON.stringify(paths.map((path) => ({ path, openedAt: 1 }))))
  const opener = createEnvironmentOpener({
    lifecycle: { pathPlatform: pathPlatformFor(process.platform) },
    recents: jsonRecents(createAppData((name) => join(root, name))).environments,
    dialog: fakeSystemHost().dialog,
    registry: { closePage: () => {}, environmentOf: () => null, environmentPages: () => [] },
    windows: { show: () => expect.unreachable(), showRecent: () => {} },
    mayCloseShells: async () => true,
    beforeOpen: async () => {},
    sandboxOf: async () => undefined
  })
  for (const path of paths) opener.forgetRecentEnvironment(path)
  opener.dropForgotten((path) => path === gone)
  for (const path of paths) opener.restoreRecentEnvironment({ path })
  expect(opener.recentEnvironments().map(({ path }) => path)).toEqual([kept])
})
