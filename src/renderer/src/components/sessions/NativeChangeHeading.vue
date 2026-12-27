<script setup lang="ts">
import { computed } from 'vue'
import { RefreshCw, X } from '@lucide/vue'
import type { ChangeQuery, NativeChangeSet } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import type { ChangeScope } from '../../sessions/native-changes'
defineProps<{
  title: string
  query: ChangeQuery
  result: NativeChangeSet | undefined
  busy: boolean
  locked: boolean
  fixed: boolean
  checked: number
}>()
const emit = defineEmits<{ refresh: [scope?: ChangeScope, commandId?: string]; leave: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const review = computed(() => messages.value.nativeChat.review)
const scopes = ['turn', 'session', 'worktree'] as const
function chooseTurn(event: Event) {
  if (event.target instanceof HTMLSelectElement) emit('refresh', 'turn', event.target.value)
}
</script>
<template>
  <div class="dialog-heading">
    <div class="name">
      <h1 :id="title">{{ t.open }}</h1>
      <p v-if="result" class="subtitle truncate" :title="result.cwd">{{ result.cwd }}</p>
    </div>
    <button
      class="icon-button"
      type="button"
      :aria-label="review.refresh"
      :title="review.refresh"
      :disabled="locked"
      @click="emit('refresh')"
    >
      <RefreshCw :size="15" aria-hidden="true" />
    </button>
    <button class="icon-button close" type="button" :aria-label="t.close" :disabled="busy" @click="emit('leave')">
      <X :size="16" aria-hidden="true" />
    </button>
  </div>
  <div class="scope">
    <div class="segmented">
      <button
        v-for="scope in scopes"
        :key="scope"
        type="button"
        :aria-pressed="scope === query.scope"
        :disabled="fixed"
        @click="emit('refresh', scope)"
      >
        {{ t.scope[scope] }}
      </button>
    </div>
    <select
      v-if="query.scope === 'turn' && result?.turns.length"
      :aria-label="t.selectTask"
      :value="query.commandId"
      :disabled="fixed"
      @change="chooseTurn"
    >
      <option v-for="(turn, index) in result.turns" :value="turn.commandId" :key="turn.commandId">
        {{ index + 1 }} · {{ turn.prompt.slice(0, 120) }}
      </option>
    </select>
    <span v-if="result?.files.length">{{ review.checked }} {{ checked }} / {{ result?.files.length }}</span>
    <slot />
  </div>
</template>
<style scoped>
.name {
  margin-right: auto;
  min-width: 0;
}
.scope {
  display: flex;
  gap: 8px;
  padding: 8px 14px;
  flex-wrap: wrap;
  align-items: center;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-s);
}
.scope span {
  margin-left: auto;
  color: var(--muted);
}
select {
  min-width: 0;
  max-width: 100%;
  flex: 1;
}

@media (max-width: 720px) {
  .scope {
    padding-inline: 8px;
  }
}
</style>
