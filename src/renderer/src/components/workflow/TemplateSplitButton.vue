<script setup lang="ts">
/**
 * Der Split-Button eines Einstiegs (session-templates/05): Den Hauptknopf
 * gibt der Aufrufer in den Slot, mit Klasse `main` und dem Namen der
 * Standard-Vorlage (`workflow.defaultTemplate`); ein Klick darauf startet sie.
 * Der Pfeil daneben öffnet die Auswahl (`TemplatePicker`) über allem, auch
 * über einem offenen Dialog; Abbrechen und Esc geben den Fokus an den Pfeil
 * zurück. Die Wahl kommt als `start`.
 *
 * Im Auswahldialog steht neben dem Start „Mit Optionen…“ (session-templates/11),
 * außer am Einstieg `session`: Dort führt die Auswahl ohnehin in den Dialog
 * „Neue Session“. Gewählt kommt die Wahl mit `withOptions`.
 */
import { nextTick, ref, useTemplateRef } from 'vue'
import type { PromptSubject } from '../../../../shared/workflow/prompt'
import type { TemplateEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import type { TemplateChoice } from '../../workflow/template-picker'
import AppIcon from '../ui/AppIcon.vue'
import TemplatePicker from './TemplatePicker.vue'

const props = defineProps<{
  entry: TemplateEntry
  /** Wofür der Prompt gefüllt wird; erst beim Öffnen gefragt, weil es sich in Dialogen mit der Eingabe ändert. */
  subject: () => PromptSubject | undefined
  /** Klassen des Pfeils, passend zum Hauptknopf („button primary“, „state-button“ …). */
  arrowClass?: string | undefined
  disabled?: boolean | undefined
  context?: string | undefined
  startLabel?: string | undefined
  /** Titel der Auswahl, wenn er vom üblichen abweicht. */
  pickerTitle?: string | undefined
  /** Beschriftung von „Mit Optionen…“, wenn sie abweicht (in den Anlegen-Dialogen). */
  optionsLabel?: string | undefined
  /** Statt des Pfeils ein Knopf mit diesem Text, für sich allein; der Slot entfällt. */
  label?: string | undefined
}>()
const emit = defineEmits<{ start: [choice: TemplateChoice] }>()
defineSlots<{ default(): unknown }>()

const t = useMessages()
const arrow = useTemplateRef('arrow')
/** Der Gegenstand beim Öffnen; solange er steht, ist die Auswahl offen. */
const open = ref<PromptSubject>()

function show(): void {
  if (props.disabled) return
  open.value = props.subject()
}

async function close(): Promise<void> {
  open.value = undefined
  await nextTick()
  arrow.value?.focus()
}

function start(choice: TemplateChoice): void {
  open.value = undefined
  emit('start', choice)
}
</script>

<template>
  <span class="template-split split-button">
    <slot />
    <button
      ref="arrow"
      type="button"
      class="arrow split-arrow"
      :class="[arrowClass ?? 'button', { labeled: !!label }]"
      :disabled="disabled"
      :aria-label="label ? undefined : t.workflow.templates.picker.choose"
      :title="label ? undefined : t.workflow.templates.picker.choose"
      aria-haspopup="dialog"
      :aria-expanded="!!open"
      @click.stop="show"
    >
      <template v-if="label">{{ label }}</template>
      <AppIcon v-else name="right" class="small chevron" />
    </button>
    <Teleport v-if="open" to="body">
      <TemplatePicker
        :entry="entry"
        :subject="open"
        :context="context"
        :start-label="startLabel"
        :title="pickerTitle"
        :options-label="entry === 'session' ? undefined : (optionsLabel ?? t.workflow.templates.picker.withOptions)"
        @close="close"
        @start="start"
      />
    </Teleport>
  </span>
</template>

<style scoped>
/* Teilung und Ecken: `.split-button` in styles/buttons.css. Mit Wort (`label`) steht der Pfeil für sich. */
.template-split {
  flex-shrink: 0;
  min-width: 0;
}

.template-split > .arrow.labeled {
  width: auto;
  min-width: auto;
  padding: 3px 8px;
  margin-left: 0;
  border-radius: var(--radius-m);
}

.chevron {
  transform: rotate(90deg);
}
</style>
