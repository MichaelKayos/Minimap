<script setup lang="ts">
/**
 * Auswahl und Anmerkung zum gezeigten Befund (agent-driven-interactions/31): wählen für den Folgeauftrag, eine
 * Anmerkung schreiben und sie ausdrücklich fürs Ticket freigeben. Alles bleibt lokal; ins Ticket kommt nur, was die
 * Vorschau zeigt und der Nutzer bestätigt.
 */
import { computed, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { FindingPick } from '../../interactions/report-picks'

const props = defineProps<{ id: string; pick: FindingPick }>()
const emit = defineEmits<{ change: [id: string, change: Partial<FindingPick>] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const noteId = useId()

const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked
</script>

<template>
  <section class="pick" data-test="report-pick" :aria-label="t.note">
    <label class="check">
      <input
        type="checkbox"
        :checked="pick.picked"
        data-test="pick-current"
        @change="emit('change', props.id, { picked: checked($event) })"
      />
      {{ t.pick }}
    </label>
    <label :for="noteId">{{ t.note }}</label>
    <textarea
      :id="noteId"
      rows="2"
      maxlength="1000"
      dir="auto"
      :value="pick.note"
      data-test="pick-note"
      @input="emit('change', props.id, { note: ($event.target as HTMLTextAreaElement).value })"
    />
    <label class="check">
      <input
        type="checkbox"
        :checked="pick.share"
        data-test="pick-share"
        @change="emit('change', props.id, { share: checked($event) })"
      />
      {{ t.shareNote }}
    </label>
  </section>
</template>

<style scoped>
.pick {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: var(--text-s);
}
.check {
  display: flex;
  align-items: center;
  gap: 6px;
}
textarea {
  width: 100%;
  min-width: 0;
  resize: vertical;
}
</style>
