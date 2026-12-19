<script setup lang="ts">
/**
 * Der Arbeitsstand am Eingabefeld eines nativen Chats (M15, Ticket 58; D22, D47, D54, Clickdummy Weg
 * 03): die offene Wahl bei Gleichstand, der prüfbare und entfernbare Anhang mit Name und Fassung, oder
 * nach dem Versand die verwendete Fassung. Nichts hier sendet: Erst „Mit Kontext senden“ übergibt den
 * Anhang mit dem ersten Auftrag. Im Seitenbereich und in der Hauptansicht dieselbe Anzeige. Ist das
 * Schreibziel nicht aktiv, steht „Schreibzugriff ruht“ dabei (S-56); der Zustand kommt mit der Liste,
 * die jedes Fenster nach einem Zustandswechsel neu liest. „Schreibziel wechseln“ wählt einen anderen
 * aktiven Stand; der Startort bleibt, der bisherige gilt als früher zugeordnet (S-30, Clickdummy).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSessionsStore } from '../../stores/work-context-sessions'
import { useWorkContextsStore } from '../../stores/work-contexts'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ sessionId: string; fresh: boolean }>()

const t = useMessages()
const words = computed(() => t.value.workContextSessions)
const store = useWorkContextSessionsStore()
const contexts = useWorkContextsStore()
const shown = computed(() => store.composer(props.sessionId))
const titleOf = (id: string) => contexts.contexts.find((item) => item.id === id)?.title ?? ''
const relationWord = computed(() => {
  if (shown.value.kind !== 'link') return ''
  const relation = shown.value.relation
  const labels = words.value.relations
  return 'revision' in relation ? labels[relation.kind](relation.revision) : labels[relation.kind]
})
const attached = computed(() =>
  shown.value.kind === 'link' && shown.value.relation.kind === 'attached' ? shown.value : undefined
)
/** Das Schreibziel ist pausiert, abgeschlossen oder archiviert: Der Agent schreibt nicht hinein. */
const resting = computed(() => {
  if (shown.value.kind !== 'link') return false
  const { contextId } = shown.value.link
  const state = contexts.contexts.find((item) => item.id === contextId)?.state
  return state !== undefined && state !== 'active'
})
/** Angehängt, aber geändert, leer, nicht aktiv oder widerrufen: neu prüfen oder ohne Kontext weiter. */
const blocked = computed(() =>
  shown.value.kind === 'link' && shown.value.link.attached && !attached.value ? shown.value : undefined
)
/** Ohne Schreibziel, aber mit früherer Verknüpfung (etwa nach „Ohne Kontext“): ein Stand lässt sich wieder wählen. */
const unlinked = computed(
  () => shown.value.kind === 'none' && store.links.some((link) => link.session === props.sessionId)
)
/** Andere aktive Stände, zu denen das Schreibziel wechseln kann; nur bei einer ruhenden Beziehung. */
const others = computed(() => {
  const active = contexts.contexts.filter((item) => (item.state ?? 'active') === 'active')
  if (unlinked.value) return active
  if (shown.value.kind !== 'link' || attached.value || blocked.value) return []
  const current = shown.value.link.contextId
  return active.filter((item) => item.id !== current)
})
const switching = ref(false)
async function retarget(id: string) {
  switching.value = false
  // Eine schon verknüpfte Session bekommt nie einen neuen Startort (S-30).
  await store.retarget(props.sessionId, id)
}
</script>

<template>
  <div class="native-work-context">
    <h2 v-if="fresh" class="fresh">{{ words.empty }}</h2>
    <div v-if="shown.kind === 'choice'" class="choice" role="group" :aria-label="words.choose">
      <b>{{ words.choose }} · {{ words.reasons[shown.reason] }}</b>
      <button v-for="id in shown.ids" :key="id" type="button" class="button small" @click="store.choose(sessionId, id)">
        <AppIcon name="layers" /> {{ titleOf(id) }}
      </button>
      <button type="button" class="button small quiet" @click="store.detach(sessionId)">{{ words.without }}</button>
    </div>
    <div v-else-if="attached" class="attachment">
      <div class="row">
        <AppIcon name="layers" />
        <b class="truncate">{{ attached.preview?.title }} · V{{ attached.link.attached?.revision }}</b>
        <button
          type="button"
          class="button quiet square remove"
          :aria-label="words.remove"
          :title="words.remove"
          @click="store.detach(sessionId)"
        >
          <AppIcon name="close" />
        </button>
      </div>
      <small role="status">{{ words.notSent }}</small>
      <details>
        <summary>{{ words.view }}</summary>
        <pre class="preview">{{ attached.preview?.text }}</pre>
      </details>
    </div>
    <div v-else-if="blocked" class="notice" role="status">
      <span>{{ relationWord }}</span>
      <button
        v-if="blocked.relation.kind === 'recheck' && blocked.preview"
        type="button"
        class="button small"
        @click="store.recheck(sessionId)"
      >
        {{ words.review }}
      </button>
      <button type="button" class="button small quiet" @click="store.detach(sessionId)">{{ words.without }}</button>
    </div>
    <div v-else-if="shown.kind === 'removed'" class="notice" role="status">
      <span>{{ t.workContextDeletion.removed }}</span>
      <button type="button" class="button small quiet" @click="store.detach(sessionId)">{{ words.without }}</button>
    </div>
    <p v-else-if="shown.kind === 'link'" class="relation" role="status">
      <AppIcon name="layers" /> <span class="truncate">{{ titleOf(shown.link.contextId) }} · {{ relationWord }}</span>
    </p>
    <div v-if="others.length" class="retarget">
      <button type="button" class="button small quiet" :aria-expanded="switching" @click="switching = !switching">
        <AppIcon name="layers" /> {{ unlinked ? words.choose : words.retarget }}
      </button>
      <div v-if="switching" class="choice" role="group" :aria-label="words.retarget">
        <button v-for="item in others" :key="item.id" type="button" class="button small" @click="retarget(item.id)">
          {{ item.title }}
        </button>
      </div>
    </div>
    <small v-if="resting" class="write-paused" role="status">{{ words.writePaused }}</small>
  </div>
</template>

<style scoped>
.native-work-context {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.native-work-context:empty {
  display: none;
}

.fresh {
  margin: 0;
  font-size: var(--text-base);
}

.choice,
.notice,
.retarget {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.attachment {
  display: grid;
  gap: 2px;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
}

.attachment .row,
.relation {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
}

.attachment .remove {
  margin-inline-start: auto;
}

.attachment small,
.relation,
.write-paused {
  color: var(--muted);
  font-size: var(--text-s);
}

.preview {
  max-height: 200px;
  margin: 4px 0 0;
  overflow: auto;
  white-space: pre-wrap;
  font-size: var(--text-s);
}

.native-work-context :deep(svg) {
  flex: none;
  width: 12px;
  height: 12px;
}
</style>
