<script setup lang="ts">
/**
 * Vorlage und Vorschau im Dialog „Neues Whiteboard“ (whiteboard-vorlagen/02, Clickdummy `create`):
 * „Leeres Whiteboard“ oder eine Vorlage des Bereichs. Die Vorschau zeigt die Kopie, wie sie
 * entstünde, mit den Bezügen am Ziel geprüft; neutrale Platzhalter stehen als leere Rechtecke da
 * und als Zahl darunter. Ohne Vorlagen bleibt nur die leere Canvas.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { BLANK, type WhiteboardCreateChoice } from '../../composables/use-whiteboard-create-choice'
import WhiteboardPreview from './WhiteboardPreview.vue'

const props = defineProps<{ choice: WhiteboardCreateChoice; disabled: boolean }>()

const t = useMessages()
const shown = computed(() => {
  const preview = props.choice.preview.value
  if (preview?.kind === 'ready') return preview.preview
  return preview?.kind === 'problem' ? preview : undefined
})
const problem = computed(() => {
  if (props.choice.problem.value === 'gone') return t.value.whiteboardTemplates.problem.gone
  return props.choice.problem.value === 'changed' ? t.value.whiteboardCreate.problem.changed : ''
})
const neutral = computed(() => {
  const preview = props.choice.preview.value
  return preview?.kind === 'ready' ? preview.neutral : 0
})
</script>

<template>
  <label class="field">
    <span class="caption">{{ t.whiteboardCreate.template }}</span>
    <select
      :value="choice.template.value"
      :disabled="disabled"
      @change="choice.choose(($event.target as HTMLSelectElement).value)"
    >
      <option :value="BLANK">{{ t.whiteboardCreate.blank }}</option>
      <option v-for="template in choice.templates.value" :key="template.id" :value="template.id">
        {{ template.name }}
      </option>
    </select>
  </label>
  <p v-if="problem" class="failure" role="alert">{{ problem }}</p>
  <div v-if="choice.preview.value" class="sample" :aria-busy="choice.preview.value.kind === 'loading' || undefined">
    <WhiteboardPreview :preview="shown" />
    <p v-if="neutral > 0" class="neutral">{{ t.whiteboardCreate.placeholders(neutral) }}</p>
  </div>
</template>

<style scoped>
select {
  width: 100%;
}

.sample {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

/* Die Vorschau zieht ihre untere Kante selbst; ohne Zeile darunter fällt sie in den Rahmen. */
.sample > :last-child:not(.neutral) {
  border-bottom: 0;
}

.neutral {
  margin: 0;
  padding: 6px 10px;
  color: var(--muted);
  font-size: var(--text-s);
}

.failure {
  margin: 0;
  color: var(--red);
}
</style>
