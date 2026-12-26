<script setup lang="ts">
/** Der Verlauf mit den echten Nachrichten der Handyseite; in Variante B steht jede Abzweigung dort, wo sie entstand. */
import ChatMessage from '@src/renderer/src/phone/components/chat/ChatMessage.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import type { Branched } from './daten'

const props = defineProps<{ messages: readonly { own?: true; text: string }[]; inline: readonly Branched[] }>()
defineEmits<{ open: [id: string] }>()
const after = (at: number) => props.inline.filter((item) => item.after === at)
</script>

<template>
  <template v-for="(message, at) in messages" :key="at">
    <ChatMessage :text="message.text" :author="message.own ? undefined : 'Claude'" />
    <button v-for="item in after(at)" :key="item.id" type="button" class="born" @click="$emit('open', item.id)">
      <AppIcon name="branch" />
      <span class="title">{{ item.title }}</span>
      <span class="status-label" :class="statusClass(item.status)"
        ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(item.status) }}</span></span
      >
    </button>
  </template>
</template>

<style scoped>
.born {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-height: 44px;
  margin-top: 8px;
  padding: 0 10px;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.born:hover {
  background: var(--hover);
}

.title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
