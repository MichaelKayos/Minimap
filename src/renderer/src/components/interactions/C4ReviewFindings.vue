<script setup lang="ts">
/**
 * Belege nach Zustand und Hinweise mit Auswahl und Anmerkung (agent-driven-interactions/52). Alles bleibt lokal, bis
 * der Nutzer den Auftrag prüft (`C4Review`).
 */
import { computed } from 'vue'
import { EVIDENCE_STATES, type C4Evidence } from '../../../../shared/interactions/c4/evidence'
import type { C4Finding } from '../../../../shared/interactions/c4/findings'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  evidence: C4Evidence
  findings: C4Finding[]
  picks: Readonly<Record<string, { picked: boolean; note: string }>>
  names: ReadonlyMap<string, string>
  disabled: boolean
}>()
const emit = defineEmits<{ change: [id: string, change: { picked?: boolean; note?: string }] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architectureReview)
const nameOf = (id: string) => props.names.get(id) ?? id
const groups = computed(() =>
  EVIDENCE_STATES.flatMap((state) => {
    const ids = props.evidence.elements.filter((element) => element.state === state).map((one) => nameOf(one.id))
    return ids.length ? [{ state, ids }] : []
  })
)
const picked = (id: string) => props.picks[id]?.picked ?? false
const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked
const typed = (event: Event): string => (event.target as HTMLTextAreaElement).value
</script>

<template>
  <h4>{{ t.evidenceHeading }}</h4>
  <ul class="compact-list" data-test="c4-evidence">
    <li v-for="group in groups" :key="group.state" :data-state="group.state">
      <strong>{{ t.evidence[group.state] }}</strong> · {{ group.ids.join(', ') }}
    </li>
  </ul>
  <h4>{{ t.findingsHeading }} · {{ t.count(findings.length) }}</h4>
  <ul class="compact-list">
    <li v-for="finding in findings" :key="finding.id" data-test="c4-finding" :data-id="finding.id">
      <label class="check">
        <input
          type="checkbox"
          :checked="picked(finding.id)"
          :disabled="disabled"
          data-test="c4-finding-pick"
          @change="emit('change', finding.id, { picked: checked($event) })"
        />
        <span>{{ t.kinds[finding.kind] }} · {{ nameOf(finding.target) }}</span>
        <code class="muted">{{ finding.id }}</code>
      </label>
      <textarea
        v-if="picked(finding.id)"
        rows="2"
        maxlength="1000"
        dir="auto"
        :aria-label="t.note"
        :value="picks[finding.id]?.note ?? ''"
        data-test="c4-finding-note"
        @input="emit('change', finding.id, { note: typed($event) })"
      />
    </li>
  </ul>
</template>

<style scoped>
h4 {
  margin: 4px 0 0;
  font-size: var(--text-s);
}
.check {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
