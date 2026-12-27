// Ticket 09/2 (Review B16): Bestätigungen außerhalb des Rahmens (Übergabe, Bericht, Architektur) gelten nur aus dem
// Fenster, das die Frage in dieser Fassung zeigt. Über den echten Rahmen: Ein Baustein, den noch kein Fenster zeigt,
// gehört dem bestätigenden Fenster wie beim Senden aus der Karte im Chat; danach bestätigt kein zweites mehr.
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { shownInteractions } from '@src/main/ipc/routes/interaction-owned'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakePage } from '@tests/fakes/connection'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { sessionA } from '../../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const first = fakePage(1)
const second = fakePage(2)

async function setup() {
  let counter = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom('i1')!, newEventId: () => eventIdFrom(`c${++counter}`)! },
    memoryInteractionStore(() => T0).store
  )
  const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
  const request = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: report.example })
  await controller.call(caller, request, new AbortController().signal)
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => `g${++counter}`
  })
  const shown = shownInteractions({
    registry: {
      environmentOf: (sender: Pick<WindowConnection, 'id'>) => ({ path: absolutePath(ENV), id: String(sender.id) })
    } as never,
    interactionOf: (id) => controller.book().interactions[id],
    platform: { id: 'linux' },
    frame
  })
  return { shown }
}

describe('Bestätigung nur aus dem zeigenden Fenster', () => {
  it('ein ungezeigter Baustein gehört dem bestätigenden Fenster; ein zweites bestätigt danach nicht', async () => {
    const { shown } = await setup()
    expect(shown(first, 'i1', 1)).toMatchObject({ id: 'i1' })
    expect(shown(second, 'i1', 1)).toEqual({ reason: 'unauthorized' })
    expect(shown(first, 'i1', 2)).toEqual({ reason: 'conflict' })
    expect(shown(first, 'i9', 1)).toEqual({ reason: 'unauthorized' })
  })
})
