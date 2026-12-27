<script setup lang="ts">
/**
 * Der Beleg eines gewählten Befunds (agent-driven-interactions/30): Zustand als Wort, Revision, Quelle mit Zeile,
 * Ausschnitt aus dem Bericht, Wirkung, Unsicherheit und nächster Schritt. „Stelle öffnen“ fragt den Hauptprozess
 * erneut, ob genau diese Datei in der Umgebung liegt, und öffnet sie dann wie die Dateisuche an der Zeile. Eine
 * gewählte Quelle ist keine Freigabe: Es entsteht keine Dateifreigabe für die Seite, gelesen wird nur diese Datei
 * in der eigenen Vorschau, und nur auf den Klick.
 */
import { computed, ref, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { openable, type FindingRow } from '../../interactions/report-view'

const props = defineProps<{ row: FindingRow }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const openFile = useOpenFile()
const view = useTemplateRef<HTMLElement>('view')
/** Warum die Stelle nicht aufging: Datei fehlt, oder der Abruf scheiterte (wie Review A17 bei den Datenknoten). */
const notOpened = ref<'notFound' | 'openFailed'>()
const finding = computed(() => props.row.finding)
const details = computed(() =>
  (['impact', 'uncertainty', 'next'] as const).flatMap((key) => {
    const text = finding.value[key]
    return text ? [{ key, label: t.value[key], text }] : []
  })
)

watch(
  () => props.row.finding.id,
  () => (notOpened.value = undefined)
)

async function open(): Promise<void> {
  const spot = props.row.spot
  if (!spot) return
  notOpened.value = undefined
  const found = await api.explorer.existingFiles([spot.path]).catch(() => undefined)
  const entry = found?.[0]
  if (!entry) {
    notOpened.value = found ? 'notFound' : 'openFailed'
    return
  }
  // Die Zeile gehört zur Revision des Belegs; ein veralteter öffnet den heutigen Stand ohne sie.
  await openFile(entry, props.row.state === 'stale' ? undefined : spot.target)
}

defineExpose({ focus: () => view.value?.focus() })
</script>

<template>
  <section ref="view" class="evidence" tabindex="-1" data-test="report-evidence" :aria-label="t.evidence">
    <strong dir="auto">{{ finding.text }}</strong>
    <p class="state" :class="{ open: row.state !== 'evidenced' }" data-test="evidence-state">
      {{ t.state[row.state] }}
    </p>
    <p class="meta">
      <span>{{ t.evidenceRevision(row.revision) }}</span>
      <span v-if="finding.source" dir="auto">{{
        row.spot ? t.location(row.spot.path, row.spot.target?.line) : finding.source
      }}</span>
    </p>
    <figure v-if="finding.excerpt" class="excerpt">
      <figcaption>{{ t.excerpt }}</figcaption>
      <pre>{{ finding.excerpt }}</pre>
    </figure>
    <dl v-if="details.length">
      <template v-for="detail in details" :key="detail.key">
        <dt>{{ detail.label }}</dt>
        <dd dir="auto">{{ detail.text }}</dd>
      </template>
    </dl>
    <div v-if="openable(row)" class="control-row">
      <button class="button quiet small" type="button" data-test="open-source" @click="open">
        {{ row.state === 'stale' ? t.openCurrent : t.openSource }}
      </button>
      <span v-if="notOpened" class="note" role="status">{{ t[notOpened] }}</span>
    </div>
  </section>
</template>

<style scoped>
.evidence {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  border-inline-start: 2px solid var(--line);
}
p,
dl,
dd,
figure {
  margin: 0;
}
.state.open {
  color: var(--amber);
}
.meta,
figcaption,
dt,
.note {
  color: var(--muted);
  font-size: var(--text-s);
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
}
pre {
  margin: 0;
  padding: 6px 8px;
  overflow-x: auto;
  border-radius: var(--radius-s);
  background: var(--inset);
  font-family: var(--mono);
  font-size: var(--text-s);
}
dl {
  display: grid;
  gap: 2px;
}
</style>
