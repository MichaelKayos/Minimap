<script setup lang="ts">
/** Die Navigation am unteren Rand, eine Kapsel über die Breite, immer sichtbar, Inbox und Pull Requests nur mit ihrer Erweiterung; an jedem steht, wie viele darin dich brauchen. */
import { computed } from 'vue'
import { GitPullRequest, Inbox, MessageCircle, Settings } from '@lucide/vue'
import { statusCountWord } from '../../../sessions/status'
import { useRemoteText } from '../../composables/use-remote-text'
import { tabs, type Tab } from '../../route'

const props = defineProps<{
  tab: Tab
  waiting: Record<Exclude<Tab, 'device'>, number>
  /** Was der Rechner anbietet. */
  offered: { inbox: boolean; pulls: boolean }
}>()
defineEmits<{ select: [tab: Tab] }>()
const t = useRemoteText()
const waitingAt = (item: Tab): number => (item === 'device' ? 0 : props.waiting[item])
const shown = computed(() => tabs.filter((item) => (item !== 'pulls' && item !== 'inbox') || props.offered[item]))
</script>

<template>
  <nav class="tabs" :aria-label="t.title">
    <div class="capsule">
      <button
        v-for="item in shown"
        :key="item"
        type="button"
        :aria-current="tab === item ? 'page' : undefined"
        @click="$emit('select', item)"
      >
        <Settings v-if="item === 'device'" :size="20" :stroke-width="1.5" aria-hidden="true" />
        <MessageCircle v-else-if="item === 'chats'" :size="20" :stroke-width="1.5" aria-hidden="true" />
        <Inbox v-else-if="item === 'inbox'" :size="20" :stroke-width="1.5" aria-hidden="true" />
        <GitPullRequest v-else :size="20" :stroke-width="1.5" aria-hidden="true" />
        <span
          >{{ t.tabs[item]
          }}<small v-if="waitingAt(item)" class="status-needs-you status-word"
            >{{ waitingAt(item)
            }}<span class="visually-hidden">{{ ' ' }}{{ statusCountWord('needs-you', waitingAt(item)) }}</span></small
          ></span
        >
      </button>
    </div>
  </nav>
</template>

<style scoped>
/* Der Balken des iPhones braucht weniger, als es meldet: Die Kapsel darf in den freien Rand darüber. */
.tabs {
  flex: none;
  padding: 4px 12px max(8px, calc(env(safe-area-inset-bottom) - 12px));
}

.capsule {
  display: flex;
  max-width: 480px;
  box-sizing: border-box;
  margin: 0 auto;
  padding: 3px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

button {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1px;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 48px;
  padding: 0 2px;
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

button:focus-visible {
  outline-offset: -2px;
}

/* Am Zeichen steht nur die Zahl; das Wort dazu wird vorgelesen und steht über der Liste. */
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

/* Wenig Höhe, quer oder neben der Tastatur: eine Zeile statt zwei. */
:global(:root[data-low='true'] .remote .tabs) {
  padding-block: 0;
}

:global(:root[data-low='true'] .remote .tabs button) {
  flex-direction: row;
  gap: 6px;
  min-height: 44px;
}

:global(:root[data-low='true'] .remote .tabs small) {
  position: static;
  margin-left: 6px;
}
</style>
