<script setup lang="ts">
/**
 * Das Ergebnis eines Berichtsvergleichs (agent-driven-interactions/31), aus `ReportCompare` gelöst: die verglichenen
 * Stände, ein verschiedener Prüfumfang benannt, dann je Zustand die Befunde mit Wort statt nur Farbe.
 */
import { computed } from 'vue'
import { COMPARED_STATES, type ReportComparison } from '../../../../shared/interactions/report-compare'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ comparison: ReportComparison }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report.compare)

const groups = computed(() =>
  COMPARED_STATES.map((state) => ({
    state,
    items: props.comparison.findings.filter((each) => each.state === state)
  })).filter((group) => group.items.length > 0)
)
const scopes = computed(() => {
  const scope = props.comparison.scope
  return (['earlierOnly', 'laterOnly', 'ranEarlierOnly', 'ranLaterOnly'] as const).flatMap((key) =>
    scope[key].length ? [{ key, label: t.value.scope[key], checks: scope[key] }] : []
  )
})

/** Die Hinweise eines Befunds: überarbeitet, belegt durch eine Prüfung; nur die zutreffenden. */
function notesOf(entry: ReportComparison['findings'][number]): { key: string; text: string }[] {
  return [
    ...(entry.revised ? [{ key: 'revised', text: t.value.revised }] : []),
    ...(entry.check ? [{ key: 'check', text: t.value.provenBy(entry.check) }] : [])
  ]
}
</script>

<template>
  <p class="muted" data-test="compare-states">
    {{ t.states(comparison.earlier.revision, comparison.later.revision) }}
  </p>
  <p v-if="comparison.sameScope" class="muted" data-test="compare-scope">{{ t.sameScope }}</p>
  <dl v-else class="scope" data-test="compare-scope">
    <template v-for="scope in scopes" :key="scope.key">
      <dt>{{ scope.label }}</dt>
      <dd v-for="check in scope.checks" :key="check.id" dir="auto">{{ check.requirement }}</dd>
    </template>
  </dl>
  <div v-for="group in groups" :key="group.state" class="group" :data-test="`compare-${group.state}`">
    <h4>{{ t.state[group.state] }} · {{ group.items.length }}</h4>
    <ul>
      <li v-for="entry in group.items" :key="entry.id" :data-id="entry.id">
        <span dir="auto">{{ entry.finding.text }}</span>
        <span v-for="note in notesOf(entry)" :key="note.key" class="muted">{{ note.text }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.group {
  display: grid;
  gap: 4px;
  min-width: 0;
}
h4 {
  font-weight: 600;
}
h4,
ul,
dl,
dd {
  margin: 0;
}
h4 {
  font-size: var(--text-s);
}
ul {
  padding-inline-start: 16px;
}
li {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}
.muted,
dt {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
