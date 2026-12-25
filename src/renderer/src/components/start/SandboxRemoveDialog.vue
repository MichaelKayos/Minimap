<script setup lang="ts">
import type { SandboxChangesReply } from '../../../../shared/sandbox/changes'
import type { SandboxWorkReply } from '../../../../shared/sandbox/removal'
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { lossTexts, workTexts } from '../../start/sandbox-texts'
import type { ConfirmQuestion } from '../../stores/dialogs'
import ConfirmDialog from '../dialogs/ConfirmDialog.vue'

/**
 * Die Rückfrage vor dem Löschen einer Sandbox (sandbox-projekt/06, 08): ihr Name, was mit ihr verloren geht und was
 * darin läuft. Was fehlt, sieht Minimap noch nach (sandbox-projekt/12): Bis alles da ist, geht nur „Abbrechen“.
 */
const props = defineProps<{
  name: string
  changes?: SandboxChangesReply | undefined
  work?: SandboxWorkReply | undefined
}>()
const emit = defineEmits<{ cancel: []; remove: [] }>()
const t = useMessages()
const running = computed(() => workTexts(t.value, props.work))
const pending = computed(() => !props.changes || !props.work)
const details = computed(() => [
  ...(props.changes ? lossTexts(t.value, props.changes) : []),
  ...running.value,
  ...(pending.value ? [t.value.sandbox.removal.checking] : [])
])
const question = computed((): ConfirmQuestion => ({
  name: 'sandbox-remove',
  title: t.value.sandbox.orphan.removeTitle(props.name),
  body: details.value.join(' · '),
  action: running.value.length ? t.value.sandbox.quit.stopAndRemove : t.value.sandbox.orphan.remove,
  actionRoom: t.value.sandbox.quit.stopAndRemove,
  pending: pending.value,
  cancel: t.value.sandbox.orphan.cancel,
  destructive: true
}))
</script>

<template>
  <ConfirmDialog
    :question="question"
    return-focus
    @answer="(confirmed) => (confirmed ? emit('remove') : emit('cancel'))"
  />
</template>
