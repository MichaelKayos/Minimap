<script setup lang="ts">
/**
 * Gruppe „Erweiterungen“ der Seite Einstellungen (erweiterungen/06, 07; Teile für 11 bis 13): je Ort ein Abschnitt
 * (Q16), eingebaut mit Schaltern für die optionalen und einer Zeile für die festen Kernteile (Q11), für alle Ordner und
 * aus diesem Ordner mit Vertrauen und dessen Rücknahme (Q7, 11). Im abgesicherten Start steht oben, dass er gilt, mit
 * dem Weg zurück (Q23); der Entwicklermodus (Q25, Q36) unten, nur mit `withDeveloper`. Sind welche fehlgeschlagen,
 * sagt es eine ruhige Summenzeile über der Liste (Abnahme 06). `origins` nennt die Orte mit eigenem Abschnitt (seit
 * dem Lader, erweiterungen/10, alle drei). Die Gruppe hält keinen Stand außer, welche Einstellungen aufgeklappt sind; alles andere meldet sie
 * nach oben.
 */
import { computed, ref, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import {
  awaitingTrust,
  EXTENSION_ORIGINS,
  failedCount,
  ofOrigin,
  type ExtensionEntry,
  type ExtensionOrigin
} from '../../extensions/extension-view'
import ExtensionDeveloper from './ExtensionDeveloper.vue'
import ExtensionRow from './ExtensionRow.vue'

const props = defineProps<{
  entries: readonly ExtensionEntry[]
  /** Die Orte mit eigenem Abschnitt; ohne Angabe alle drei. */
  origins?: readonly ExtensionOrigin[]
  safeMode?: boolean
  /** Zeigt den Abschnitt „Entwicklung“ (Q25, Q36; erweiterungen/13). */
  withDeveloper?: boolean
  developer?: boolean
  developerFolder?: string | undefined
  /** Der Ordner des Fensters liegt im Entwicklungsordner: „Neue Erweiterung…“ (erweiterungen/13). */
  here?: boolean
  /** Aufgeklappt beim Erscheinen, etwa nach einem Sprung zu den Einstellungen einer Erweiterung. */
  initiallyOpen?: string | undefined
}>()
const emit = defineEmits<{
  toggle: [id: string, on: boolean]
  setting: [id: string, key: string, value: boolean | string | number]
  reload: [id: string]
  trust: []
  revokeTrust: []
  restart: []
  'update:developer': [on: boolean]
  chooseFolder: []
  newExtension: [id: string]
}>()

const messages = useMessages()
const t = computed(() => messages.value.extensions)
const headingId = useId()
const opened = ref(new Set(props.initiallyOpen ? [props.initiallyOpen] : []))

function setOpen(id: string, open: boolean): void {
  const next = new Set(opened.value)
  if (open) next.add(id)
  else next.delete(id)
  opened.value = next
}

const failed = computed(() => failedCount(props.entries))
const untrusted = computed(() => awaitingTrust(props.entries).length > 0)
/** Der Knopf im Kopf des Abschnitts „Aus diesem Ordner“ (Ticket 11): Vertrauen erfragen oder zurücknehmen. */
const folderTrust = (origin: ExtensionOrigin, count: number): 'trust' | 'revokeTrust' | undefined => {
  if (origin !== 'folder' || props.safeMode || !count) return undefined
  return untrusted.value ? 'trust' : 'revokeTrust'
}
const TRUST_BUTTONS = {
  trust: { class: 'button', popup: 'dialog', press: () => emit('trust') },
  revokeTrust: { class: 'button quiet', popup: undefined, press: () => emit('revokeTrust') }
} as const
const sections = computed(() =>
  (props.origins ?? EXTENSION_ORIGINS).map((origin) => {
    const entries = ofOrigin(props.entries, origin)
    return { origin, entries, trust: folderTrust(origin, entries.length) }
  })
)
</script>

<template>
  <div class="extensions">
    <p v-if="safeMode" class="safe-mode" role="status">
      <strong>{{ t.safeMode.title }}</strong>
      <button type="button" class="button" @click="emit('restart')">{{ t.safeMode.restart }}</button>
    </p>
    <p v-if="failed" class="summary" role="status">{{ t.failedCount(failed) }}</p>
    <section
      v-for="{ origin, entries: list, trust } in sections"
      :key="origin"
      :data-origin="origin"
      :aria-labelledby="`${headingId}-${origin}`"
    >
      <div class="section-head">
        <h3 :id="`${headingId}-${origin}`">{{ t.origins[origin] }}</h3>
        <button
          v-if="trust"
          type="button"
          :class="TRUST_BUTTONS[trust].class"
          :aria-haspopup="TRUST_BUTTONS[trust].popup"
          @click="TRUST_BUTTONS[trust].press()"
        >
          {{ t[trust] }}
        </button>
      </div>
      <ul v-if="list.length" class="extension-list">
        <ExtensionRow
          v-for="entry in list"
          :key="entry.id"
          :entry="entry"
          :open="opened.has(entry.id)"
          :developer="developer"
          @update:open="(open) => setOpen(entry.id, open)"
          @toggle="(on) => emit('toggle', entry.id, on)"
          @setting="(key, value) => emit('setting', entry.id, key, value)"
          @reload="emit('reload', entry.id)"
        />
      </ul>
      <p v-else class="settings-empty">{{ t.none }}</p>
      <p v-if="origin === 'core'" class="fixed">
        <span class="fixed-label">{{ t.fixed }}</span>
        <span>{{ t.fixedParts.join(' · ') }}</span>
      </p>
    </section>
    <ExtensionDeveloper
      v-if="withDeveloper"
      :developer="developer"
      :developer-folder="developerFolder"
      :here="here"
      @update:developer="(on) => emit('update:developer', on)"
      @choose-folder="emit('chooseFolder')"
      @new-extension="(id) => emit('newExtension', id)"
    />
  </div>
</template>

<style scoped>
/* Schmale Seiten stellen Status und Knöpfe unter den Namen (ExtensionRow.vue). */
.extensions {
  container-type: inline-size;
}

.safe-mode {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  margin: 0 0 8px;
  padding: 8px 12px;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.summary {
  margin: 0 0 4px;
  color: var(--muted);
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 34px;
  margin: 16px 0 4px;
}

/* Der Abstand steht am Kopf; `h3` bringt aus settings.css eigene Ränder mit. */
.section-head h3 {
  margin: 0;
}

.extension-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  column-gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
  border-block: 1px solid var(--line);
}

@container (max-width: 520px) {
  .extension-list {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}

.fixed {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 10px 0 0 24px;
  color: var(--muted);
}

.fixed-label {
  color: var(--text);
  font-weight: 600;
}
</style>
