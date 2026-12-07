<script setup lang="ts">
/**
 * Oben in „Workflow konfigurieren“ (workflow-board/41): wo die Konfiguration
 * liegt, im Repository (`.scratch/workflow.json`) oder nur auf diesem Rechner.
 * Lokal bietet ein Knopf „Im Repository speichern“ an, mit dem Ergebnis in der
 * Zeile darunter. Taugt die Datei im Repository nicht, sagt ein roter Hinweis,
 * dass die lokale gilt. Änderte sich die Konfiguration, während der Entwurf
 * geändert ist, fragt ein Hinweis: neu laden (verwirft) oder weiter bearbeiten.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import { codeParts } from './config-form'

defineProps<{
  /** Der Entwurf ist geändert: „Im Repository speichern“ legt nur den gespeicherten Stand an. */
  dirty: boolean
  /** `save`: Speichern traf auf einen neuen Stand. `outside`: Er kam, während der Dialog offen war. */
  conflict: 'save' | 'outside' | undefined
  busy: boolean
}>()
const emit = defineEmits<{ reload: []; keep: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const repo = computed(() => workflow.configSource === 'repo')
const offerStore = computed(() => !repo.value && !workflow.configProblem)

const storing = ref(false)
const result = ref<{ ok: boolean; message: string }>()
async function store(): Promise<void> {
  if (storing.value) return
  storing.value = true
  result.value = undefined
  try {
    result.value = await workflow.storeConfigInRepo()
  } finally {
    storing.value = false
  }
}
</script>

<template>
  <section class="config-source" :aria-label="t.workflow.configSource.label">
    <div class="source-row">
      <AppIcon :name="repo ? 'branch' : 'app'" class="source-icon" />
      <div class="source-text">
        <p class="where">
          <template v-for="(part, index) in codeParts(repo ? t.workflow.configSource.repo : t.workflow.configSource.local)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
        </p>
        <p class="source-hint">{{ repo ? t.workflow.configSource.repoHint : t.workflow.configSource.localHint }}</p>
      </div>
      <button
        v-if="offerStore"
        type="button"
        class="button store"
        :disabled="storing || busy"
        :aria-describedby="dirty ? 'config-source-dirty' : undefined"
        @click="store"
      >
        {{ storing ? t.workflow.configSource.storing : t.workflow.configSource.storeInRepo }}
      </button>
    </div>
    <p v-if="result" class="source-result" :class="{ error: !result.ok }" :role="result.ok ? 'status' : 'alert'">
      <AppIcon v-if="result.ok" name="check" />
      <span><template v-for="(part, index) in codeParts(result.message)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template></span>
    </p>
    <p v-else-if="offerStore && dirty" id="config-source-dirty" class="source-result">{{ t.workflow.configSource.storeDirty }}</p>

    <!-- Die Datei taugt nicht: Es gilt die lokale. Rot, weil die Datei im Repository repariert werden muss. -->
    <!-- Ein `span` um den Satz: Sonst wäre jedes Stück ein eigenes Flex-Element, und der Dateiname stünde abgesetzt in eigener Zeile. -->
    <p v-if="workflow.configProblem" class="config-notice error" role="alert">
      <span><template v-for="(part, index) in codeParts(t.workflow.configSource.problem[workflow.configProblem])" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template></span>
    </p>

    <!-- Neuer Stand während des Bearbeitens: Die Änderungen im Entwurf bleiben, bis du wählst. -->
    <div v-if="conflict" class="config-notice" role="alert">
      <p>
        <strong><template v-for="(part, index) in codeParts(conflict === 'save' ? t.workflow.configSource.changed : t.workflow.configSource.changedWhileEditing)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template></strong>
        {{ t.workflow.configSource.changedChoice }}
      </p>
      <div class="notice-actions">
        <button type="button" class="button" :disabled="busy" @click="emit('reload')">{{ t.workflow.configSource.reload }}</button>
        <button type="button" class="button quiet" :disabled="busy" @click="emit('keep')">{{ t.workflow.configSource.keepEditing }}</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.config-source {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px 0;
}

.source-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 8px 8px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.source-icon {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--muted);
}

.source-text {
  display: flex;
  flex: 1 1 240px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.source-text p {
  margin: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.where {
  font-size: var(--text-m);
  font-weight: 600;
}

.source-hint {
  color: var(--muted);
  font-size: var(--text-s);
}

.store {
  flex: none;
  margin-left: auto;
}

code {
  font-family: var(--mono);
  font-size: var(--text-s);
  font-weight: 400;
  overflow-wrap: anywhere;
}

.source-result {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0 2px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.source-result .ui-icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--text);
}

.source-result.error {
  color: var(--red);
}

/* Hinweise wie in den Ticket-Details: neutral, rot nur für einen echten Fehler. Nie bernstein. */
.config-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin: 0;
  padding: 8px 12px;
  font-size: var(--text-m);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.config-notice.error {
  color: var(--red);
  background: var(--red-bg);
  border-color: var(--red-line);
}

.config-notice p {
  flex: 1 1 260px;
  min-width: 0;
  margin: 0;
}

.config-notice strong {
  font-weight: 600;
}

.notice-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.config-notice .button {
  min-height: 28px;
  padding: 4px 12px;
}
</style>
