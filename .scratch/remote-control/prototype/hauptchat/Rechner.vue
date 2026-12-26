<script setup lang="ts">
/** Seitenleiste und Chat am Rechner: „Chat“ steht fest über den Sessions und nicht noch einmal darunter. */
import { computed, ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import SidebarHeading from '@src/renderer/src/components/frame/SidebarHeading.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import ComposeDock from '@src/renderer/src/phone/components/sessions/ComposeDock.vue'
import Abzweigungen from './Abzweigungen.vue'
import { others, type Branched } from './daten'
import Verlauf from './Verlauf.vue'

const props = defineProps<{
  items: readonly Branched[]
  inline: boolean
  part: string | undefined
  messages: readonly { own?: true; text: string }[]
  current: Branched
}>()
const emit = defineEmits<{ show: [part: string]; open: [id: string] }>()
const text = ref('')
const isSession = computed(() => props.part === 'session')
const status = computed(() => (isSession.value ? props.current.status : 'free'))
const send = (): void => {
  text.value = ''
  if (props.part === 'neu') emit('show', '')
}
</script>

<template>
  <div class="window">
    <aside>
      <button type="button" class="home" :aria-current="!isSession || undefined" @click="$emit('show', '')">
        <AppIcon name="chat" /><span class="name">Chat</span>
        <span v-if="part !== 'neu'" class="status-label status-free"
          ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord('free') }}</span></span
        >
      </button>
      <SidebarHeading area="sessions" />
      <ul>
        <li v-for="item in [...(part === 'neu' ? [] : items), ...others]" :key="item.id">
          <button
            type="button"
            :aria-current="(isSession && item.id === current.id) || undefined"
            @click="$emit('open', item.id)"
          >
            <span class="status-dot" :class="statusClass(item.status)" />
            <span class="name">{{ item.title }}</span>
          </button>
        </li>
      </ul>
    </aside>
    <main>
      <header>
        <h1>{{ isSession ? current.title : 'Chat' }}</h1>
        <span v-if="part !== 'neu'" class="status-label" :class="statusClass(status)"
          ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(status) }}</span></span
        >
        <button v-if="isSession" type="button" class="button quiet small" @click="$emit('show', '')">
          <AppIcon name="chat" />aus Chat
        </button>
        <button
          v-else-if="!inline && items.length && part !== 'neu'"
          type="button"
          class="button quiet small"
          :aria-expanded="part === 'liste'"
          @click="$emit('show', part === 'liste' ? '' : 'liste')"
        >
          <AppIcon name="branch" />{{ items.length }} Abzweigungen
        </button>
        <Abzweigungen v-if="part === 'liste'" class="menu" :items="items" @open="$emit('open', $event)" />
      </header>
      <div class="remote chat">
        <div class="scroll">
          <Verlauf
            v-if="part !== 'neu'"
            :messages="messages"
            :inline="inline && !isSession ? items : []"
            @open="$emit('open', $event)"
          />
        </div>
        <ComposeDock
          v-model="text"
          writable
          :running="false"
          :interruptible="false"
          :locked="false"
          :allows-all="false"
          @send="send"
        />
      </div>
    </main>
  </div>
</template>

<style scoped>
.window {
  display: flex;
  height: 100dvh;
}

aside {
  flex: 0 0 252px;
  box-sizing: border-box;
  background: var(--sidebar);
  border-right: 1px solid var(--line);
  overflow: hidden auto;
}

aside ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

aside button {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  height: 30px;
  padding: 0 16px;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  cursor: pointer;
}

aside button:hover {
  background: var(--hover);
}

aside button[aria-current] {
  background: var(--selected);
}

aside .home {
  height: 40px;
  font-weight: 600;
  border-bottom: 1px solid var(--line);
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

header {
  position: relative;
  display: flex;
  flex: none;
  gap: 10px;
  align-items: center;
  height: 40px;
  padding: 0 12px;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

h1 {
  margin: 0;
  font-size: var(--text-base);
}

header .button {
  margin-left: auto;
}

.menu {
  position: absolute;
  top: 40px;
  right: 8px;
  z-index: 1;
  width: 340px;
  max-height: 60vh;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.chat {
  flex: 1;
  height: auto;
  min-height: 0;
}

.chat .scroll,
.chat :deep(.dock) {
  padding-inline: max(16px, calc((100% - 760px) / 2));
}
</style>
