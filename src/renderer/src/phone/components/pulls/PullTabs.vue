<script setup lang="ts">
/** Die Abschnitte eines Pull Requests als Reiter. Der Inhalt steht darunter (`PullView.vue`). */
import { usePrMessages } from '../../../composables/use-pr-messages'
import { onTabKeys } from '../../../util/tab-keys'
import { useRemoteText } from '../../composables/use-remote-text'
import { pullTabWord } from '../../pulls/pull-words'
import { pullTabs, type PullTab } from '../../route'

/** `panel`: die Kennung des Inhalts darunter. */
defineProps<{ panel: string }>()
const tab = defineModel<PullTab>({ required: true })
const t = useRemoteText()
const messages = usePrMessages()
</script>

<template>
  <div
    class="pull-tabs"
    role="tablist"
    :aria-label="t.pulls.one"
    @keydown="onTabKeys($event, pullTabs, tab, (name) => (tab = name))"
  >
    <button
      v-for="name in pullTabs"
      :key="name"
      type="button"
      role="tab"
      :data-tab="name"
      :aria-controls="tab === name ? panel : undefined"
      :aria-selected="tab === name"
      :tabindex="tab === name ? 0 : -1"
      @click="tab = name"
    >
      {{ pullTabWord(name, messages.pullRequests) }}
    </button>
  </div>
</template>

<style scoped>
.pull-tabs {
  display: flex;
  flex: none;
  padding: 0 8px;
  border-bottom: 1px solid var(--line);
}

.pull-tabs button {
  flex: 1 1 auto;
  min-height: 44px;
  padding: 0 4px;
  color: var(--muted);
  font-size: var(--text-m);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  cursor: pointer;
}

.pull-tabs button[aria-selected='true'] {
  color: var(--text);
  font-weight: 650;
  border-bottom-color: var(--accent);
}

.pull-tabs button:focus-visible {
  outline-offset: -2px;
}
</style>
