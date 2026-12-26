<script setup lang="ts">
/** Das Handy: der Kopf des Hauptchats nennt die Abzweigungen, der einer abgezweigten Session führt zurück. */
import { ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ComposeDock from '@src/renderer/src/phone/components/sessions/ComposeDock.vue'
import TabBar from '@src/renderer/src/phone/components/navigation/TabBar.vue'
import ViewHeader from '@src/renderer/src/phone/components/frame/ScreenHeader.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import Abzweigungen from './Abzweigungen.vue'
import type { Branched } from './daten'
import Verlauf from './Verlauf.vue'

defineProps<{
  items: readonly Branched[]
  inline: boolean
  part: string | undefined
  messages: readonly { own?: true; text: string }[]
  current: Branched
}>()
defineEmits<{ show: [part: string]; open: [id: string] }>()
const text = ref('')
</script>

<template>
  <div class="stage">
    <div class="remote phone">
      <TabBar
        tab="chats"
        :waiting="{ chats: 1, inbox: 0, pulls: 0 }"
        :offered="{ inbox: false, pulls: true }"
        @select="$emit('show', '')"
      />
      <ViewHeader v-if="part === 'session'" :key="current.id" :title="current.title" @back="$emit('show', '')">
        <span class="status-label" :class="statusClass(current.status)"
          ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(current.status) }}</span></span
        >
        <button type="button" class="from" @click="$emit('show', '')"><AppIcon name="chat" />aus Chat</button>
      </ViewHeader>
      <ViewHeader v-else title="minimap" root>
        <span class="status-label status-free"
          ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord('free') }}</span></span
        >
        <template #end>
          <button
            v-if="!inline && items.length"
            type="button"
            class="button quiet count"
            :aria-expanded="part === 'liste'"
            :aria-label="`${items.length} Abzweigungen`"
            @click="$emit('show', part === 'liste' ? '' : 'liste')"
          >
            <AppIcon name="branch" />{{ items.length }}
          </button>
        </template>
      </ViewHeader>
      <Abzweigungen v-if="part === 'liste'" class="list" :items="items" @open="$emit('open', $event)" />
      <div v-else class="scroll chat">
        <Verlauf :messages="messages" :inline="inline && part !== 'session' ? items : []" @open="$emit('open', $event)" />
      </div>
      <ComposeDock
        v-model="text"
        writable
        :running="false"
        :interruptible="false"
        :locked="false"
        :allows-all="false"
        @send="text = ''"
      />
    </div>
  </div>
</template>

<style scoped>
/* Der Handyrahmen gehört zum Clickdummy, nicht zur App; auf einem echten Handy fällt er weg. */
.stage {
  display: grid;
  place-items: center;
  height: 100dvh;
  background: var(--sidebar);
}

.phone {
  width: 390px;
  height: min(844px, calc(100dvh - 32px));
  border: 1px solid var(--line-strong);
  border-radius: 28px;
}

@media (max-width: 500px) {
  .phone {
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
  }
}

.list {
  flex: 1;
}

.count,
.from {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.from {
  padding: 0;
  color: var(--muted);
  font-size: var(--text-m);
  background: transparent;
  border: 0;
  cursor: pointer;
}

.from :deep(.ui-icon) {
  width: 15px;
  height: 15px;
}
</style>
