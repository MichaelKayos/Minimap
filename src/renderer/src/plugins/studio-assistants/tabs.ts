/**
 * Die Reiter der Assistenten im Studio (`design-studio.tabs`, erweiterungen/31; vorher die eigenen Reiter des Studios
 * aus erweiterungen/36): „Interview“ mit dem Einstieg der Assistenten über den Prototypen und dem Gespräch auf der
 * Bühne, „Recherche“ und „Ideen“ in der Seitenleiste; „Ideen“ dazu als Knopf auf der leeren Bühne. Sind Recherche und
 * Ideen beide offen, steht die Recherche.
 *
 * Alle Teile laden erst beim Zeigen: Der Einstieg ist eine asynchrone Komponente, Seitenleiste und Bühne geben
 * `load`. So bleiben die Komponenten der Assistenten aus dem Einstiegs-Chunk (`npm run budget`); hier stehen nur die
 * Stores, die sagen, was offen ist.
 */
import type { ImplOf } from '../../../../shared/capabilities'
import { lazyTabComponent } from '../../composables/use-studio-tabs'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'

const entry = lazyTabComponent(() => import('../../components/studio-assistants/StudioAssistantEntries.vue'))
const ideaStart = lazyTabComponent(() => import('../../components/studio-assistants/StudioIdeaStart.vue'))
// Feste Funktionen: Das Studio macht je Ladefunktion genau eine Komponente (`partComponent`).
const loadInterview = () => import('../../components/studio-assistants/StudioInterview.vue')
const loadResearch = () => import('../../components/studio-assistants/StudioResearch.vue')
const loadIdeas = () => import('../../components/studio-assistants/StudioIdeas.vue')

type TabId = 'interview' | 'research' | 'ideas'

/** Je Reiter, ob er offen ist, und wie er schließt. */
const tabStates: Record<TabId, { open: () => boolean; close: () => void }> = {
  interview: {
    open: () => useInterviewsStore().visible,
    close: () => {
      useInterviewsStore().visible = false
    }
  },
  // Schließen behält eine angefangene Notiz (Wechsel in eine andere Seitenleiste); „Zurück“ verwirft sie selbst.
  research: {
    open: () => useResearchPoolStore().visible,
    close: () => {
      useResearchPoolStore().visible = false
    }
  },
  ideas: {
    open: () => useStudioIdeasStore().visible,
    close: () => {
      useStudioIdeasStore().visible = false
    }
  }
}

const known = (id: string): id is TabId => Object.hasOwn(tabStates, id)

export const studioAssistantTabs: ImplOf<'design-studio.tabs', 'renderer'> = {
  tabs: () => ({
    value: [
      { id: 'interview', entry, stage: { load: loadInterview } },
      { id: 'research', panel: { load: loadResearch } },
      { id: 'ideas', panel: { load: loadIdeas }, start: ideaStart }
    ]
  }),
  open: (id) => ({ value: known(id) && tabStates[id].open() }),
  close: (id) => {
    if (known(id)) tabStates[id].close()
    return { value: undefined }
  }
}
