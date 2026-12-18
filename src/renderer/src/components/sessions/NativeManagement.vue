<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useSessionsStore } from '../../stores/sessions'
import { useNoticesStore, NOTICE_TTL } from '../../stores/notices'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ session: Session }>()
const sessions = useSessionsStore()
const dialogs = useDialogsStore()
const notices = useNoticesStore()
const t = useMessages()
const words = computed(() => t.value.nativeChat.nativeManagement)
const ended = computed(() => props.session.status === 'ended')
const blocked = computed(() => !ended.value && props.session.status !== 'free')
const label = computed(() => (blocked.value ? words.value.interruptFirst : words.value.close))
const pending = ref(false)
function report(text: string) {
  notices.show({ kind: 'window', tone: 'error', text, ttl: NOTICE_TTL.window })
}
async function submit() {
  if (pending.value || blocked.value) return
  const { id, title } = props.session
  const action = ended.value ? 'deleteHistory' : 'close'
  const text = words.value[action]
  pending.value = true
  try {
    const hint = action === 'close' ? words.value.closeHint : words.value.deleteHistoryHint
    const body = [title, hint].filter(Boolean).join('\n')
    if (!(await dialogs.confirm({ title: text, body, action: text, destructive: true }))) return
    const result = await sessions.manageNative(id, action)
    if ('reason' in result) report(result.reason === 'busy' ? words.value.busy : words.value.failed)
  } catch {
    report(words.value.failed)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <button v-if="ended" type="button" class="button quiet" :disabled="pending" @click.stop="submit">
    {{ words.deleteHistory }}
  </button>
  <button
    v-else
    type="button"
    class="button quiet square"
    :aria-disabled="blocked || pending"
    :aria-label="label"
    :title="label"
    @click.stop="submit"
    @keydown.enter.stop
    @keydown.space.stop
  >
    <AppIcon name="stop" />
  </button>
</template>
