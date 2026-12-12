<script setup lang="ts">
/**
 * „Abbrechen“ im Fuß eines Workflow-Dialogs, mit dem Tastenhinweis aus dem
 * Slot `actions` von `WorkflowDialog`. `disabled` und `click` fallen auf den Knopf durch.
 */
import { useMessages } from '../../composables/use-i18n'

defineProps<{ shortcut: string }>()

const t = useMessages()
</script>

<template>
  <button type="button" class="button quiet">{{ t.workflow.cancel }} <kbd>{{ shortcut }}</kbd></button>
</template>
