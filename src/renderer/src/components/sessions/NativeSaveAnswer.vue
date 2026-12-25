<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { relativePath } from '../../../../shared/workflow/paths'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { useEnvironmentStore } from '../../stores/environment'
import { useNativeChatStore } from '../../stores/native-chat'
import { readableError } from '../../errors/readable-error'

const props = defineProps<{ text: string }>()
const emit = defineEmits<{ close: []; saved: [path: string] }>()
const chat = useNativeChatStore()
const environment = useEnvironmentStore()
const open = useOpenFile({ fromTerminal: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const name = ref(t.value.answerName)
const busy = ref(false)
const problem = ref('')
const input = useTemplateRef('input')
onMounted(() => {
  input.value?.focus()
  input.value?.setSelectionRange(0, name.value.length - 3)
})
function close() {
  if (!busy.value) emit('close')
}
function answerPath() {
  const file = name.value.trim()
  if (!file || /[\\/]/.test(file) || /^\.+(md)?$/i.test(file)) return
  return relativePath(/\.md$/i.test(file) ? file : file + '.md')
}
async function create() {
  if (busy.value) return
  const path = answerPath()
  if (!path) {
    problem.value = t.value.invalidName
    return
  }
  busy.value = true
  try {
    const result = await chat.saveAnswer(path, props.text)
    if (!result.ok) {
      problem.value = result.reason === 'changed' ? t.value.fileExists : result.message
      return
    }
  } catch (error) {
    problem.value = readableError(error).text
    return
  } finally {
    busy.value = false
  }
  emit('saved', path)
  await open(path)
}
</script>

<template>
  <form @submit.prevent="create" @keydown.esc.stop.prevent="close">
    <label>
      {{ t.saveName }}
      <span>{{ environment.environment?.path }}</span>
      <input ref="input" v-model="name" maxlength="200" :disabled="busy" @input="problem = ''" />
    </label>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <button class="button" type="submit" :disabled="busy">{{ t.saveFile }}</button>
    <button class="button quiet" type="button" :disabled="busy" @click="close">{{ t.cancel }}</button>
  </form>
</template>

<style scoped>
form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0;
  font-size: var(--text-m);
}
label {
  display: grid;
  gap: 4px;
  width: 100%;
}
input {
  min-width: 0;
}
span {
  color: var(--muted);
}
p {
  margin: 0;
  flex-basis: 100%;
  color: var(--red);
}
</style>
