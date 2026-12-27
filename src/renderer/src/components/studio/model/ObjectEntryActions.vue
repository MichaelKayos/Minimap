<script setup lang="ts">
import { computed, ref, nextTick, useTemplateRef } from 'vue'
import { incomingReferences, type ObjectModel, type ObjectEntry } from '../../../../../shared/studio/ecs-objects'
import { useObjectMessages } from '../../../composables/use-object-messages'
const props = defineProps<{ current: ObjectEntry; data: ObjectModel; readOnly: boolean }>()
const emit = defineEmits<{ edit: []; remove: [model: string] }>()
const t = useObjectMessages()
const before = ref('')
const basis = () => JSON.stringify(props.data)
const changed = computed(() => !!before.value && before.value !== basis())
const references = computed(() => (props.readOnly ? [] : incomingReferences(props.data, props.current)))
const blocked = computed(() => props.readOnly || changed.value || references.value.length > 0)
const start = useTemplateRef('start')
const cancel = useTemplateRef('cancel')
async function preview(show: boolean) {
  before.value = show ? basis() : ''
  await nextTick()
  const button = show ? cancel : start
  button.value?.focus()
}
function confirm() {
  if (!before.value || blocked.value) return
  const entries = props.data.entries.filter((row) => row.id !== props.current.id)
  emit('remove', JSON.stringify({ ...props.data, entries }))
}
</script>
<template>
  <p v-if="readOnly">{{ t.readOnly }}</p>
  <footer v-else-if="!before">
    <button type="button" @click="emit('edit')">{{ t.edit }}</button>
    <button type="button" ref="start" @click="preview(true)">{{ t.deleteEntry }}</button>
  </footer>
  <fieldset v-else @keydown.esc.stop="preview(false)">
    <legend>{{ t.deleteQuestion(current.title) }}</legend>
    <p v-if="changed" role="alert">{{ t.changed }}</p>
    <template v-else-if="references.length">
      <p>{{ t.linked }}</p>
      <ul>
        <li v-for="r in references" :key="r.entry + r.field">{{ r.title }} · {{ r.name }}</li>
      </ul>
    </template>
    <p v-else>{{ t.unlinked }}</p>
    <footer>
      <button type="button" ref="cancel" @click="preview(false)">{{ t.cancel }}</button>
      <button type="button" :disabled="blocked" @click="confirm">{{ t.deleteConfirm }}</button>
    </footer>
  </fieldset>
</template>
<style scoped>
fieldset {
  margin: 12px 0;
}
fieldset p,
fieldset ul {
  width: 100%;
  margin: 0;
}
</style>
