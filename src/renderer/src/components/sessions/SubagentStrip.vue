<script setup lang="ts">
import { computed } from 'vue'
import type { Subagent } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { subagentCount } from '../../sessions/session-facts'
import { subagentLabel, subagentName } from '../../sessions/status'

/**
 * Die Subagents in der Leseansicht: eine ruhige Zeile mit der Zahl, die
 * laufenden ausgeschrieben, die übrigen eingeklappt dahinter. Kein Ticker, der
 * seitlich scrollt: Was gerade arbeitet, steht immer im Bild.
 */
const props = defineProps<{ subagents?: Subagent[] | undefined }>()
const t = useMessages()

/** Der Name ohne den Typ davor („general-purpose · Review …“ wird „Review …“); der volle steht im Tooltip. */
function shortName(subagent: Subagent): string {
  const name = subagentName(subagent)
  const at = name.indexOf(' · ')
  return at > 0 && at < name.length - 3 ? name.slice(at + 3) : name
}

const all = computed(() => props.subagents ?? [])
const running = computed(() => all.value.filter(({ status }) => status === 'running'))
const others = computed(() => all.value.filter(({ status }) => status !== 'running'))
/** „5 fertig“, wenn alle übrigen fertig sind, sonst „5 weitere“. */
const othersLabel = computed(() => {
  const count = others.value.length
  return others.value.every(({ status }) => status === 'finished')
    ? `${count} ${subagentLabel('finished')}`
    : t.value.environment.subagents.more(count)
})
</script>

<template>
  <section v-if="all.length" class="strip" :aria-label="t.environment.subagents.label">
    <span class="count">{{ subagentCount(all) }}</span>
    <ul v-if="running.length" class="running">
      <li v-for="subagent in running" :key="subagent.id" :title="subagentName(subagent)">
        <!-- Der Name stammt vom Model: nur als Text. -->
        <bdi class="name">{{ shortName(subagent) }}</bdi>
        <span class="state subagent-running">{{ subagentLabel('running') }}</span>
      </li>
    </ul>
    <details v-if="others.length" class="others">
      <summary>{{ othersLabel }}</summary>
      <ul>
        <li v-for="subagent in others" :key="subagent.id" :title="subagentName(subagent)">
          <bdi class="name">{{ shortName(subagent) }}</bdi>
          <span class="state" :class="`subagent-${subagent.status}`">{{ subagentLabel(subagent.status) }}</span>
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
.strip {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  padding: 6px var(--reading-inline);
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.count {
  color: var(--text);
  font-weight: 650;
}

ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}

.running .name {
  color: var(--text);
}

.name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.state {
  flex: none;
}

/* Ein Punkt vor dem Zustand, wie in der Kachel (app-rahmen/21, F7). */
.state::before {
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-inline-end: 4px;
  border-radius: 50%;
  background: currentColor;
  content: '';
  vertical-align: 1px;
}

.others summary {
  cursor: pointer;
}

.others summary:hover {
  color: var(--text);
}

/* Aufgeklappt: die übrigen untereinander, über die volle Breite. */
.others[open] {
  flex-basis: 100%;
}

.others[open] ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 2px 16px;
  padding: 4px 0 2px 12px;
}

@media (forced-colors: active) {
  .state::before {
    border: 1px solid CanvasText;
  }
}
</style>
