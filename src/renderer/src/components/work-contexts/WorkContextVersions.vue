<script setup lang="ts">
/**
 * Die Versionen eines Arbeitsstands im Editor (M15, Ticket 56; Clickdummy 07): ein eigener Reiter,
 * neueste zuerst, je mit Meilenstein, Urheber und Zeitpunkt. Je Version: Meilenstein benennen,
 * mit der aktuellen vergleichen, wiederherstellen (öffnet den Vergleich beim Umfang). Der Fokus folgt
 * der Aktion und kehrt beim Abbrechen oder Schließen zur auslösenden Zeile zurück.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextVersionsStore } from '../../stores/work-context-versions'
import { comparePair, versionRows, type VersionRow } from '../../work-contexts/versions'
import { MILESTONE_LIMITS } from '../../../../shared/work-contexts/history'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import WorkContextCompare from './WorkContextCompare.vue'
import WorkContextVersionLabel from './WorkContextVersionLabel.vue'

const props = defineProps<{ context: WorkContext }>()

const t = useMessages()
const text = computed(() => t.value.workContextVersions)
const store = useWorkContextVersionsStore()
const root = useTemplateRef<HTMLElement>('root')

const naming = ref<number | null>(null)
const name = ref('')
/** Die Zeile, aus der der Vergleich geöffnet wurde; beim Schließen bekommt sie den Fokus zurück. */
const opener = ref<number | null>(null)

const loaded = computed(() => store.versions[props.context.id])
const rows = computed(() => versionRows(loaded.value?.history ?? [], loaded.value?.milestones ?? []))
const revisions = computed(() => rows.value.map(({ revision }) => revision))
const comparing = computed(() => store.compared?.id === props.context.id)
const status = computed(() => {
  const problem = store.problem && t.value.workContexts.problems[store.problem.reason]
  if (problem) return problem
  const restored = store.restored
  return restored?.id === props.context.id ? text.value.restored(text.value.version(restored.revision)) : ''
})

watch(
  () => props.context.id,
  (id, before) => {
    if (before !== undefined && id !== before) {
      naming.value = null
      store.close()
    }
    void store.load(id)
  },
  { immediate: true }
)

const focus = async (selector: string) => {
  await nextTick()
  root.value?.querySelector<HTMLElement>(selector)?.focus()
}

function startNaming(row: VersionRow): void {
  naming.value = row.revision
  name.value = row.milestone ?? ''
  void focus('.naming input')
}
function stopNaming(revision: number): void {
  naming.value = null
  void focus(`[data-revision="${revision}"] .mark`)
}
async function saveName(revision: number): Promise<void> {
  if (!name.value.trim()) return
  if (await store.mark(props.context.id, revision, name.value)) stopNaming(revision)
}

async function openCompare(row: VersionRow, restoring: boolean): Promise<void> {
  opener.value = row.revision
  const { from, to } = comparePair(row.revision, props.context.revision)
  if (await store.compare(props.context.id, from, to))
    await focus(restoring ? '.compare .scope select' : '#work-context-compare')
}
function closeCompare(): void {
  store.close()
  if (opener.value !== null) void focus(`[data-revision="${opener.value}"] .compare-open`)
}
</script>

<template>
  <section ref="root" class="versions" aria-labelledby="work-context-versions">
    <h2 id="work-context-versions" class="heading">{{ text.heading }}</h2>
    <p v-if="status" class="status" role="status">{{ status }}</p>
    <p v-if="!loaded" class="status">{{ text.loading }}</p>
    <ol class="rows">
      <li v-for="row in rows" :key="row.revision" class="row" :data-revision="row.revision">
        <WorkContextVersionLabel :row="row" />
        <form v-if="naming === row.revision" class="naming" @submit.prevent="saveName(row.revision)">
          <input
            v-model="name"
            type="text"
            :maxlength="MILESTONE_LIMITS.name"
            :aria-label="text.milestoneName"
            @keydown.esc.prevent="stopNaming(row.revision)"
          />
          <button type="submit" class="button small primary" :disabled="!name.trim()">
            {{ text.saveMilestone }}
          </button>
          <button type="button" class="button small" @click="stopNaming(row.revision)">{{ text.cancel }}</button>
        </form>
        <div v-else class="actions" role="group" :aria-label="text.rowActions(text.version(row.revision))">
          <button type="button" class="button small mark" @click="startNaming(row)">{{ text.nameMilestone }}</button>
          <button
            type="button"
            class="button small compare-open"
            :disabled="rows.length < 2"
            @click="openCompare(row, false)"
          >
            {{ text.compare }}
          </button>
          <button
            type="button"
            class="button small restore-open"
            :disabled="row.current"
            @click="openCompare(row, true)"
          >
            {{ text.restore }}
          </button>
        </div>
      </li>
    </ol>
    <WorkContextCompare v-if="comparing" :id="context.id" :revisions="revisions" @close="closeCompare" />
  </section>
</template>

<style scoped>
.versions {
  container-type: inline-size;
  display: grid;
  gap: 10px;
}

.heading {
  margin: 0;
  font-size: var(--text-l);
}

.status {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.rows {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
}

.actions,
.naming {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* Im schmalen Feld stehen Angaben und Aktionen untereinander. */
@container (max-width: 520px) {
  .row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
