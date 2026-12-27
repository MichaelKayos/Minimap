<script setup lang="ts">
/**
 * Entwurf (agenten-zugriff/04, Q9, Q10): eine offene Anfrage, leise unten rechts im Fenster der Umgebung, wo auch der
 * Stapel der Hinweise steht (`OperationStack.vue`). Kein Dialog, nimmt keinen Fokus, kein Ton, kein Blinken, kein
 * Countdown. Neben dem Namen stehen Ordner und Zeit des Verbindens, weil der Client seinen Namen selbst nennt.
 * Die Frist gilt für Sehen und Steuern; Ansicht gilt, bis die Identität endet (Spec „Läuft ab“, offen für den Nutzer).
 */
import { computed, ref, useId } from 'vue'
import { clockTime } from '@src/renderer/src/settings/mcp-server-rows'
import { accessTexts } from './texte'
import { TERMS, type AccessRequest, type Term } from './zugriff'

const props = defineProps<{ request: AccessRequest; language: string; count: number }>()
const emit = defineEmits<{ grant: [term: Term]; decline: [] }>()

const t = accessTexts()
const id = useId()
const term = ref<Term>('15m')
const timed = computed(() => props.request.level !== 'view')
</script>

<template>
  <section class="access-request" role="region" tabindex="-1" :aria-labelledby="id" data-access-request>
    <header>
      <h2 :id="id">{{ t.request.title }}</h2>
      <span v-if="count > 1" class="count">{{ t.request.ofCount(1, count) }}</span>
    </header>
    <dl>
      <dt>{{ t.request.caller }}</dt>
      <dd class="caller">{{ request.caller.name }}</dd>
      <dt>{{ t.request.folder }}</dt>
      <dd>{{ request.caller.folder }}</dd>
      <dt>{{ t.request.connected }}</dt>
      <dd>{{ clockTime(request.caller.connectedAt, language, false) }}</dd>
      <dt>{{ t.request.level }}</dt>
      <dd class="level">{{ t.levels[request.level] }}</dd>
      <template v-if="timed">
        <dt>{{ t.request.term }}</dt>
        <dd>
          <div class="segmented" role="group" :aria-label="t.request.term">
            <button
              v-for="one in TERMS"
              :key="one"
              type="button"
              :aria-pressed="term === one"
              @click="term = one"
            >
              {{ t.terms[one] }}
            </button>
          </div>
        </dd>
      </template>
    </dl>
    <div class="actions">
      <button type="button" class="button quiet" @click="emit('decline')">{{ t.request.decline }}</button>
      <button type="button" class="button primary" @click="emit('grant', term)">{{ t.request.grant }}</button>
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

dd.caller,
dd.level {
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

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
