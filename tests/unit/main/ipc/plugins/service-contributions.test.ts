// Die Beiträge der Interaktionsseiten und der Inbox vor und nach dem Start (agent-driven-interactions, Regel aus
// erweiterungen/19): Was nur fragt, bleibt ohne Start neutral; wer einen Dienst braucht oder ein Warten meldet, startet.
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { describe, expect, it, vi } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { InteractionWait } from '@src/main/ports/interaction-controller'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { routeHarness } from '@tests/support/route-harness'

const base = { messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }
const log = { error: vi.fn(), info: vi.fn() }

function started() {
  const provided = vi.fn()
  const waits: InteractionWait[] = []
  const probe = defineMainPlugin(definePlugin({ id: 'probe', ...base }), {
    provides: () => (provided(), { guest: 7 }),
    routes: () => ({}),
    contributes: {
      switchOffWork: () => 1,
      isGuest: (own, page) => page.pageId === own.provided.guest,
      decisionWaits: (_own, wait) => void waits.push(wait)
    }
  })
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const contributions = createPluginContributions(log)
  routeHarness<Page>((router) => void switchMainPlugins([probe], router, {}, log, { settings, contributions }))
  return { provided, waits, contributions }
}

describe('Beiträge der Dienste vor dem Start', () => {
  it('Fragen nach Gästen und laufender Arbeit bleiben neutral und starten nichts', () => {
    const { provided, contributions } = started()
    expect(contributions.isGuest({ pageId: 7 })).toBe(false)
    expect(contributions.runningWorkOf('probe')).toEqual([])
    expect(provided).not.toHaveBeenCalled()
  })

  it('ein gemeldetes Warten startet die Erweiterung und kommt an; danach antworten auch die Fragen', () => {
    const { provided, waits, contributions } = started()
    const wait = { kind: 'waiting' } as InteractionWait
    contributions.decisionWaits(wait)
    expect(provided).toHaveBeenCalledOnce()
    expect(waits).toEqual([wait])
    expect(contributions.isGuest({ pageId: 7 })).toBe(true)
    expect(contributions.isGuest({ pageId: 8 })).toBe(false)
  })
})
