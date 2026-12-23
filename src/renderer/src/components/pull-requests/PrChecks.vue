<script setup lang="ts">
import { computed } from 'vue'
import { passed, type PrCheck } from '../../../../shared/pr-checks'
import { usePrMessages } from '../../composables/use-pr-messages'

const props = defineProps<{ checks: PrCheck[] }>()
const messages = usePrMessages()
const words = computed(() => messages.value.prChecks)
const required = computed(() => props.checks.filter((row) => row.required))
const result = computed(() =>
  !required.value.length ? words.value.none : passed(required.value) ? words.value.ready : words.value.pending
)
</script>
<template>
  <section v-if="checks.length" class="pr-checks">
    <h3>{{ words.title }}</h3>
    <p role="status">{{ result }}</p>
    <ul>
      <li v-for="(row, index) in checks" :key="index">
        <div>
          {{ row.label || words.unreadable }}
          <small>{{ row.path }}<template v-if="row.workflow"> · {{ row.workflow }}</template></small>
        </div>
        <span :class="{ attention: row.required && row.state !== 'passed' }"
          >{{ row.required ? words.required : words.optional }} · {{ words.states[row.state] }}</span
        >
      </li>
    </ul>
  </section>
</template>
<style scoped>
ul {
  list-style: none;
  padding: 0;
}
li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--line);
  padding: 8px 0;
}
small {
  display: block;
  color: var(--muted);
}
.attention {
  color: var(--amber);
}
</style>
