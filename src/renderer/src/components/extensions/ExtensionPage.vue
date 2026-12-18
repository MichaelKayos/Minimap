<script setup lang="ts">
/**
 * Die Seite einer Nutzer-Erweiterung im Hauptbereich (erweiterungen/10, Q13): Den Rahmen mit Überschrift (sie bekommt
 * den Fokus), Rückweg zum Raster und Verlauf hält der Host; darunter steht die Komponente der Erweiterung mit dem
 * Kontextobjekt als Prop `context` (Q17). Ihr Bündel lädt erst jetzt. Läuft die Erweiterung nicht oder lädt ihr
 * Bündel nicht, sagt ein Wort, warum.
 */
import { computed, markRaw, shallowRef, watch } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { stateWord } from '../../extensions/extension-view'
import { useUserExtensionsStore } from '../../stores/user-extensions'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ page: string }>()
defineEmits<{ back: [] }>()

const t = useMessages()
const store = useUserExtensionsStore()
type Shown = { component: object; context: object } | { reason: string }
const shown = shallowRef<Shown>()

// Neu, wenn die Seite wechselt oder die Erweiterung an- oder ausgeht (Liste gelesen, Schalter, Fehlschlag).
watch(
  [() => props.page, () => store.running],
  async ([name]) => {
    shown.value = undefined
    const result = await store.page(name)
    if (props.page !== name) return
    shown.value = 'component' in result ? { component: markRaw(result.component), context: result.context } : result
  },
  { immediate: true }
)

const title = computed(() => store.pageTitle(props.page, currentLanguage()))
/** Schlug sie fehl, mit Grund; läuft sie sonst nicht: „aus“; sonst lud die Seite nicht. */
const word = computed(() => {
  if (!t.value || !shown.value || !('reason' in shown.value)) return undefined
  const failed = store.failureOf(props.page.slice(0, props.page.indexOf('.')))
  if (failed) return stateWord({ kind: 'failed', reason: failed })
  return shown.value.reason === 'not-running'
    ? stateWord({ kind: 'off' })
    : stateWord({ kind: 'failed', reason: 'load-failed' })
})
</script>

<template>
  <section class="page has-back extension-page" aria-labelledby="extension-page-title">
    <header>
      <button
        type="button"
        class="button quiet back back-link"
        :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'go-backToGrid')"
        @click="$emit('back')"
      >
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1 id="extension-page-title" class="page-title" :lang="title.lang">{{ title.text }}</h1>
    </header>
    <div class="body">
      <component :is="shown.component" v-if="shown && 'component' in shown" :context="shown.context" />
      <p v-else-if="word" role="status">{{ word }}</p>
    </div>
  </section>
</template>
