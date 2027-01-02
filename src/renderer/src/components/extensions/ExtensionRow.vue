<script setup lang="ts">
/**
 * Eine Erweiterung in der Liste (erweiterungen/06, 07): Schalter mit dem Namen (Q11), Kennung und Version (Kern-
 * Erweiterungen haben die der App und zeigen keine), der Status als Wort (Q11, Q22, Q23, Q7) und, wenn sie welche
 * hat, ihre Einstellungen zum Aufklappen (Q18). Feste Kernteile, nicht vertraute und im abgesicherten Start haben
 * keinen Schalter. Rot ist nur „fehlgeschlagen“ (DESIGN.md: rot ist Fehler). Unter den Feldern steht ihr eigener
 * Abschnitt (erweiterungen/29, Behälter `settingsSections`), für Kern und Nutzer gleich; er hängt sich erst beim
 * Aufklappen ein, bei einer Nutzer-Erweiterung lädt ihr Bündel dann. Läuft sie nicht, hat dieses Fenster ihren Code
 * aber geladen, sagt es eine Zeile mit dem Knopf zum Neuladen (erweiterungen/96, E273).
 */
import { computed, useId } from 'vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { hasSwitch, isEnabled, localized, stateWord, type ExtensionEntry } from '../../extensions/extension-view'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import StatusParts from '../ui/StatusParts.vue'
import ExtensionSettingsFields from './ExtensionSettingsFields.vue'

const props = defineProps<{ entry: ExtensionEntry; open: boolean }>()
const emit = defineEmits<{
  toggle: [on: boolean]
  setting: [key: string, value: boolean | string | number]
  reload: []
  reloadWindow: []
  'update:open': [open: boolean]
}>()

const messages = useMessages()
const t = computed(() => messages.value.extensions)
const statusId = useId()
const settingsId = useId()
const slots = usePluginSlotsStore()
/** Der eigene Abschnitt, solange die Erweiterung läuft. */
const section = computed(() => slots.settingsSections[props.entry.id])
/** Der Knopf „Einstellungen“: mit Feldern, mit angekündigtem oder mit laufendem Abschnitt. */
const openable = computed(() => !!props.entry.settings?.length || !!props.entry.section || !!section.value)
const name = computed(() => localized(props.entry.name, currentLanguage()))
/**
 * Kennung, Version, wenn sie in Workflows eingreift das Wort dafür (architecture/136), und je Kürzel, das nicht gilt,
 * ein Wort (erweiterungen/28).
 */
const meta = computed(() =>
  [
    props.entry.instance ?? props.entry.id,
    props.entry.version,
    props.entry.intercepts && t.value.intercepts,
    ...(props.entry.keysTaken ?? []).map((keys) => t.value.keyTaken(keys))
  ]
    .filter(Boolean)
    .join(' · ')
)

/**
 * Der Status als Wort, bei einem Fehlschlag mit seinem Grund. Die Teile um „·“ brechen je für sich um, damit „zu neu
 * für diese Version“ beisammen unter „fehlgeschlagen ·“ steht.
 */
const status = computed(() => [
  ...stateWord(props.entry.state).split(' · '),
  ...(props.entry.mainState ? [t.value.mainState(t.value.state[props.entry.mainState])] : []),
  ...(props.entry.rendererState ? [t.value.rendererState(t.value.state[props.entry.rendererState])] : []),
  // Endungen, die eine frühere schon zeigt (erweiterungen/24): ein weiterer Teil, der Zustand bleibt.
  ...(props.entry.endingsTaken ? [t.value.endingsTaken(props.entry.endingsTaken.join(', '))] : [])
])

/**
 * Der Schalter zeigt, was gilt, nicht den Klick: Ändert sich der Zustand, folgt er ihm; bleibt er (etwa nach
 * „Abbrechen“ in der Rückfrage zu ungespeicherten Feldern), springt er zurück (erweiterungen/08).
 */
function toggle(event: Event): void {
  const box = event.target as HTMLInputElement
  emit('toggle', box.checked)
  box.checked = isEnabled(props.entry.state)
}
</script>

<template>
  <li class="extension-row switch-row" :data-extension="entry.id" :data-state="entry.state.kind">
    <div class="line switch-line">
      <label class="who inline-content">
        <input
          v-if="hasSwitch(entry)"
          type="checkbox"
          :name="`extension-${entry.id}`"
          :checked="isEnabled(entry.state)"
          :aria-describedby="statusId"
          @change="toggle"
        />
        <span v-else class="no-switch" aria-hidden="true" />
        <span class="names">
          <span class="name" :lang="name.lang">{{ name.text }}</span>
          <span class="meta">{{ meta }}</span>
        </span>
      </label>
      <span :id="statusId" class="state" :class="{ failed: entry.state.kind === 'failed' }"
        ><StatusParts :parts="status"
      /></span>
      <span class="actions">
        <button
          v-if="entry.development"
          type="button"
          class="button quiet"
          :aria-label="t.developer.reloadOf(name.text)"
          @click="emit('reload')"
        >
          {{ t.developer.reload }}
        </button>
        <button
          v-if="openable"
          type="button"
          class="button quiet"
          :aria-expanded="open"
          :aria-controls="settingsId"
          :aria-label="t.settingsOf(name.text)"
          @click="emit('update:open', !open)"
        >
          {{ t.settings }}
        </button>
      </span>
    </div>
    <p v-if="entry.codeStays" class="code-stays" role="status">
      <span>{{ t.codeStays }}</span>
      <button type="button" class="button" @click="emit('reloadWindow')">{{ t.reloadWindow }}</button>
    </p>
    <div v-if="open && openable" :id="settingsId" class="extension-settings-block">
      <ExtensionSettingsFields
        v-if="entry.settings"
        :extension-id="entry.id"
        :fields="entry.settings"
        @change="(key, value) => emit('setting', key, value)"
      />
      <component :is="section" v-if="section" class="extension-section" />
    </div>
  </li>
</template>

<style scoped>
/* Zeile und Spalten setzt `switch-list` in settings-page.css: So stehen Status und Knöpfe aller Zeilen untereinander. */
.extension-settings-block {
  grid-column: 1 / -1;
}

/* Unter dem Namen, wie die Einstellungen; der Knopf bricht schmal darunter um. */
.code-stays {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  align-items: center;
  gap: 4px 12px;
  margin: 0;
  padding: 0 0 6px 24px;
  color: var(--muted);
}

/* Name und Schalter nebeneinander: `.inline-content` (utilities.css). */
/* Wo der Schalter fehlt, bleibt sein Platz: Die Namen stehen auf einer Kante. */
.who input {
  margin: 0;
}

.no-switch {
  flex-shrink: 0;
  width: 14px;
}

/* Ein langer Name einer Abhängigkeit bricht um, statt den Namen der Erweiterung zu verdrängen. */
.state {
  max-width: 28ch;
  color: var(--muted);
  text-align: right;
  overflow-wrap: anywhere;
}

.state.failed {
  color: var(--red);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

/* Schmal: die Knöpfe unter den Namen (die Liste hat dann zwei Spalten). */
@container (max-width: 520px) {
  .actions {
    grid-column: 1 / -1;
    justify-content: flex-start;
    padding-left: 24px;
  }

  .actions:empty {
    display: none;
  }
}
</style>
<style scoped src="../ui/item-names.css"></style>
