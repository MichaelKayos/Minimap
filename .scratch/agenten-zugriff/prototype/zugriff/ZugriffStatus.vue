<script setup lang="ts">
/**
 * Entwurf (agenten-zugriff/04, Spec „Sichtbar und widerrufbar“): das Wort in der Statusleiste
 * (`EnvironmentStatusBar.vue`), wer gerade liest, sieht oder steuert, mit „+n“ für weitere. Ohne Farbe: Amber und
 * Blau meinen die Status der Sessions (DESIGN.md). Ein Klick öffnet die Liste mit „Beenden“, wie das Feld der
 * Kontingente (`ProviderQuota.vue`, `popover`). Offene Anfragen stehen als eigenes Wort davor; ein Klick darauf
 * bringt die Anfrage in den Fokus. Ohne Zugriff und ohne Anfrage steht nichts da.
 */
import { computed, useId } from 'vue'
import { accessTexts } from './texte'
import ZugriffListe from './ZugriffListe.vue'
import { byWeight, type AccessRequest, type Grant } from './zugriff'

const props = defineProps<{ grants: readonly Grant[]; requests: readonly AccessRequest[]; now: number }>()
const emit = defineEmits<{ end: [grant: Grant]; endAll: []; settings: []; showRequest: [] }>()

const t = accessTexts()
const id = useId()
const word = computed(() => {
  const [first, ...rest] = byWeight(props.grants)
  if (!first) return undefined
  return { text: t.doing[first.level](first.caller.name), more: rest.length ? t.more(rest.length) : '' }
})
const asking = computed(() => {
  const [first] = props.requests
  if (!first) return undefined
  return props.requests.length === 1 ? t.asking(first.caller.name) : t.askingMany(props.requests.length)
})
const label = computed(() => [t.list.title, word.value?.text, word.value?.more].filter(Boolean).join(' · '))

function settings(): void {
  document.getElementById(id)?.hidePopover()
  emit('settings')
}
</script>

<template>
  <div v-if="word || asking" class="access-status" data-access-status>
    <button v-if="asking" type="button" class="asking" :title="asking" @click="emit('showRequest')">
      <span class="text">{{ asking }}</span>
    </button>
    <template v-if="word">
      <button type="button" class="word" :popovertarget="id" :aria-label="label">
        <span class="text">{{ word.text }}</span><span v-if="word.more" class="more">{{ word.more }}</span>
      </button>
      <section :id="id" popover="auto" :aria-label="t.list.title" class="access-popover">
        <header>
          <span>{{ t.list.title }}</span>
          <button type="button" class="button quiet small" @click="emit('endAll')">{{ t.list.endAll }}</button>
        </header>
        <ZugriffListe :grants="grants" :now="now" @end="(grant) => emit('end', grant)" />
        <footer>
          <button type="button" class="button quiet small" @click="settings">{{ t.list.settings }}</button>
        </footer>
      </section>
    </template>
  </div>
</template>

<style scoped>
.access-status {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding-left: 6px;
  border-inline-start: 1px solid var(--line);
}

.access-status > button {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 280px;
  height: 24px;
  padding: 0 6px;
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.access-status > button:hover {
  color: var(--text);
  background: var(--hover);
}

.access-status > .asking {
  color: var(--text);
}

.access-status .text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.access-status .more {
  flex: none;
}

/* Wie das Feld der Kontingente, ohne Schatten (DESIGN.md): Ton und Linie trennen. */
.access-popover {
  position: fixed;
  inset: auto 12px 34px auto;
  width: min(360px, calc(100vw - 24px));
  max-height: calc(100vh - 54px);
  box-sizing: border-box;
  margin: 0;
  padding: 10px 14px 10px;
  overflow: auto;
  color: var(--text);
  font-size: var(--text-m);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.access-popover header,
.access-popover footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.access-popover header {
  padding-bottom: 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  border-bottom: 1px solid var(--line);
}

.access-popover footer {
  justify-content: flex-end;
  padding-top: 6px;
  border-top: 1px solid var(--line);
}
</style>
