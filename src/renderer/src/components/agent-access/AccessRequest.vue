<script setup lang="ts">
/**
 * Eine offene Anfrage, leise unten rechts im Stapel des Fensters (agenten-zugriff/17, Q9, Q10, Clickdummy 04): kein
 * Dialog, nimmt keinen Fokus, kein Ton, kein Blinken, kein Countdown. Neben dem Namen stehen Ordner und Zeit der
 * Anfrage, weil ein Client seinen Namen selbst nennt. Die erbetene Stufe ist vorgewählt, eine niedrigere geht auch
 * (Abnahme); die Frist (Vorgabe 15 Minuten) gilt nur für Sehen und Steuern. Eine neue Anfrage bekommt eine neue
 * Karte (`key` in `AccessRequests.vue`).
 */
import { computed, ref, useId } from 'vue'
import { DEFAULT_ACCESS_DURATION, type AccessDuration, type GrantLevel } from '../../../../shared/agent-api/access'
import type { WindowRequest } from '../../../../shared/agent-api/access-overview'
import { offeredLevels, offeredTerms } from '../../agent-access/access-view'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { clockTime } from '../../settings/mcp-server-rows'

const props = defineProps<{ request: WindowRequest; folder: string; count: number; failure?: string | undefined }>()
const emit = defineEmits<{ grant: [level: GrantLevel, duration: AccessDuration]; decline: [] }>()

const t = useMessages()
const id = useId()
const level = ref<GrantLevel>(props.request.level)
const term = ref<AccessDuration>(DEFAULT_ACCESS_DURATION)
const levels = computed(() => offeredLevels(props.request.level, props.request.holder.kind))
const terms = computed(() => offeredTerms(level.value))
/**
 * Die Zeile der Frist steht, sobald die erbetene Stufe eine hat; bei „Ansicht“ bleibt ihr Platz leer, damit die Stufen
 * beim Umschalten nicht springen (die Karte wächst von unten).
 */
const termRow = computed(() => offeredTerms(props.request.level))
const since = computed(() => clockTime(props.request.since, currentLocale(), false))
</script>

<template>
  <section class="access-request" role="region" tabindex="-1" :aria-labelledby="id" data-access-request>
    <header>
      <h2 :id="id">{{ t.agentAccess.request.title }}</h2>
      <span v-if="count > 1" class="count">{{ t.agentAccess.request.ofCount(1, count) }}</span>
    </header>
    <dl>
      <dt>{{ t.agentAccess.request.caller }}</dt>
      <dd class="caller">{{ request.name }}</dd>
      <dt>{{ t.agentAccess.request.folder }}</dt>
      <dd>{{ folder }}</dd>
      <dt>{{ t.agentAccess.request.requested }}</dt>
      <dd>{{ since }}</dd>
      <dt>{{ t.agentAccess.request.level }}</dt>
      <dd>
        <span v-if="levels.length === 1" class="level">{{ t.agentAccess.levels[request.level] }}</span>
        <div v-else class="segmented" role="group" :aria-label="t.agentAccess.request.level" data-access-levels>
          <button v-for="one in levels" :key="one" type="button" :aria-pressed="level === one" @click="level = one">
            {{ t.agentAccess.levels[one] }}
          </button>
        </div>
      </dd>
      <template v-if="termRow.length">
        <dt :class="{ hidden: !terms.length }">{{ t.agentAccess.request.term }}</dt>
        <dd :class="{ hidden: !terms.length }">
          <div class="segmented" role="group" :aria-label="t.agentAccess.request.term" data-access-terms>
            <button v-for="one in termRow" :key="one" type="button" :aria-pressed="term === one" @click="term = one">
              {{ t.agentAccess.terms[one] }}
            </button>
          </div>
        </dd>
      </template>
    </dl>
    <p v-if="failure" class="failure" role="status">{{ failure }}</p>
    <div class="actions">
      <button type="button" class="button quiet" @click="emit('decline')">{{ t.agentAccess.request.decline }}</button>
      <button type="button" class="button primary" @click="emit('grant', level, term)">
        {{ t.agentAccess.request.grant }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.access-request {
  display: grid;
  gap: 10px;
  padding: 12px 14px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  pointer-events: auto;
}

header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.count {
  color: var(--muted);
  font-size: var(--text-s);
}

h2 {
  margin: 0;
  color: var(--text);
  font-size: var(--text-m);
  font-weight: 600;
}

dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 14px;
  align-items: center;
  margin: 0;
}

dt {
  color: var(--muted);
}

dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.hidden {
  visibility: hidden;
}

dd.caller,
.level {
  font-weight: 600;
}

.segmented {
  display: inline-flex;
  flex-wrap: wrap;
}

.segmented > button {
  min-height: 24px;
  font-size: var(--text-s);
}

.failure {
  margin: 0;
  color: var(--text);
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
