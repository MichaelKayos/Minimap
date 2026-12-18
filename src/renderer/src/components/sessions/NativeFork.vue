<script setup lang="ts">
import { computed, onMounted } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { forkSeed } from '../../sessions/native-fork'
import type { NativeRow } from '../../sessions/native-timeline'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useNativeFork } from '../../composables/use-native-fork'
import { useTerminalsStore } from '../../stores/terminals'
import { useNativeReviews } from '../../stores/native-reviews'
import ModalDialog from '../ui/ModalDialog.vue'
const props = defineProps<{
  commandId: string
  snapshot: NativeSnapshot
  rows: NativeRow[]
  texts: Map<string, string>
  title: string
}>()
const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeFork)
const terminals = useTerminalsStore()
const reviews = useNativeReviews()
const fork = useNativeFork(
  {
    commandId: props.commandId,
    snapshot: () => props.snapshot,
    title: () => props.title,
    text: forkSeed(props.rows, props.texts, props.commandId, t.value)
  },
  {
    changes: (query) => api.native.changes(query),
    folders: () => api.native.folders(),
    fork: (request) => reviews.fork(request),
    apply: (request) => reviews.apply(request),
    overview: () => api.native.overview(),
    openSession: (row) => terminals.openSession(row),
    close: () => emit('close')
  }
)
const { files, selected, restored, branch, loading, busy, created, failure, text, folders, choice } = fork
const { tooLong, disabled, action, open, apply } = fork
onMounted(() => void fork.load())
</script>
<template>
  <ModalDialog class="modal-dialog checkpoint" :busy="busy" return-focus :aria-label="t.title" @close="emit('close')">
    <h2>{{ t.title }}</h2>
    <fieldset :disabled="busy || !!created">
      <label><input type="checkbox" v-model="branch" />{{ t.branch }}</label>
      <template v-if="branch">
        <p>{{ t.detail }}</p>
        <label
          >{{ messages.nativeOptions.cwd }}
          <select v-model="choice" class="fork-folder">
            <option value="">{{ messages.nativeHandoff.sameFolder }}</option>
            <option v-for="item in folders" :key="item.key" :value="item.key">{{ item.path }}</option>
          </select>
        </label>
        <textarea v-model="text" rows="6" :aria-label="t.preview" />
        <p role="alert" v-if="tooLong">{{ t.long }}</p>
      </template>
      <h3>{{ t.files }}</h3>
      <p>{{ t.scope }}</p>
      <p>{{ t.limited }}</p>
      <p v-if="loading">{{ t.loading }}</p>
      <p v-else-if="!files.length">{{ t.empty }}</p>
      <label v-for="file in files" :key="file.version"
        ><input
          type="checkbox"
          v-model="selected"
          :value="file.version"
          :disabled="restored.includes(file.version)"
        />{{ file.entry }} <span v-if="restored.includes(file.version)">{{ t.done }}</span></label
      >
    </fieldset>
    <p v-if="failure" role="alert">{{ t[failure] }}</p>
    <div class="commands">
      <button class="button" type="button" :disabled="busy" @click="emit('close')">{{ t.cancel }}</button>
      <button v-if="created" class="button primary" type="button" @click="open">{{ t.open }}</button>
      <button v-else class="button primary" type="button" :disabled="disabled" @click="apply">{{ action }}</button>
    </div>
  </ModalDialog>
</template>
<style scoped>
select {
  min-width: 0;
  max-width: 100%;
}
.checkpoint {
  width: min(580px, 92vw);
  padding: 20px;
  max-height: 85vh;
  overflow: auto;
  overflow-wrap: anywhere;
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  font-size: var(--text-base);
}
h3 {
  margin-top: 8px;
  font-size: var(--text-m);
}
fieldset {
  display: grid;
  gap: 8px;
  min-width: 0;
  margin: 16px 0;
  padding: 0;
  border: none;
}
p {
  font-size: var(--text-m);
  color: var(--muted);
}
label,
.commands {
  display: flex;
  align-items: center;
  gap: 8px;
}
.commands {
  justify-content: flex-end;
  flex-wrap: wrap;
}
textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  resize: vertical;
  color: var(--text);
  background: var(--inset);
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
[role='alert'] {
  color: var(--red);
}
</style>
