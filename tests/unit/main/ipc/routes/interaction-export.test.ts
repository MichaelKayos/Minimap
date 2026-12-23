// Ticket 24: Vorschau und Export gelten nur für Interaktionen der Umgebung des Fensters (mit Worktrees), geprüft am
// Vertrag. Der Speicherdialog steht über dem Fenster, das fragt; die Oberfläche nennt weder Inhalt noch Ziel.
import { describe, expect, it } from 'vitest'
import { createInteractionExport } from '@src/main/interaction-frame'
import { routeInteractionExport } from '@src/main/ipc/routes/interaction-export'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactionExport } from '@src/shared/contract/interaction-export'
import { interactions as interactionWords } from '@src/shared/i18n/de/interactions'
import { NOTHING_PRIVATE } from '@src/shared/interactions/export/document'
import { interactionExport as exportCatalog } from '@src/shared/i18n/de/interaction-export'
import { exportWordsOf } from '@src/shared/interactions/export/html'
import type { Interaction } from '@src/shared/interactions/interaction'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { opened, owner, T0 } from '../../../shared/interactions/interactions.testutil'

const here = fakePage(1)
const elsewhere = fakePage(2)

function setup() {
  const inWorktree = { ...opened(undefined, 'i1'), owner: { ...owner, environmentId: '/wt/projekt-a' } }
  const foreign = { ...opened(undefined, 'i2'), owner: { ...owner, environmentId: '/anders' } }
  const byId: Record<string, Interaction> = { i1: inWorktree, i2: foreign }
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders' }
  const asked: WindowConnection['id'][] = []
  const written: string[] = []
  const exporter = createInteractionExport<WindowConnection>({
    versions: () => [],
    viewOf: () => undefined,
    files: {
      write: async (path) => {
        written.push(path)
        return { written: true }
      }
    },
    chooseTarget: async (page, { name }) => {
      asked.push(page.id)
      return `/ziel/${name}`
    },
    words: () => exportWordsOf(exportCatalog, interactionWords),
    now: () => T0
  })
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionExport(router, {
      exporter,
      registry: {
        environmentOf: (sender: Pick<WindowConnection, 'id'>) => {
          const path = paths[sender.id]
          return path ? { path: absolutePath(path), id: String(sender.id) } : undefined
        }
      } as never,
      interactionOf: (id) => byId[id],
      worktrees: { rootsOf: (path) => (path === '/projekt' ? ['/wt/projekt-a'] : []) },
      platform: { id: 'linux' }
    })
  )
  return { route, asked, written }
}

describe('Routen des Exports (Ticket 24)', () => {
  it('zeigt die Vorschau und exportiert eine Interaktion der Umgebung über den Dialog dieses Fensters', async () => {
    const { route, asked, written } = setup()
    expect(await route.call(interactionExport.preview, { interactionId: 'i1', version: 1 }, here)).toEqual({
      offer: { answers: false, quizKey: false, quizAttempts: false },
      limits: ['static_view'],
      formats: ['html', 'json']
    })
    const input = { interactionId: 'i1', version: 1, format: 'json' as const, selection: NOTHING_PRIVATE }
    expect(await route.call(interactionExport.export, input, here)).toEqual({ status: 'written' })
    expect(asked).toEqual([here.id])
    expect(written).toEqual(['/ziel/Wer-soll-zuerst-testen-v1.json'])
  })

  it('eine Interaktion einer anderen Umgebung ist unauthorized, ohne Dialog und ohne Datei', async () => {
    const { route, asked, written } = setup()
    expect(await route.call(interactionExport.preview, { interactionId: 'i2', version: 1 }, here)).toEqual({
      reason: 'unauthorized'
    })
    const input = { interactionId: 'i1', version: 1, format: 'html' as const, selection: NOTHING_PRIVATE }
    expect(await route.call(interactionExport.export, input, elsewhere)).toEqual({ reason: 'unauthorized' })
    expect(asked).toEqual([])
    expect(written).toEqual([])
  })
})
