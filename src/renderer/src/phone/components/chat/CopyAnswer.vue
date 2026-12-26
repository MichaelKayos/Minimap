<script setup lang="ts">
/** Kopiert eine fertige Antwort im Ganzen und sagt kurz, ob es gelang. */
import { onBeforeUnmount, ref } from 'vue'
import { Check, Copy } from '@lucide/vue'
import { useMessages } from '../../../composables/use-i18n'
import { copyText } from '../../clipboard'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{ text: string }>()
const t = useRemoteText()
const messages = useMessages()
const result = ref<'copied' | 'failed'>()
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))
async function copy(): Promise<void> {
  result.value = (await copyText(props.text)) ? 'copied' : 'failed'
  clearTimeout(timer)
  timer = setTimeout(() => (result.value = undefined), 2000)
}
</script>

<template>
  <button type="button" class="button quiet copy" @click="copy">
    <Check v-if="result === 'copied'" :size="16" aria-hidden="true" /><Copy v-else :size="16" aria-hidden="true" />
    {{ result ? messages.codeBlocks[result] : t.copyAnswer }}
  </button>
  <span class="visually-hidden" role="status">{{ result && messages.codeBlocks[result] }}</span>
</template>

<style scoped>
.copy {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  font-size: var(--text-s);
}
</style>
