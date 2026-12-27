<script setup lang="ts">
/** Die Reiter am oberen Rand, immer sichtbar, Pull Requests nur mit der Erweiterung; am Reiter der Sessions steht, wie viele dich brauchen. */
import { computed } from 'vue'
import { Smartphone } from '@lucide/vue'
import AppIcon from '../../components/ui/AppIcon.vue'
import { statusCountWord } from '../../sessions/status'
import { useRemoteText } from '../composables/use-remote-text'
import { tabs, type Tab } from '../route'

const props = defineProps<{ tab: Tab; waiting: number; pulls: boolean }>()
defineEmits<{ select: [tab: Tab] }>()
const t = useRemoteText()
const shown = computed(() => tabs.filter((item) => item !== 'pulls' || props.pulls))
</script>

<template>
  <nav class="tabs" :aria-label="t.title">
    <button
      v-for="item in shown"
      :key="item"
      type="button"
      :aria-current="tab === item ? 'page' : undefined"
      @click="$emit('select', item)"
    >
      <Smartphone v-if="item === 'device'" :size="20" :stroke-width="1.5" aria-hidden="true" />
      <AppIcon v-else :name="item === 'pulls' ? 'branch' : 'cards'" />
      <span
        >{{ t.tabs[item]
        }}<small v-if="item === 'sessions' && waiting" class="status-needs-you status-word"
          >{{ waiting }} {{ statusCountWord('needs-you', waiting) }}</small
        ></span
      >
    </button>
  </nav>
</template>

<style scoped>
.tabs {
  display: flex;
  flex: none;
  padding: max(4px, env(safe-area-inset-top)) 8px 4px;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

button {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 52px;
  padding: 0 6px;
  color: var(--muted);
  font-size: var(--text-m);
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

button[aria-current] {
  color: var(--text);
  font-weight: 650;
  background: var(--selected);
}

button:focus-visible {
  outline-offset: -2px;
}

/* Breit genug für Liste und Ansicht: Die Reiter stehen links, statt sich über alles zu ziehen. */
@media (min-width: 860px) {
  button {
    flex: none;
    padding: 0 16px;
  }
}

small {
  display: block;
  font-size: var(--text-s);
  line-height: 1.2;
  white-space: nowrap;
}
</style>
