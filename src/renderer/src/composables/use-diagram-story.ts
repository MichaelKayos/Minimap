import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { drawPicture, type Picture } from '../../../shared/diagrams/picture'
import type { PaneId } from '../../../shared/pane'
import { api } from '../app/api'
import { readStory, type ShownStory } from '../diagrams/story'
import { isOwnUpdate, type ViewMode } from '../preview/file-view'
import { DIAGRAM_WORDS } from '../../../shared/diagrams/words'
import { currentLanguage } from './use-i18n'

interface ShownPicture extends Picture {
  /** Die Adresse des Bilds im Fenster (`blob:`); als Bild geladen läuft darin kein Skript. */
  url: string
}

/**
 * Die Story einer Diagrammdatei in einem Feld (agent-driven-interactions/74). Die Datei liest und beobachtet die
 * Vorschau des Felds; hier kommt jeder neue Stand an, und der gezeigte Schritt bleibt dabei stehen.
 */
export function useDiagramStory(own: { path: string; pane: PaneId }) {
  const mode = ref<ViewMode>('loading')
  const story = shallowRef<ShownStory>()
  const wanted = ref(0)
  const at = computed(() => Math.min(wanted.value, Math.max(0, (story.value?.stops.length ?? 0) - 1)))
  const stop = computed(() => story.value?.stops[at.value])
  const picture = shallowRef<ShownPicture>()
  const failed = ref(false)

  function show(next: ShownPicture | undefined): void {
    if (picture.value) URL.revokeObjectURL(picture.value.url)
    picture.value = next
  }

  let round = 0
  watch([stop, currentLanguage], async ([target, language]) => {
    const own = ++round
    failed.value = false
    if (!target) return show(undefined)
    // Die App ist immer dunkel (`nativeTheme.themeSource`).
    const options = { words: DIAGRAM_WORDS[language].picture, theme: 'dark', bare: true } as const
    const drawn = await drawPicture(target, { ...options, revision: story.value?.revision ?? '' }).catch(
      () => undefined
    )
    // Inzwischen steht ein anderer Schritt da, oder das Feld ist zu.
    if (own !== round) return
    if (!drawn || 'reason' in drawn) {
      failed.value = true
      return show(undefined)
    }
    show({ ...drawn, url: URL.createObjectURL(new Blob([drawn.svg], { type: 'image/svg+xml' })) })
  })

  let unsubscribe: (() => void) | undefined
  onMounted(() => {
    unsubscribe = api.preview.onUpdate((update) => {
      if (!isOwnUpdate(update, own)) return
      const read = readStory(update.preview)
      mode.value = read.mode
      if (read.story) story.value = read.story
    })
    // Die Ansicht lädt nach dem Feld: Den ersten Stand hat sie verpasst und bittet noch einmal darum.
    api.preview.show({ slot: own.pane, path: own.path })
  })
  onBeforeUnmount(() => {
    round++
    unsubscribe?.()
    show(undefined)
  })

  const go = (to: number): void => {
    wanted.value = Math.min(Math.max(to, 0), Math.max(0, (story.value?.stops.length ?? 0) - 1))
  }
  /** Die Belege der gezeigten Teile. */
  const sources = computed(() => {
    const parts = new Set(picture.value?.parts)
    return (stop.value?.diagram.sources ?? []).flatMap(({ id, label, source }) =>
      source !== undefined && parts.has(id) ? [{ label, source }] : []
    )
  })
  return { mode, story, at, stop, picture, failed, sources, go }
}
