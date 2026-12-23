/**
 * Aufzeichnung des Eintrags des Inbox-Programms für Clients (`inbox --environment <pfad>`, cli-aufrufe/06): die
 * Konfiguration, die der Inbox-Zugang zeigt, Byte für Byte wie vor der Migration auf den Katalog, unter
 * `fixtures/cli-aufrufe/minimap-inbox/`. Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { inboxAccess } from '@src/shared/contract/inbox-access'
import { routeInboxAccess } from '@src/main/ipc/routes/inbox-access'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const FILE = join(import.meta.dirname, '../../../../../fixtures/cli-aufrufe/minimap-inbox/eintrag.json')

it('Eintrag des Inbox-Programms für Clients wie aufgezeichnet', async () => {
  const route = routeHarness<Page>((router) =>
    routeInboxAccess(router, {
      registry: { environmentOf: vi.fn().mockReturnValue({ path: '/repo', name: 'Test' }) },
      inboxAccess: undefined,
      inboxCoordinator: {
        resolve: vi.fn().mockResolvedValue({ value: { context: '/repo', root: '/repo' } }),
        run: vi.fn(),
        connect: vi.fn()
      },
      appFiles: {
        info: () => ({ packaged: true }),
        bundled: (...names: string[]) => ['/opt/Minimap/resources', ...names].join('/')
      } as never,
      gitFiles: { kind: vi.fn().mockResolvedValue('file') } as never,
      platform: { id: 'linux' }
    })
  )
  const result = await route.call(inboxAccess.configuration, { verify: false }, fakePage(1))
  if (!('value' in result)) return expect.unreachable('keine Konfiguration')
  const bytes = JSON.stringify({ configuration: result.value.configuration }, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(FILE), { recursive: true })
    writeFileSync(FILE, bytes)
  }
  expect(bytes).toBe(readFileSync(FILE, 'utf8'))
})
