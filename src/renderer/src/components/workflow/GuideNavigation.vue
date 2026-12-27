<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { GuidedReview } from '../../composables/use-guided-review'
import type { TicketChanges } from '../../composables/use-ticket-changes'
const props = defineProps<{ guide: GuidedReview; changes: TicketChanges }>()
const emit = defineEmits<{ toggle: [] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.guide)
const point = computed(() => props.guide.current)
const total = computed(() => props.guide.points.length)

const previous = computed(() => (point.value ? words.value.previous : words.value.back(props.guide.last + 1)))

const previousDisabled = computed(() => props.guide.busy || (!!point.value && !props.guide.index))
const nextDisabled = computed(() => props.guide.busy || !point.value || props.guide.index + 1 >= total.value)
const position = computed(() => {
  if (!point.value) return words.value.decision
  return point.value.id === 'stand' ? words.value.stand : words.value.position(props.guide.index + 1, total.value)
})
const status = computed(() => {
  const item = point.value
  if (!item) return undefined
  const mark = props.guide.mark(item)
  return mark === 'pending' ? t.value.workflow.review.reason[item.reason] : words.value[mark]
})
</script>
<template>
  <div class="guide-position">
    <strong>{{ position }}</strong>
    <span v-if="point && point.id !== 'stand'">{{ status }}</span>
    <button
      type="button"
      class="button quiet guide-diff"
      v-if="changes.details && changes.review.progress.total"
      :aria-expanded="guide.diff"
      @click="emit('toggle')"
    >
      {{ guide.diff ? words.closeDiff : words.diff }} · {{ changes.label }}
    </button>
    <span v-else-if="point?.id !== 'stand'">{{ changes.label }}</span>
    <nav v-if="total" :aria-label="words.points">
      <button
        class="button guide-prev"
        type="button"
        :aria-label="previous"
        :disabled="previousDisabled"
        @click="guide.move(-1)"
      >
        <span v-if="!point">{{ previous }}</span> ←
      </button>
      <button
        class="button guide-next"
        type="button"
        :aria-label="words.next"
        :disabled="nextDisabled"
        @click="guide.move(1)"
      >
        →
      </button>
    </nav>
  </div>
  <div v-if="total > 1" class="meter" aria-hidden="true">
    <span v-for="item in guide.points" :key="item.id" :class="[guide.mark(item), { here: item.id === point?.id }]" />
  </div>
</template>
<style scoped>
.guide-position,
.guide-position nav {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
.guide-position {
  font-size: var(--text-m);
  color: var(--muted);
}
.guide-position strong {
  color: var(--text);
}
.guide-position nav {
  margin-left: auto;
  gap: 4px;
}
.guide-position .button {
  min-height: 30px;
  white-space: normal;
}
.meter {
  display: flex;
  gap: 4px;
  margin: 8px 0 24px;
}
.meter span {
  height: 5px;
  flex: 1;
  background: var(--line-strong);
  border-radius: var(--radius-s);
}
.meter .flag {
  background: var(--red);
}
.meter .seen {
  background: var(--muted);
}
.meter .later {
  background: var(--amber);
}
.meter .confirmed {
  background: var(--green);
}
.meter .here {
  background: var(--accent);
}
</style>
