<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'

import { matching, type LogPolicy } from '../../../../shared/sessions/log-policy'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)

const policy = defineModel<LogPolicy>({ required: true })
const test = ref('')
const before = ref('')
function field(key: 'global' | 'patterns') {
  return computed({
    get: () => policy.value[key].join('\n'),
    set: (value: string) => {
      policy.value[key] = value.split('\n')
    }
  })
}
const global = field('global')
const patterns = field('patterns')
const kib = computed({
  get: () => policy.value.bytes / 1024,
  set: (n: number) => {
    policy.value.bytes = Math.round(n * 1024)
  }
})
const matches = computed(() =>
  matching(
    {
      ...policy.value,
      patterns: policy.value.patterns.map((s) => s.trim()).filter(Boolean),
      global: policy.value.global.map((s) => s.trim()).filter(Boolean)
    },
    test.value,
    before.value
  )
)
const blocked = computed(() => matches.value.global.length + matches.value.local.length > 0)
</script>
<template>
  <section>
    <h3>{{ c.changeRules }}</h3>
    <div class="limits">
      <label>{{ c.days }}<input type="number" v-model.number="policy.days" min="0" max="36500" /></label>
      <label>{{ c.size }}<input type="number" v-model.number="kib" min="0" /></label>
    </div>
    <p>{{ c.unlimited }}</p>
    <label>{{ c.rulesGlobal }}<textarea v-model="global" rows="2" spellcheck="false" /></label>
    <label>{{ c.rulesLocal }}<textarea v-model="patterns" rows="2" spellcheck="false" /></label>
    <p>{{ c.patterns }}</p>
    <label>{{ c.ruleTest }}<input v-model="test" :placeholder="c.pathHint" /></label>
    <label>{{ c.renamedFrom }}<input v-model="before" /></label>
    <div v-if="test" role="status">
      <b>{{ blocked ? c.blocked : c.allowed }}</b>
      <div v-if="matches.global.length">{{ c.rulesGlobal }} · {{ matches.global.join(', ') }}</div>
      <div v-if="matches.local.length">{{ c.rulesLocal }} · {{ matches.local.join(', ') }}</div>
    </div>
  </section>
</template>
<style scoped>
.limits {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
h3 {
  margin: 0;
  font-size: 14px;
}
label {
  display: grid;
  gap: 4px;
  margin: 10px 0 0;
}
p {
  color: var(--muted);
  font-size: 12px;
  margin: 8px 0 12px;
}
input,
textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  background: var(--inset);
  color: inherit;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  padding: 7px;
  font: inherit;
}
textarea {
  resize: vertical;
  font-family: var(--mono);
}
[role='status'] {
  margin-top: 10px;
  overflow-wrap: anywhere;
}
</style>
