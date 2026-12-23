<script setup lang="ts">
/**
 * Unter „Zusatzvariablen“ (cli-aufrufe/10): die festen Variablen des Wegs und welche der Umgebung er erbt, nur lesend.
 */
import { computed } from 'vue'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'

const props = defineProps<{
  fixed: readonly { name: string; value: string }[]
  inherits: 'all' | 'none' | string[]
}>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
/** Die geerbten Namen, wenn der Weg sie aufzählt. */
const listed = computed(() => (Array.isArray(props.inherits) ? props.inherits.join(' ') : undefined))
const inheritsWord = computed(() => {
  if (props.inherits === 'all') return words.value.inheritsAll
  if (props.inherits === 'none') return words.value.inheritsNone
  return String(props.inherits.length)
})
</script>

<template>
  <ul v-if="fixed.length" class="call-fixed-variables">
    <li v-for="variable in fixed" :key="variable.name">
      <code class="call-fixed-name">{{ variable.name }}</code>
      <code class="call-fixed-value">{{ variable.value }}</code>
      <span class="state">{{ words.states.fixed }}</span>
    </li>
  </ul>
  <details v-if="listed !== undefined" class="call-inherits">
    <summary>{{ words.inherits }} · {{ inheritsWord }}</summary>
    <code>{{ listed }}</code>
  </details>
  <p v-else class="call-inherits-line">
    <span>{{ words.inherits }}</span><span class="state">{{ inheritsWord }}</span>
  </p>
</template>

<style scoped>
.call-fixed-variables {
  display: grid;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.call-fixed-variables li {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.call-fixed-variables code,
.call-inherits code {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-fixed-value {
  color: var(--muted);
}

.call-inherits {
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.call-inherits summary {
  cursor: pointer;
  color: var(--muted);
}

.call-inherits code {
  display: block;
  padding-top: 6px;
  color: var(--muted);
}

.call-inherits-line {
  display: flex;
  justify-content: space-between;
  margin: 0;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
}
</style>
