<script setup lang="ts">
/**
 * Segment-Auswahl zwischen den Terminal-Anbietern („Claude“ / „Gemini“) mit
 * Verfügbarkeitsstatus als Wort und optionalem Hinweis bei fehlender Anmeldung
 * oder Installation (gemini-integration/05).
 */
import { computed } from 'vue'
import { AGENT_PROVIDER_IDS, type AgentProviderId, type ProviderCheckState } from '../../../../shared/agent-provider'
import { useMessages } from '../../composables/use-i18n'
import { isProviderBlocked, providerAvailability } from '../../sessions/new-session-form'
import { providerShortName } from '../../sessions/session-identity'
import { useStartupStore } from '../../stores/startup'
import ProviderBadge from './ProviderBadge.vue'

const props = defineProps<{
  disabled?: boolean
  /** Kompakt ohne Hinweiszeile (für „Projekt einrichten“). */
  compact?: boolean
}>()
const selected = defineModel<AgentProviderId>({ required: true })

const t = useMessages()
const startup = useStartupStore()

const items = computed(() =>
  AGENT_PROVIDER_IDS.map((id) => {
    const state = providerAvailability(id, startup.providerState(id), startup.sessionBlock)
    return {
      id,
      name: providerShortName(id, t.value.providerSettings),
      state,
      stateWord: state ? t.value.sessionDialogs.newSession.providerStates[state] : undefined,
      blocked: isProviderBlocked(state)
    }
  })
)

const selectedHint = computed(() => {
  if (props.compact) return undefined
  const active = items.value.find((item) => item.id === selected.value)
  if (!active || (active.state !== 'signed-out' && active.state !== 'unavailable')) return undefined
  return t.value.sessionDialogs.newSession.providerHints[active.id][active.state]
})

function dotClass(state: ProviderCheckState | undefined): string {
  if (state === 'ready') return 'ready'
  if (state === 'checking') return 'checking'
  return 'blocked'
}
</script>

<template>
  <div class="provider-picker" :class="{ compact }">
    <span class="caption">{{ t.sessionDialogs.newSession.provider }}</span>
    <div class="provider-segment" role="group" :aria-label="t.sessionDialogs.newSession.provider">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        class="provider-option"
        :class="{ active: selected === item.id, unavailable: item.blocked }"
        :data-provider="item.id"
        :aria-pressed="selected === item.id"
        :disabled="disabled"
        @click="selected = item.id"
      >
        <span class="option-body">
          <span class="option-main">
            <ProviderBadge :provider-id="item.id" compact />
            <span>{{ item.name }}</span>
          </span>
          <span v-if="item.stateWord" class="option-state">{{ item.stateWord }}</span>
        </span>
        <span v-if="item.state" class="state-dot" :class="dotClass(item.state)" aria-hidden="true"></span>
      </button>
    </div>
    <p v-if="selectedHint" class="provider-hint" role="status">{{ selectedHint }}</p>
  </div>
</template>

<style scoped>
.provider-picker {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.provider-segment {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.provider-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  background: var(--inset);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.compact .provider-option {
  padding: 5px 8px;
}

.provider-option:hover:not(:disabled) {
  border-color: var(--line-hover);
  background: var(--hover);
}

.provider-option.active {
  background: var(--selected);
  border-color: var(--line-accent);
}

.provider-option.unavailable {
  opacity: 0.72;
}

.option-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.option-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-m);
  font-weight: 550;
}

.option-state {
  font-size: var(--text-s);
  color: var(--muted);
}

.state-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  flex-shrink: 0;
  background: var(--hidden);
}

.state-dot.ready {
  background: var(--green);
}

.state-dot.blocked {
  background: var(--amber);
}

.provider-hint {
  margin: 0;
  padding: 7px 10px;
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
  background: var(--amber-bg);
  color: var(--amber);
  font-size: var(--text-s);
}
</style>
