<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { TurnRow } from '../../../../shared/harness/turns'
import SessionPages from './SessionPages.vue'
defineProps<{
  rows: TurnRow[]
  full: boolean
  through: number | undefined
  limit: string
  hint: string
  missing: boolean
  selected: string | undefined
  logTitle: string
  label: (id: string) => string
  date: (at: number | null) => string
}>()
const rolling = defineModel<boolean>({ required: true })
defineEmits<{ latest: []; inspect: [key: string]; page: [end?: number] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
</script>
<template>
  <aside>
    <div class="tabs">
      <button :aria-pressed="!rolling" @click="$emit('latest')">{{ c.latest }}</button>
      <button :aria-pressed="rolling" @click="rolling = true">{{ logTitle }}</button>
    </div>
    <SessionPages v-if="full" :rows="rows" :through="through" @page="$emit('page', $event)" />
    <p v-if="limit">{{ limit }}</p>
    <p v-if="hint">{{ hint }}</p>
    <p v-if="missing">{{ c.emptyLog }}</p>
    <div class="rows" :key="through">
      <button
        v-for="row in rows"
        :key="row.key"
        :aria-current="row.key === selected"
        @click="$emit('inspect', row.key)"
      >
        <span>{{ row.provider }} · {{ c.turn }} {{ row.ordinal }}</span>
        <strong>{{ label(row.session) }}</strong>
        <span :class="row.status">{{ c[row.status] }}</span> · {{ date(row.at) }}
      </button>
    </div>
  </aside>
</template>
<style scoped>
.tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}
aside {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--line);
  background: var(--inset);
}
.tabs {
  padding: 14px;
  gap: 4px;
}
aside button {
  font: inherit;
  color: inherit;
  background: none;
  border: none;
  cursor: pointer;
}
.tabs button {
  flex: 1;
  padding: 8px;
  border-radius: 7px;
}
aside button:hover {
  background: var(--hover);
}
.tabs button[aria-pressed='true'],
.rows button[aria-current='true'] {
  background: var(--selected);
  color: var(--text);
}
.rows {
  overflow: auto;
}
.rows button {
  display: block;
  width: 100%;
  text-align: left;
  padding: 14px 16px;
  border-top: 1px solid var(--line);
  border-left: 3px solid transparent;
  color: var(--muted);
  font-size: 12px;
}
.rows button[aria-current='true'] {
  border-left-color: var(--accent);
}
.rows strong {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin: 5px 0;
  color: var(--text);
  font-size: 14px;
}
p {
  color: var(--muted);
  margin: 0 16px 12px;
  line-height: 1.55;
}

.active {
  color: var(--accent);
}
.failed {
  color: var(--danger);
}
@container (max-width:740px) {
  .rows {
    display: flex;
    scroll-snap-type: x proximity;
  }
  .rows button {
    scroll-snap-align: start;
    width: 205px;
    flex: none;
    padding: 9px;
  }
  .tabs {
    padding: 6px;
  }
  aside {
    border-bottom: 1px solid var(--line);
  }
}
</style>
