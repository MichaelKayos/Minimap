<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useNativeHandoff, type HandoffProps } from '../../composables/use-native-handoff'
import NativeHandoffChosen from './NativeHandoffChosen.vue'
import NativeHandoffForm from './NativeHandoffForm.vue'
import NativeHandoffLinks from './NativeHandoffLinks.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import { scopeHeading, scopeSourceLine } from '../../sessions/native-handoff-scope'
const props = defineProps<HandoffProps>()
const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeHandoff)
const close = () => emit('close')
const form = useNativeHandoff(props, close)
const {
  info,
  preview,
  created,
  files,
  target,
  place,
  terminal,
  content,
  long,
  stale,
  ready,
  blocked,
  busy,
  failure,
  label,
  prepare,
  confirm,
  pinned,
  changed,
  words,
  context
} = form
const carried = computed(() => {
  const chosen = preview.value?.workContext
  const shown = context.shown.value
  return chosen && shown?.id === chosen.id ? { ...chosen, title: shown.title, text: shown.text } : undefined
})
const links = computed(() => (created.value ? [created.value] : (info.value?.links ?? [])))
const reviewing = computed(() => !!preview.value && !created.value)
const paused = computed(() => props.snapshot.phase === 'active')
const problem = computed(() => {
  if (stale.value) return t.value.changed
  if (changed.value) return t.value.scopeChanged
  return long.value ? t.value.tooLong : failure.value
})
const name = computed(() => target.value && label(target.value))
const description = computed(() => (terminal.value ? t.value.cli : t.value.mode))
const action = computed(() => (terminal.value ? t.value.send : t.value.confirm))
const chosen = computed(() =>
  pinned.value.map((item) => ({
    key: item.key,
    heading: scopeHeading(item, words.value),
    lines: item.sources.map((source) => ({ id: source.sourceId, text: scopeSourceLine(source, words.value) }))
  }))
)
const confirmBlocked = computed(() => busy.value || blocked.value)
</script>
<template>
  <ModalDialog
    class="modal-dialog native-dialog handoff"
    :aria-label="t.title"
    :busy="busy"
    return-focus
    @close="close"
  >
    <h2>{{ t.title }}</h2>
    <p v-if="created" role="status">{{ t.success }}</p>
    <template v-else-if="preview">
      <strong>{{ name }} · {{ t.ownAccount }}</strong>
      <code>{{ place?.path }}</code>
      <p>{{ description }}</p>
      <NativeHandoffChosen v-if="chosen.length" :items="chosen" :label="t.chosen" />
      <pre>{{ content }}</pre>
      <p v-if="!terminal">{{ files.join(' · ') }}</p>
      <details v-if="carried" class="carried">
        <summary>{{ t.contextVersion(carried.title, carried.revision) }} · {{ t.contextModes.attach }}</summary>
        <div class="context-text">{{ carried.text }}</div>
      </details>
      <p>{{ t.sensitive }}</p>
    </template>
    <NativeHandoffForm v-else :form="form" />
    <NativeHandoffLinks v-if="!reviewing" :links="links" :session-id="snapshot.sessionId" @close="close" />
    <p v-if="problem" role="alert">{{ problem }}</p>
    <p v-if="paused" role="status">{{ t.paused }}</p>
    <div class="buttons">
      <button class="button quiet" type="button" :disabled="busy" @click="close">{{ t.dismiss }}</button>
      <template v-if="reviewing">
        <button class="button" type="button" :disabled="busy" @click="preview = undefined">{{ t.back }}</button>
        <button class="button primary confirm" type="button" :disabled="confirmBlocked" @click="confirm">
          {{ action }}
        </button>
      </template>
      <button v-else-if="!created" class="button primary prepare" type="button" :disabled="!ready" @click="prepare">
        {{ t.prepare }}
      </button>
    </div>
  </ModalDialog>
</template>
<style scoped src="./native-dialog.css"></style>
<style scoped>
.handoff[open] {
  width: min(580px, 92vw);
}

pre,
.context-text {
  max-height: 22vh;
  overflow: auto;
  background: var(--inset);
  padding: 10px;
  border-radius: var(--radius-m);
  white-space: pre-wrap;
  user-select: text;
}
p {
  color: var(--muted);
  margin: 0;
  line-height: 1.55;
}
.buttons {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.buttons {
  justify-content: flex-end;
}
[role='alert'] {
  color: var(--red);
}
</style>
