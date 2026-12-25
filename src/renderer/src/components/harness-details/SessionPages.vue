<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { logLimit, type TurnRow } from '../../../../shared/harness/turns'
const props = defineProps<{ rows: TurnRow[]; through: number | undefined }>()
defineEmits<{ page: [through?: number] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const from = computed(() => props.rows.at(-1)?.ordinal ?? 0)
const to = computed(() => props.rows[0]?.ordinal ?? 0)
</script>
<template>
  <nav v-if="from" :aria-label="c.sessionLog">
    <strong>{{ c.interval(from, to) }}</strong>
    <button v-if="through" class="button small" @click="$emit('page')">{{ c.recent }}</button>
    <button v-if="through" class="button small" @click="$emit('page', to + logLimit)">{{ c.newer }}</button>
    <button v-if="from > 1" class="button small" @click="$emit('page', from - 1)">{{ c.older }}</button>
  </nav>
</template>
<style scoped>
nav {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
  padding: 0 14px 12px;
}
strong {
  font-variant-numeric: tabular-nums;
}
</style>
