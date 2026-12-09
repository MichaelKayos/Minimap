// Eine Session ohne Titel heißt in jeder Ansicht gleich: Kachel, Kopfzeile, Auswahl daneben und die
// Listen „Beendet“ und „Archiv“ (SessionListLabel) nehmen den Namen aus `titleOf`, nie „–“ (Feinschliff 10).
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../../builders'
import { renderHtml } from '../render.testutil'
import SessionHeader from '../../../../../../src/renderer/src/components/sessions/SessionHeader.vue'
import SessionListLabel from '../../../../../../src/renderer/src/components/sessions/SessionListLabel.vue'
import SessionPicker from '../../../../../../src/renderer/src/components/sessions/SessionPicker.vue'
import SessionTile from '../../../../../../src/renderer/src/components/sessions/SessionTile.vue'

vi.mock('../../../../../../src/renderer/src/app/api', () => ({ api: { host: { id: 'win32' } } }))
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe(): void {}
    disconnect(): void {}
  }
)

const untitled = session({ id: 's1', status: 'free', location: 'background' })
const name = 'Unbenannte Session'

describe('Session ohne Titel', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it.each([
    ['die Kachel', SessionTile, { session: untitled }],
    ['die Kopfzeile', SessionHeader, { sessionId: 's1', sessions: [untitled] }],
    ['die Auswahl daneben', SessionPicker, { sessions: [untitled] }],
    ['die Listen „Beendet“ und „Archiv“', SessionListLabel, { session: untitled }]
  ])('heißt in %s „Unbenannte Session“, nicht „–“', async (_view, component, props) => {
    const html = await renderHtml(component, props)
    expect(html).toContain(name)
    expect(html).not.toMatch(/>\s*–\s*</)
  })
})
