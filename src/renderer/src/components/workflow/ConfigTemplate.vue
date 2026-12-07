<script setup lang="ts">
/**
 * Eine Vorlage für die erste Nachricht einer Session, eingeklappt: Die Zeile
 * zeigt Name und erste Zeile, aufgeklappt das Feld, die Platzhalter und
 * „Vorgabe wiederherstellen“. Fehlt ein Platzhalter, den die Vorlage braucht
 * (`{{auftrag}}`, `{{datei}}`, `{{ordner}}`), steht die Warnung auch eingeklappt da.
 */
import { computed, ref } from 'vue'
import { defaultTemplates, missingPlaceholders, type TemplateKey } from '../../../../shared/workflow/config'
import { currentLanguage, useMessages } from '../../i18n'
import { codeParts, firstLine } from './config-form'

const props = defineProps<{ id: string; label: string; placeholders: string; templateKey: TemplateKey; value: string; rows: number }>()
const emit = defineEmits<{ change: [value: string] }>()

const t = useMessages()
/* Leer oder mit fehlendem Platzhalter: gleich offen, damit man sieht, was fehlt. */
const open = ref(!props.value.trim() || missingPlaceholders(props.templateKey, props.value, currentLanguage()).length > 0)

const fallback = computed(() => defaultTemplates(currentLanguage())[props.templateKey])
const missing = computed(() => missingPlaceholders(props.templateKey, props.value, currentLanguage()))
const empty = computed(() => !props.value.trim())
const preview = computed(() => firstLine(props.value))

function restore(): void {
  emit('change', fallback.value)
}
</script>

<template>
  <details class="config-template" :open="open" @toggle="open = ($event.target as HTMLDetailsElement).open">
    <summary>
      <span class="summary-text">
        <span class="summary-label">{{ label }}</span>
        <span class="summary-preview" :class="{ empty }">{{ empty ? t.workflow.config.templateEmpty : preview }}</span>
      </span>
    </summary>
    <div class="template-body">
      <label class="visually-hidden" :for="id">{{ label }}</label>
      <textarea
        :id="id"
        class="template"
        :value="value"
        :rows="rows"
        maxlength="10000"
        required
        spellcheck="false"
        :aria-invalid="empty"
        :aria-describedby="`${id}-placeholders${missing.length ? ` ${id}-missing` : ''}`"
        @input="emit('change', ($event.target as HTMLTextAreaElement).value)"
      ></textarea>
      <div class="template-footer">
        <small :id="`${id}-placeholders`" class="placeholders">
          <template v-for="(part, index) in codeParts(placeholders)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
        </small>
        <button type="button" class="button quiet restore" :disabled="value === fallback" @click="restore">
          {{ t.workflow.templates.restoreDefault }}
        </button>
      </div>
    </div>
  </details>
  <!-- Außerhalb von details: auch eingeklappt sichtbar. -->
  <p v-if="missing.length && !empty" :id="`${id}-missing`" class="template-missing" role="status">
    {{ t.workflow.templates.missing(missing) }}
  </p>
</template>

<style scoped>
.config-template {
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.config-template[open] {
  border-color: var(--line-strong);
}

summary {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 8px 12px;
  border-radius: var(--radius-m);
  cursor: pointer;
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}

/* Ein Winkel statt des Dreiecks des Browsers; zeigt nach unten, wenn offen. */
summary::before {
  content: '';
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  margin: 0 4px 0 2px;
  border-right: 1.5px solid var(--muted);
  border-bottom: 1.5px solid var(--muted);
  transform: rotate(-45deg);
  transition: transform 120ms ease;
}

.config-template[open] > summary::before {
  transform: rotate(45deg);
}

summary:hover {
  background: var(--hover);
}

.summary-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.summary-label {
  font-size: var(--text-m);
  font-weight: 600;
}

.summary-preview {
  overflow: hidden;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.config-template[open] .summary-preview {
  display: none;
}

.summary-preview.empty {
  color: var(--red);
  font-family: inherit;
}

.template-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 12px 12px;
}

textarea.template {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: 1.5;
}

.template-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 12px;
}

small.placeholders {
  flex: 1 1 240px;
  line-height: 1.8;
}

.placeholders code {
  padding: 0 4px;
  color: var(--text);
  font-size: var(--text-s);
  white-space: nowrap;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.restore {
  flex-shrink: 0;
}

.template-missing {
  margin: 0;
  padding: 8px 12px;
  color: var(--text);
  font-size: var(--text-s);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

@media (prefers-reduced-motion: reduce) {
  summary::before {
    transition: none;
  }
}
</style>
