<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ChangeAction } from '../../../../shared/sessions/native-changes'
import type { DiffRow, LinePick } from '../../sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import NativeChangeActions from './NativeChangeActions.vue'
const props = defineProps<{
  section: { index: number; heading: string; rows: DiffRow[] }
  split: boolean
  actions: ChangeAction[]
  readOnly: boolean
  canComment: boolean
  pick: LinePick | undefined
}>()
defineEmits<{ request: [action: ChangeAction, hunk?: number]; select: [point: LinePick] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const limit = ref(500)
const rows = computed(() =>
  props.section.rows.slice(0, limit.value).map((row) => {
    const cells = props.split ? [row.before, row.after] : [row.after ?? row.before]
    return cells.map((cell) => {
      if (!cell) return
      const { side, line } = cell
      const selected = props.pick?.side === side && props.pick.line === line
      return {
        value: cell.value,
        side,
        line,
        selected,
        kind: row.context ? 'same' : side,
        label: [t.value.comment, t.value[side], line].join(' · ')
      }
    })
  })
)
</script>
<template>
  <div class="hunk">
    <div class="head">
      <code>{{ section.heading }}</code>
      <NativeChangeActions
        :actions="actions"
        :disabled="readOnly"
        :hunk="section.index"
        @request="(action, index) => $emit('request', action, index)"
      />
    </div>
    <div class="lines" :class="{ split }">
      <template v-for="(row, i) in rows" :key="i">
        <div v-for="(cell, j) in row" :key="j" class="line" :class="cell?.kind">
          <template v-if="cell">
            <button
              type="button"
              class="gutter"
              :disabled="!canComment"
              :title="cell.label"
              :aria-label="cell.label"
              :aria-pressed="cell.selected"
              @click="$emit('select', { side: cell.side, line: cell.line })"
            >
              {{ cell.line }}
            </button>
            <code>{{ cell.value }}</code>
          </template>
        </div>
      </template>
    </div>
    <button v-if="section.rows.length > limit" type="button" class="button quiet" @click="limit += 500">
      {{ t.more }}
    </button>
  </div>
</template>
<style scoped>
.hunk {
  border: 1px solid var(--line);
  overflow: hidden;
  border-radius: var(--radius-m);
  margin: 12px 0;
  background: var(--base);
}
.head {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  padding: 4px 6px 4px 12px;
  background: var(--inset);
  border-bottom: 1px solid var(--line);
}
code,
.gutter {
  font: var(--text-s)/1.65 var(--mono);
  user-select: text;
}
.head code {
  margin-right: auto;
  color: var(--muted);
}
.lines {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
.split {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.split .line:nth-child(even) {
  border-left: 1px solid var(--line);
}
.line {
  display: flex;
  align-items: baseline;
  padding-right: 8px;
}
.before {
  background: color-mix(in srgb, var(--red) 10%, transparent);
  --change-sign: '−';
  --change-color: var(--red);
}
.after {
  background: color-mix(in srgb, var(--green) 10%, transparent);
  --change-sign: '+';
  --change-color: var(--green);
}
.gutter {
  display: flex;
  align-self: stretch;
  justify-content: flex-end;
  flex: none;
  width: 7ch;
  padding: 2px 6px 2px 0;
  color: var(--muted);
  border: 0;
  background: transparent;
  outline-offset: -2px;
  user-select: none;
}
.gutter::after {
  content: var(--change-sign, '');
  color: var(--change-color, currentColor);
  width: 1ch;
  margin-left: 5px;
}
.gutter:enabled {
  cursor: pointer;
}
.gutter:enabled:hover,
.gutter[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
}
.line code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  min-width: 0;
  tab-size: 4;
}
</style>
