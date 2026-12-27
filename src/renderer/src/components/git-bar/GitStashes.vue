<script setup lang="ts">
/**
 * „Stashes“ in der Git-Leiste (git-integration/10, I15, I17): eigener
 * zuklappbarer Abschnitt zwischen „Änderungen“ und „Verlauf“. Listet alle
 * Stashes mit Index, Nachricht, Branch und Zeit; ein Klick öffnet darunter die
 * Aktionen und die Dateien mit Diff im Feld. Ein Scheitern (etwa Konflikte)
 * steht als Wort darüber.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import type { Stash } from '../../../../shared/git/stashes'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useMessages } from '../../composables/use-i18n'
import { stashBranchLabel, stashLabel, stashOutcomeText } from '../../git-bar/stash-rows'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitStashesStore } from '../../stores/git-stashes'
import { formatTime, formatWhen } from '../../util/format'
import LoadingNotice from '../ui/LoadingNotice.vue'
import GitBarSection from './GitBarSection.vue'
import GitOutcomeBanner from './GitOutcomeBanner.vue'
import GitStashDetails from './GitStashDetails.vue'

defineProps<{ shownDiff: GitDiffTarget | undefined }>()
const emit = defineEmits<{ open: [target: GitDiffTarget] }>()

const t = useMessages()
const stashes = useGitStashesStore()
const actions = useGitActionsStore()

const list = computed(() => (stashes.read.kind === 'read' ? stashes.read.stashes : undefined))
const empty = useTemplateRef<HTMLParagraphElement>('empty')
const rows = useTemplateRef<HTMLUListElement>('rows')
async function remove(stash: Stash, kind: 'stash-pop' | 'stash-drop') {
  const result = await stashes.apply(stash, kind)
  if (!result.ok && result.reason === 'cancelled') return
  await nextTick()
  const buttons = rows.value?.querySelectorAll<HTMLButtonElement>('.stash-row')
  if (buttons?.length) buttons[Math.min(stash.index, buttons.length - 1)]?.focus()
  else empty.value?.focus()
}
const count = computed(() => (list.value && list.value.length > 0 ? list.value.length : undefined))
const stashOutcome = computed(() => {
  const now = stashes.outcome
  return now
    ? {
        word: now.reason === 'refused' ? t.value.gitStashes.refused : stashOutcomeText(now.reason),
        detail: now.gitMessage
      }
    : undefined
})
</script>

<template>
  <GitBarSection section="stashes" :title="t.gitStashes.title" :count="count">
    <GitOutcomeBanner
      v-if="stashOutcome"
      class="stash-outcome"
      role="status"
      :word="stashOutcome.word"
      :detail="stashOutcome.detail"
      @dismiss="stashes.clearOutcome()"
    />
    <LoadingNotice v-if="stashes.read.kind === 'reading'" class="loading" :label="t.gitBar.loading" />
    <p v-else-if="stashes.read.kind === 'failed'" class="empty git-note">{{ t.gitBar.reasons[stashes.read.reason] }}</p>
    <p v-else-if="list && list.length === 0" ref="empty" tabindex="-1" class="empty git-note">
      {{ t.gitStashes.none }}
    </p>
    <ul v-else-if="list" ref="rows" tabindex="-1" class="stashes">
      <li v-for="stash in list" :key="`${stash.index}:${stash.hash}`" class="stash-item">
        <button
          type="button"
          class="stash-row"
          :class="{ open: stashes.isSelected(stash) }"
          :aria-expanded="stashes.isSelected(stash)"
          :title="stashLabel(stash)"
          @click="stashes.toggleStash(stash)"
        >
          <span class="ref-name">{{ stash.index }}</span>
          <span class="subject">{{ stashLabel(stash) }}</span>
          <span class="on">{{ stashBranchLabel(stash) }}</span>
          <time class="when" :datetime="new Date(stash.time).toISOString()" :title="formatTime(stash.time)">
            {{ formatWhen(stash.time) }}
          </time>
        </button>
        <GitStashDetails
          v-if="stashes.isSelected(stash) && stashes.selected"
          :stash="stash"
          :read="stashes.selected.read"
          :shown-diff="shownDiff"
          :busy="!!actions.running"
          @open="emit('open', $event)"
          @apply="stashes.apply(stash)"
          @pop="remove(stash, 'stash-pop')"
          @drop="remove(stash, 'stash-drop')"
        />
      </li>
    </ul>
  </GitBarSection>
</template>

<style scoped>
.stashes {
  margin: 0;
  padding: 0 8px;
  list-style: none;
}

.stash-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 26px;
  padding: 0 8px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  text-align: left;
  cursor: pointer;
}

.stash-row:hover,
.stash-row.open {
  background: var(--hover);
}

.stash-row:focus-visible {
  outline-offset: -2px;
}

.ref-name {
  flex: none;
  color: var(--hidden);
  font: var(--text-s) var(--mono);
  font-variant-numeric: tabular-nums;
}

.subject {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.on {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 36%;
  overflow: hidden;
  color: var(--hidden);
  font: var(--text-s) var(--mono);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.when {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
}

.stash-outcome {
  margin: 0 8px 6px;
}

.loading {
  padding: 4px 16px;
  font-size: var(--text-s);
}
</style>
