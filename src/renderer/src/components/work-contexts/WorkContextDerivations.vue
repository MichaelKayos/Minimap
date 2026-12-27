<script setup lang="ts">
/**
 * Der Reiter „Ableitungen“ eines Arbeitsstands (M15, Ticket 64; D36, D37): lokale Überblicke,
 * Zusammenfassungen und redigierte Texte mit Zustand als Wort und Herkunft je Dokument. Ein Überblick
 * entsteht ohne Anbieter; „Neu erstellen“ ersetzt eine Ableitung aus heute zulässigen Quellen. Ein
 * redigierter Text gilt erst nach „Freigeben“ eigenständig, und nur in genau dieser Fassung.
 */
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextDerivationsStore } from '../../stores/work-context-derivations'
import { formatWhen } from '../../util/format'
import { derivationOrigin, derivationState } from '../../work-contexts/derivations'
import { DERIVATION_LIMITS } from '../../../../shared/work-contexts/derivations'
import WorkContextDerivationTools from './WorkContextDerivationTools.vue'

const props = defineProps<{ id: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextDerivations)
const store = useWorkContextDerivationsStore()
const problem = computed(() => store.problem && t.value.workContexts.problems[store.problem.reason])
/** Die Ableitung, die gerade redigiert wird, und ihr Text. */
const editing = ref<string>()
const text = ref('')

watch(
  () => props.id,
  (id) => void store.load(id),
  { immediate: true }
)

function startRedact(itemId: string, value: string): void {
  editing.value = itemId
  text.value = value
}
async function saveRedacted(): Promise<void> {
  const from = editing.value
  if (!from || !text.value.trim()) return
  if (await store.redact(props.id, from, text.value)) editing.value = undefined
}
</script>

<template>
  <section class="work-context-derivations" :aria-label="words.tab">
    <header>
      <h3>{{ words.heading }} <span class="count">{{ store.items.length }}</span></h3>
      <button type="button" class="button small" :disabled="store.busy" @click="store.overview(id)">
        {{ words.create }}
      </button>
    </header>
    <p v-if="!store.items.length" class="none" role="status">{{ words.nothing }}</p>
    <ul v-else>
      <li v-for="item in store.items" :key="item.id" :data-derivation="item.id">
        <div class="head">
          <b>{{ words.kinds[item.kind] }}</b>
          <span class="state" :data-state="item.status.state">{{ derivationState(item, words) }}</span>
        </div>
        <small>{{ [derivationOrigin(item, words), formatWhen(item.created)].filter(Boolean).join(' · ') }}</small>
        <textarea
          v-if="editing === item.id"
          v-model="text"
          rows="8"
          :maxlength="DERIVATION_LIMITS.text"
          :aria-label="words.text"
        />
        <pre v-else class="text">{{ item.text }}</pre>
        <div class="actions">
          <template v-if="editing === item.id">
            <button type="button" class="button small primary" :disabled="store.busy" @click="saveRedacted">
              {{ words.saveRedacted }}
            </button>
            <button type="button" class="button small" @click="editing = undefined">{{ words.cancel }}</button>
          </template>
          <WorkContextDerivationTools v-else :id="id" :item="item" @redact="startRedact(item.id, item.text)" />
        </div>
      </li>
    </ul>
    <p v-if="problem" class="notice" role="status">{{ problem }}</p>
  </section>
</template>

<style scoped>
.work-context-derivations {
  display: grid;
  gap: 8px;
}

header,
.head,
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

header {
  justify-content: space-between;
}

h3 {
  margin: 0;
  font-size: var(--text-base);
}

.count,
small,
.none,
.state {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.state[data-state='locked'],
.state[data-state='unclear'] {
  color: var(--text);
}

.none {
  margin: 0;
}

ul {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.text {
  margin: 0;
  max-height: 16em;
  overflow: auto;
  white-space: pre-wrap;
  font: inherit;
  font-size: var(--text-s);
}

textarea {
  width: 100%;
  font: inherit;
}
</style>
