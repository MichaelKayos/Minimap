<script setup lang="ts">
/** Die Navigation mit drei statt vier Zielen: Chat und Sessions sind eins. Zieht als Änderung in `TabBar.vue` um. */
import { GitPullRequest, MessageCircle, Settings } from '@lucide/vue'

defineProps<{ waiting: number }>()
defineEmits<{ chats: [] }>()
</script>

<template>
  <nav class="tabs" aria-label="Minimap">
    <div class="capsule">
      <button type="button" aria-current="page" @click="$emit('chats')">
        <MessageCircle :size="20" :stroke-width="1.5" aria-hidden="true" />
        <span
          >Chats<small v-if="waiting" class="status-needs-you status-word">{{ waiting }}</small></span
        >
      </button>
      <button type="button">
        <GitPullRequest :size="20" :stroke-width="1.5" aria-hidden="true" /><span>Backlog</span>
      </button>
      <button type="button"><Settings :size="20" :stroke-width="1.5" aria-hidden="true" /><span>Einstellungen</span></button>
    </div>
  </nav>
</template>

<style scoped>
.tabs {
  flex: none;
  padding: 4px 12px 8px;
}

.capsule {
  display: flex;
  padding: 3px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

button {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 1px;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.3;
  background: transparent;
  border: 0;
  border-radius: var(--radius-round);
  cursor: pointer;
}

button[aria-current] {
  color: var(--accent);
  font-weight: 650;
  background: var(--selected);
}

small {
  position: absolute;
  top: 3px;
  left: calc(50% + 7px);
  min-width: 18px;
  box-sizing: border-box;
  padding: 0 5px;
  font-size: var(--text-s);
  line-height: 18px;
  text-align: center;
  background: var(--amber-bg);
  border-radius: var(--radius-round);
}
</style>
