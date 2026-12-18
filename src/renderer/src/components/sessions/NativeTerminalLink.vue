<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { Destination } from '../../../../shared/sessions/native-handoff'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useNativeHandoffStore } from '../../stores/native-handoff'
import ModalDialog from '../ui/ModalDialog.vue'
const props = defineProps<{ id?: string | undefined }>()
const store = useNativeHandoffStore()
const source = shallowRef<Destination>()
const messages = useMessages()
const t = computed(() => messages.value.nativeHandoff)
const open = ref(false)
const busy = ref(false)
const failed = ref(false)
const text = ref('')
watch(
  () => props.id,
  async (id) => {
    source.value = undefined
    open.value = false
    text.value = ''
    if (!id) return
    const result = await api.native.terminalSource(id).catch(() => undefined)
    if (id === props.id && result && 'value' in result) source.value = result.value
  },
  { immediate: true }
)
async function accept() {
  if (busy.value || !source.value) return
  busy.value = true
  try {
    failed.value = !(await store.back(source.value, text.value))
    if (!failed.value) {
      open.value = false
      text.value = ''
    }
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <button v-if="source" type="button" class="button quiet return-chat small" :title="source.name" @click="open = true">
    {{ t.origin }}
  </button>
  <ModalDialog
    v-if="open && source"
    class="modal-dialog return-dialog"
    :busy="busy"
    return-focus
    :aria-label="t.terminalReply"
    @close="open = false"
  >
    <strong>{{ source.name }}</strong>
    <p>{{ source.cwd }}</p>
    <label>{{ t.reply }}<textarea v-model="text" rows="5" maxlength="100000" :disabled="busy" /></label>
    <p v-if="failed" role="alert">{{ t.replyFailed }}</p>
    <div>
      <button class="button quiet" type="button" :disabled="busy" @click="open = false">{{ t.dismiss }}</button>
      <button class="button primary" type="button" :disabled="busy" @click="accept">{{ t.replyButton }}</button>
    </div>
  </ModalDialog>
</template>
<style scoped>
.return-dialog {
  width: min(440px, 90vw);
  padding: 16px;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
textarea {
  display: block;
  width: 100%;
  margin: 8px 0;
  box-sizing: border-box;
}
.return-dialog div {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
