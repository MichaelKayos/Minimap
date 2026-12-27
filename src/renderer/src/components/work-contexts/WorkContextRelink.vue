<script setup lang="ts">
/**
 * Manuelle Zuordnung des Ordners (M15, Ticket 57; offener Punkt aus 49, D31). Ist die Zuordnung
 * unklar, nennt der Bereich den Grund als Wort und bietet „Zuordnen“ an: der Nutzer wählt ein
 * bekanntes Projekt oder ein neues. Nichts geschieht automatisch; ein unlesbarer Git-Ordner lässt
 * sich nicht zuordnen.
 */
import { computed, ref, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { useWorkContextsStore } from '../../stores/work-contexts'
import type { ProjectChoice } from '../../../../shared/work-contexts/relink'

const t = useMessages()
const contexts = useWorkContextsStore()
const lifecycle = useWorkContextLifecycleStore()
const id = useId()
const words = computed(() => t.value.workContextLifecycle.relink)

/** Der Grund, solange der Ordner unklar ist; nach dem Laden der Wahl steht er dort. */
const cause = computed(() =>
  contexts.problem?.reason === 'relink' ? contexts.problem.cause : lifecycle.choices?.cause
)
/** Die gewählte Projekt-ID oder `new`. */
const chosen = ref<string>()
const busy = ref(false)
const labelOf = (item: ProjectChoice): string =>
  [words.value.project(item.path, item.contexts), ...(item.suggested ? [words.value.previous] : [])].join(' · ')

async function start(): Promise<void> {
  const choices = await lifecycle.loadChoices()
  chosen.value = choices?.projects[0]?.projectId ?? 'new'
}
function cancel(): void {
  lifecycle.choices = null
  void contexts.load()
}
async function confirm(): Promise<void> {
  const value = chosen.value
  if (!value) return
  busy.value = true
  try {
    await lifecycle.relink(value === 'new' ? { kind: 'new' } : { kind: 'project', projectId: value })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="cause" class="relink" role="group" :aria-labelledby="id">
    <p :id="id" class="status" role="status">
      <strong>{{ t.workContexts.problems.relink }}</strong> · {{ words.causes[cause] }}
    </p>
    <button v-if="!lifecycle.choices && cause !== 'unreadable'" type="button" class="button small" @click="start">
      {{ words.start }}
    </button>
    <fieldset v-if="lifecycle.choices" class="choices">
      <legend>{{ words.choices }}</legend>
      <label v-for="item in lifecycle.choices.projects" :key="item.projectId" class="choice">
        <input v-model="chosen" type="radio" :name="id" :value="item.projectId" />
        <span>{{ labelOf(item) }}</span>
      </label>
      <label class="choice">
        <input v-model="chosen" type="radio" :name="id" value="new" />
        <span>{{ words.newProject }}</span>
      </label>
      <div class="actions">
        <button type="button" class="button primary small" :disabled="!chosen || busy" @click="confirm">
          {{ words.confirm }}
        </button>
        <button type="button" class="button small" @click="cancel">{{ words.cancel }}</button>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.relink {
  display: grid;
  gap: 6px;
  padding: 0 16px 10px;
  font-size: var(--text-s);
}

.status {
  margin: 0;
  color: var(--muted);
}

.status strong {
  color: var(--text);
  font-weight: 600;
}

.choices {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  border: 0;
}

.choices legend {
  padding: 0 0 4px;
  color: var(--muted);
}

.choice {
  display: flex;
  gap: 6px;
  align-items: baseline;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  gap: 6px;
  padding-top: 4px;
}
</style>
