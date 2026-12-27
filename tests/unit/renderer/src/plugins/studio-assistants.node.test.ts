/**
 * Renderer-Teil der Assistenten des Studios (erweiterungen/31): Er bietet `design-studio.tabs` mit den Reitern
 * Interview, Recherche und Ideen an, jede `id` einmal; Seitenleiste und Bühne laden erst beim Zeigen (`load`), Einstieg
 * und Knopf der leeren Bühne sind asynchrone Komponenten. `open` und `close` lesen und schreiben die Stores.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { studioAssistantsRenderer } from '@src/renderer/src/plugins/studio-assistants'
import { studioAssistantTabs } from '@src/renderer/src/plugins/studio-assistants/tabs'
import { useInterviewsStore } from '@src/renderer/src/stores/studio-assistants/interviews'
import { useResearchPoolStore } from '@src/renderer/src/stores/studio-assistants/research-pool'
import { useStudioIdeasStore } from '@src/renderer/src/stores/studio-assistants/studio-ideas'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

const tabs = () => {
  const read = studioAssistantTabs.tabs()
  if ('reason' in read) throw new Error(read.reason)
  return read.value
}

describe('Renderer-Teil der Assistenten (erweiterungen/31)', () => {
  it('bietet die drei Reiter über design-studio.tabs an, Teile erst beim Zeigen geladen', () => {
    expect(studioAssistantsRenderer.capabilities?.['design-studio.tabs']).toBe(studioAssistantTabs)
    const all = tabs()
    expect(all.map(({ id }) => id)).toEqual(['interview', 'research', 'ideas'])
    expect(new Set(all.map(({ id }) => id)).size).toBe(all.length)
    const [interview, research, ideas] = all
    expect(interview).toMatchObject({ entry: expect.any(Object), stage: { load: expect.any(Function) } })
    expect(research).toMatchObject({ panel: { load: expect.any(Function) } })
    expect(ideas).toMatchObject({ panel: { load: expect.any(Function) }, start: expect.any(Object) })
    expect(interview?.entry).toHaveProperty('__asyncLoader')
    expect(ideas?.start).toHaveProperty('__asyncLoader')
  })

  it('open und close folgen den Stores; Schließen der Recherche behält die angefangene Notiz', () => {
    const interviews = useInterviewsStore()
    const pool = useResearchPoolStore()
    const ideas = useStudioIdeasStore()
    interviews.visible = true
    pool.visible = true
    pool.draft = { kind: 'interview', source: 'Q', text: 'Anfang' }
    ideas.visible = true
    for (const id of ['interview', 'research', 'ideas']) {
      expect(studioAssistantTabs.open(id)).toEqual({ value: true })
      expect(studioAssistantTabs.close(id)).toEqual({ value: undefined })
      expect(studioAssistantTabs.open(id)).toEqual({ value: false })
    }
    expect(pool.draft?.text).toBe('Anfang')
    expect(studioAssistantTabs.open('gibt-es-nicht')).toEqual({ value: false })
  })
})
