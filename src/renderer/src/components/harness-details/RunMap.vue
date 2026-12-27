<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { waterfall } from '../../../../shared/harness/trace'
import type { Turn } from '../../../../shared/harness/turns'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn; frozen: boolean }>()
defineEmits<{ trace: [group?: string] }>()
const nodes = computed(() => {
  const groups = new Map<NonNullable<Turn['steps'][number]['action']> | Turn['steps'][number]['kind'], Turn['steps']>()
  for (const step of waterfall(props.turn)) {
    const key = step.action ?? step.kind
    const list = groups.get(key) ?? []
    list.push(step)
    groups.set(key, list)
  }
  return Array.from(groups, ([name, items]) => ({
    name,
    count: items.length,
    active: items.filter((i) => ['pending', 'running', 'streaming'].includes(i.state)).length,
    errors: items.filter((i) => ['failed', 'declined', 'deny'].includes(i.state)).length
  }))
})
</script>
<template>
  <section>
    <p>{{ frozen ? c.stable : c.mapHint }}</p>
    <div class="map">
      <div class="source">
        <span>{{ c.input }}</span><b>{{ turn.provider }}</b><span>{{ turn.model || c.unknown }}</span>
      </div>
      <div class="nodes">
        <button v-for="node in nodes" :key="node.name" @click="$emit('trace', node.name)">
          <b>{{ c[node.name] }} · {{ node.count }}</b>
          <small>{{ c.active }} · {{ node.active }} <span>{{ c.failed }} · {{ node.errors }}</span></small>
        </button>
        <p v-if="!nodes.length">{{ c.noActivity }}</p>
      </div>
      <div class="sink">{{ c.output }}<b>{{ c[turn.status] }}</b></div>
    </div>
    <button class="button small" @click="$emit('trace')">{{ c.clickStep }}</button>
  </section>
</template>
<style scoped>
small span {
  margin-inline-start: 8px;
}
.map {
  display: grid;
  grid-template-columns: 1fr 2fr 1fr;
  gap: 18px;
  align-items: center;
  margin: 24px 0;
  text-align: center;
}
.source,
.sink {
  position: relative;
}
.source::after,
.sink::before {
  content: '';
  position: absolute;
  top: 50%;
  height: 1px;
  width: 18px;
  background: var(--line);
}
.source::after {
  left: 100%;
}
.sink::before {
  right: 100%;
}
b,
small {
  display: block;
}
.nodes {
  border-inline: 1px solid var(--line);
  padding: 4px 16px;
}
.nodes button {
  width: 100%;
  position: relative;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--line);
  font: inherit;
  padding: 12px;
  cursor: pointer;
  margin: 4px 0;
}
.nodes button::before,
.nodes button::after {
  position: absolute;
  content: '';
  height: 1px;
  top: 50%;
  background: var(--line);
  width: 17px;
}
.nodes button::before {
  right: 100%;
}
.nodes button::after {
  left: 100%;
}
.nodes button:hover {
  border-color: var(--accent);
}
.source b,
.sink b {
  color: var(--stage-teal);
}
@container (max-width:720px) {
  .source::after,
  .sink::before {
    display: none;
  }
  .map {
    grid-template-columns: 1fr;
  }
  .nodes {
    border-block: 1px solid var(--line);
    border-inline: 0;
  }
}
</style>
