<script setup lang="ts">
import { computed } from 'vue'
import type { useWorkflowEditor } from '../../composables/use-workflow-editor'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{ editor: ReturnType<typeof useWorkflowEditor> }>()
const { node, chosen, clipboard, append, connect, copy, paste, remove } = props.editor
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas)
</script>
<template>
  <div class="actions">
    <template v-if="node && node.kind !== 'end'">
      <button class="button" type="button" :aria-label="labels.append" @click="append(node.id)">
        <AppIcon name="plus" />
      </button>
      <button class="button" type="button" @click="connect">{{ labels.connect }}</button>
    </template>
    <button class="button quiet" type="button" :disabled="!chosen.length" @click="copy">{{ labels.copy }}</button>
    <button class="button quiet" type="button" :disabled="!clipboard" @click="paste">{{ labels.paste }}</button>
    <button class="button quiet" type="button" :disabled="!chosen.length" @click="remove">
      {{ labels.remove }}
    </button>
  </div>
</template>
<style scoped>
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
