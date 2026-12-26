<script setup lang="ts">
/** Ein Chat in der Mindmap: sein Titel, was er zuletzt sagte oder fragt, und sein Stand oder sein Pull Request. */
import { computed } from 'vue'
import { Check, GitPullRequest } from '@lucide/vue'
import type { RemoteRow } from '../../../../../shared/remote'
import { statusClass } from '../../../sessions/status'
import { useRemoteText } from '../../composables/use-remote-text'
import { pullNumber } from '../../pulls/pull-words'
import { stateWord, waitingText } from '../../sessions/row-words'

const props = defineProps<{
  row: RemoteRow
  /** Die Chats, aus denen er entstand; die Linien der Karte sagen es nur den Augen. */
  from: string[]
  /** Bei ihm steht die Karte. */
  here: boolean
  /** Ob er zur Auswahl gehört; ohne Angabe wird gerade nicht ausgewählt. */
  picked: boolean | undefined
}>()
defineEmits<{ tap: [] }>()
const t = useRemoteText()
const core = computed(() => waitingText(props.row, t.value) ?? props.row.gist)
const pull = computed(() => (props.row.pull?.number === undefined ? undefined : pullNumber(props.row.pull)))
/** Ruht der Chat, sagt sein Pull Request mehr als „frei“. */
const stated = computed(() => !pull.value || props.row.status !== 'free')
</script>

<template>
  <button
    type="button"
    class="node"
    :class="{ lit: picked ?? here }"
    :aria-current="here || undefined"
    :aria-pressed="picked"
    @click="$emit('tap')"
  >
    <span class="title">{{ row.title }}</span>
    <span v-if="core" class="core">{{ core }}</span>
    <span class="state">
      <span v-if="stated" class="status-label" :class="statusClass(row.status)"
        ><span class="status-dot" /><span class="status-word">{{ stateWord(row, t) }}</span></span
      >
      <span v-if="pull" class="pull"><GitPullRequest :size="14" aria-hidden="true" />{{ pull }}</span>
      <span v-if="picked !== undefined" class="tick"><Check v-if="picked" :size="14" aria-hidden="true" /></span>
    </span>
    <span v-for="title in from" :key="title" class="visually-hidden">{{ t.tree.from(title) }}</span>
  </button>
</template>

<style scoped>
.node {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 16px;
  box-sizing: border-box;
  padding: 10px 12px;
  color: var(--text);
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  cursor: pointer;
}

.lit {
  background: var(--selected);
  border-color: var(--accent);
}

.title,
.core {
  display: -webkit-box;
  overflow: hidden;
  line-height: 1.3;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.title {
  font-size: var(--text-m);
  font-weight: 650;
}

.core {
  color: var(--muted);
  font-size: var(--text-s);
}

.state {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  font-size: var(--text-s);
  white-space: nowrap;
}

.pull {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.tick {
  display: grid;
  flex: none;
  place-items: center;
  width: 18px;
  height: 18px;
  margin: -2px -4px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

.lit .tick {
  color: var(--base);
  background: var(--accent);
  border-color: var(--accent);
}
</style>
