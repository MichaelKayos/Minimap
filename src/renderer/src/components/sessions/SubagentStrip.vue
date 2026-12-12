<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import type { Subagent } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { subagentCount } from '../../sessions/session-facts'
import { subagentLabel, subagentName } from '../../sessions/status'
import AppIcon from '../ui/AppIcon.vue'

/**
 * Laufende Subagents stehen direkt unter der Kopfzeile. Die übrigen lassen
 * sich darunter einblenden, ohne die Kopfzeile neu anzuordnen.
 */
const props = defineProps<{ subagents?: Subagent[] | undefined }>()
const t = useMessages()
const expanded = ref(false)
const othersId = useId()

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
    <div class="strip-heading">
      <span class="count">{{ subagentCount(all) }}</span>
      <button
        v-if="others.length"
        class="disclosure"
        type="button"
        :aria-controls="othersId"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ othersLabel }}
        <AppIcon name="right" />
      </button>
    </div>
    <div class="agent-rows">
      <ul v-if="running.length" class="running" role="list">
        <li v-for="subagent in running" :key="subagent.id" :title="subagentName(subagent)">
          <bdi class="name truncate">{{ shortName(subagent) }}</bdi>
          <span class="state subagent-running">{{ subagentLabel('running') }}</span>
        </li>
      </ul>
      <ul v-if="others.length" v-show="expanded" :id="othersId" class="others" role="list">
        <li v-for="subagent in others" :key="subagent.id" :title="subagentName(subagent)">
          <bdi class="name truncate">{{ shortName(subagent) }}</bdi>
          <span class="state" :class="`subagent-${subagent.status}`">{{ subagentLabel(subagent.status) }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.strip {
  flex: none;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

.strip-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  min-block-size: 32px;
  padding-block: 2px;
  padding-inline: var(--reading-inline);
}

.count {
  color: var(--text);
  font-weight: 650;
}

.disclosure {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-block-size: 28px;
  margin-inline-end: -6px;
  padding: 2px 6px;
  border: 0;
  border-radius: var(--radius-s);
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: start;
}

.disclosure:hover,
.disclosure[aria-expanded='true'] {
  background: var(--hover);
  color: var(--text);
}

.disclosure:focus-visible {
  outline-offset: -2px;
}

.disclosure .ui-icon {
  flex: none;
  width: 14px;
  height: 14px;
}

.disclosure[aria-expanded='true'] .ui-icon {
  rotate: 90deg;
}

/* Die Liste zeigt beim Aufklappen ganze Zeilen und lässt Platz für den Verlauf. */
.agent-rows {
  --agent-row-height: calc(1.5em + 11px);
  max-block-size: calc(5 * var(--agent-row-height));
  max-block-size: clamp(
    var(--agent-row-height),
    round(down, 26vh, var(--agent-row-height)),
    calc(5 * var(--agent-row-height))
  );
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  block-size: var(--agent-row-height);
  padding-inline: var(--reading-inline);
  border-top: 1px solid var(--line);
}

.name {
  color: var(--text);
}

.state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

/* Ein Punkt vor dem Zustand, wie in der Kachel (app-rahmen/21, F7). */
.state::before {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  content: '';
}

@media (forced-colors: active) {
  .state::before {
    border: 1px solid CanvasText;
  }
}
</style>
