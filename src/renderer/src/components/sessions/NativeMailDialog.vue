<script setup lang="ts">
import { computed, ref } from 'vue'
import { X, AtSign, GitBranch, Users } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeMail } from '../../composables/use-native-mail'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import ModalDialog from '../ui/ModalDialog.vue'
import NativeMailNew from './NativeMailNew.vue'
import NativeMailTargets from './NativeMailTargets.vue'
import NativeMailGrant from './NativeMailGrant.vue'
import NativeMailPreview from './NativeMailPreview.vue'
const props = defineProps<{ mail: NativeMail; snapshot: NativeSnapshot; cwd: string | undefined }>()
const {
  sessionId,
  mode,
  replyTo,
  error,
  busy,
  loading,
  chosen,
  council,
  name,
  row,
  unavailable,
  open,
  close,
  setTargets,
  act
} = props.mail
const messages = useMessages()
const t = computed(() => messages.value.nativeMail)
const reply = ref('')
const replyId = crypto.randomUUID()
const action = computed(() =>
  council.value ? t.value.council : chosen.value[0]?.kind === 'new' ? t.value.start : t.value.send
)
const title = computed(
  () =>
    ({
      actions: t.value.sessions,
      targets: council.value ? t.value.council : t.value.direct,
      new: t.value.new,
      review: action.value,
      grant: t.value.grant,
      reply: t.value.reply
    })[mode.value ?? 'actions']
)
async function respond() {
  if (!replyTo.value || !reply.value.trim()) return
  if (
    await act({
      kind: 'send',
      sessionId,
      id: replyId,
      text: reply.value.trim(),
      targets: [{ kind: 'session', sessionId: replyTo.value }]
    })
  )
    close()
}
</script>
<template>
  <ModalDialog class="modal-dialog mail-dialog" :aria-label="title" :busy="busy" @close="close">
    <div class="dialog-heading">
      <h1>{{ title }}</h1>
      <button class="icon-button close" :aria-label="t.close" :disabled="busy" @click="close"><X :size="16" /></button>
    </div>
    <div class="mail-body">
      <template v-if="mode === 'actions'">
        <button class="button quiet" @click="open('targets')"><AtSign />{{ t.direct }}</button>
        <button class="button quiet" @click="open('new')"><GitBranch />{{ t.new }}</button>
        <button
          class="button quiet"
          @click="
            setTargets(chosen, true);
            open('targets')
          "
        >
          <Users />{{ t.council }}
        </button>
      </template>
      <NativeMailTargets v-else-if="mode === 'targets'" :mail="mail" />
      <NativeMailNew
        v-else-if="mode === 'new'"
        :snapshot="snapshot"
        :cwd="cwd"
        :mail="mail"
        :disabled="busy || loading || chosen.length >= 10"
      />
      <NativeMailGrant v-else-if="mode === 'grant'" :mail="mail" :snapshot="snapshot" :cwd="cwd" />
      <template v-else-if="mode === 'reply' && replyTo">
        <strong>{{ t.to }} {{ name({ kind: 'session', sessionId: replyTo }) }}</strong>
        <small>{{ t.keep }} {{ t.private }}</small>
        <textarea v-model="reply" :aria-label="t.reply" maxlength="4096" rows="4" />
        <button class="button primary" :disabled="busy || !reply.trim() || unavailable(row(replyTo))" @click="respond">
          {{ t.send }}
        </button>
      </template>
      <NativeMailPreview v-else-if="mode === 'review'" :mail="mail" :action="action" />
      <p role="alert" v-if="error">{{ error }}</p>
    </div>
  </ModalDialog>
</template>
<style scoped>
.mail-dialog {
  width: min(480px, 95vw);
  max-height: 90dvh;
  overflow: auto;
}
.mail-body,
.mail-body :deep(.targets) {
  display: grid;
  gap: 10px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.mail-body {
  padding: 16px;
}
.mail-body :deep(.targets) {
  overflow: auto;
  max-height: 32dvh;
  gap: 4px;
}
.mail-body :deep(svg) {
  height: 16px;
  width: 16px;
  flex: none;
}
.mail-body :deep(select),
.mail-body :deep(input:not([type='checkbox'])),
textarea {
  width: 100%;
  min-width: 0;
  padding: 8px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
.mail-body :deep(.field) {
  display: grid;
  gap: 4px;
}
.mail-body :deep(small) {
  display: block;
  font-size: var(--text-s);
  color: var(--muted);
}
.mail-body :deep([role='alert']) {
  color: var(--amber);
}
.mail-body :deep(.buttons),
.mail-body :deep(.mail-target) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px 10px;
  flex-wrap: wrap;
}
.mail-body .button.quiet {
  justify-content: flex-start;
}
</style>
