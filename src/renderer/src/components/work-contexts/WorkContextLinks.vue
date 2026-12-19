<script setup lang="ts">
/**
 * Verknüpfungen eines Arbeitsstands (M15, Ticket 57; D02): Features, Tickets, Branches und
 * Dateien, beliebig viele oder keine. Je Verknüpfung Art, Name und ihr Zustand in der
 * Arbeitskopie dieses Fensters als Wort; eine geänderte Datei übernimmt der Nutzer ausdrücklich.
 * Vorschläge für Tickets und Features kommen aus dem Board, Branches und Dateien als Name.
 */
import { computed, ref, useId, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { adoptable, emphasized, linkLabel } from '../../work-contexts/links'
import { LINK_KINDS, LINK_LIMITS, validRef, type LinkKind, type LinkView } from '../../../../shared/work-contexts/links'

const props = defineProps<{ id: string }>()

const t = useMessages()
const lifecycle = useWorkContextLifecycleStore()
const board = useWorkflowStateStore()
const listId = useId()
const words = computed(() => t.value.workContextLifecycle.links)
const links = computed(() => lifecycle.links[props.id] ?? [])
const kind = ref<LinkKind>('ticket')
const ref_ = ref('')
const busy = ref(false)

watch(
  () => props.id,
  (id) => void lifecycle.loadLinks(id),
  { immediate: true }
)

/** Tickets und Features des Boards zur Wahl; der Wert ist ihr Pfad. */
const suggestions = computed(() => {
  if (kind.value === 'ticket')
    return board.tickets.map((item) => ({ value: item.path, label: `${item.number} · ${item.title}` }))
  if (kind.value === 'feature') return board.features.map((item) => ({ value: item.path, label: item.title }))
  return []
})
/** Was eine Verknüpfung zeigt: Titel aus dem Board, sonst ihr Verweis. */
const labelOf = (link: LinkView): string => linkLabel(link, board)
const valid = computed(() => validRef(kind.value, ref_.value.trim()))

async function add(): Promise<void> {
  if (!valid.value) return
  busy.value = true
  try {
    if (await lifecycle.link(props.id, { kind: kind.value, ref: ref_.value.trim() })) ref_.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="links" :aria-label="words.title">
    <h2 class="caption">{{ words.title }}</h2>
    <p v-if="!links.length" class="empty">{{ words.none }}</p>
    <ul v-else class="items">
      <li v-for="link in links" :key="link.id" class="item">
        <span class="kind">{{ words.kinds[link.kind] }}</span>
        <span class="name">{{ labelOf(link) }}</span>
        <span class="status" :class="{ marked: emphasized(link) }">
          {{ words.statuses[link.status] }}<template v-if="!link.here"> · {{ words.elsewhere }}</template>
        </span>
        <button v-if="adoptable(link)" type="button" class="button small" @click="lifecycle.adopt(id, link.id)">
          {{ words.adopt }}
        </button>
        <button type="button" class="button small quiet" @click="lifecycle.unlink(id, link.id)">
          {{ words.remove(labelOf(link)) }}
        </button>
      </li>
    </ul>
    <form class="add" @submit.prevent="add">
      <select v-model="kind" :aria-label="words.kind">
        <option v-for="item in LINK_KINDS" :key="item" :value="item">{{ words.kinds[item] }}</option>
      </select>
      <input
        v-model="ref_"
        type="text"
        :aria-label="words.ref"
        :maxlength="LINK_LIMITS.ref"
        :list="suggestions.length ? listId : undefined"
      />
      <datalist :id="listId">
        <option v-for="item in suggestions" :key="item.value" :value="item.value">{{ item.label }}</option>
      </datalist>
      <button type="submit" class="button small" :disabled="!valid || busy">{{ words.add }}</button>
    </form>
  </section>
</template>

<style scoped>
.links {
  display: grid;
  gap: 6px;
}

.caption {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: normal;
}

.empty {
  margin: 0;
  font-size: var(--text-s);
}

.items {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  font-size: var(--text-s);
}

.kind,
.status {
  color: var(--muted);
}

.status.marked {
  color: var(--text);
  font-weight: 600;
}

.name {
  overflow-wrap: anywhere;
}

.add {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.add input {
  flex: 1 1 10rem;
  min-width: 0;
}
</style>
