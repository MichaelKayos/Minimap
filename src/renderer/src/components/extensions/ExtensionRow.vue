<script setup lang="ts">
/**
 * Eine Erweiterung in der Liste (erweiterungen/06, 07): Schalter mit dem Namen (Q11), Kennung und Version (Kern-
 * Erweiterungen haben die der App und zeigen keine), der Status als Wort (Q11, Q22, Q23, Q7) und, wenn sie welche
 * hat, ihre Einstellungen zum Aufklappen (Q18). Feste Kernteile, nicht vertraute und im abgesicherten Start haben
 * keinen Schalter. Rot ist nur „fehlgeschlagen“ (DESIGN.md: rot ist Fehler).
 */
import { computed, useId } from 'vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { isEnabled, isSwitchable, localized, stateWord, type ExtensionEntry } from '../../extensions/extension-view'
import ExtensionSettingsFields from './ExtensionSettingsFields.vue'

const props = defineProps<{ entry: ExtensionEntry; open: boolean; developer?: boolean }>()
const emit = defineEmits<{
  toggle: [on: boolean]
  setting: [key: string, value: boolean | string | number]
  reload: []
  'update:open': [open: boolean]
}>()

const messages = useMessages()
const t = computed(() => messages.value.extensions)
const statusId = useId()
const settingsId = useId()
const name = computed(() => localized(props.entry.name, currentLanguage()))

/**
 * Der Status als Wort, bei einem Fehlschlag mit seinem Grund. Die Teile um „·“ brechen je für sich um, damit „zu neu
 * für diese Version“ beisammen unter „fehlgeschlagen ·“ steht.
 */
const status = computed(() => stateWord(props.entry.state).split(' · '))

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
  <li class="extension-row" :data-extension="entry.id" :data-state="entry.state.kind">
    <div class="line">
      <label class="who inline-content">
        <input
          v-if="isSwitchable(entry.state)"
          type="checkbox"
          :name="`extension-${entry.id}`"
          :checked="isEnabled(entry.state)"
          :aria-describedby="statusId"
          @change="toggle"
        />
        <span v-else class="no-switch" aria-hidden="true" />
        <span class="names">
          <span class="name" :lang="name.lang">{{ name.text }}</span>
          <span class="meta">{{ entry.version ? `${entry.id} · ${entry.version}` : entry.id }}</span>
        </span>
      </label>
      <span :id="statusId" class="state" :class="{ failed: entry.state.kind === 'failed' }"
        ><template v-for="(part, index) in status" :key="index"
          >{{ index ? ' ' : ''
          }}<span class="state-part">{{ part }}{{ index < status.length - 1 ? ' ·' : '' }}</span></template
        ></span
      >
      <span class="actions">
        <button
          v-if="developer && entry.development"
          type="button"
          class="button quiet"
          :aria-label="t.developer.reloadOf(name.text)"
          @click="emit('reload')"
        >
          {{ t.developer.reload }}
        </button>
        <button
          v-if="entry.settings?.length"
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
    <ExtensionSettingsFields
      v-if="open && entry.settings"
      :id="settingsId"
      :extension-id="entry.id"
      :fields="entry.settings"
      @change="(key, value) => emit('setting', key, value)"
    />
  </li>
</template>

<style scoped>
/* Die Spalten setzt die Liste (SettingsExtensions.vue): So stehen Status und Knöpfe aller Zeilen untereinander. */
.extension-row,
.line {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
}

.extension-row + .extension-row {
  border-top: 1px solid var(--line);
}

.line {
  align-items: center;
  row-gap: 4px;
  min-height: 44px;
  padding: 4px 0;
}

.extension-row > :deep(.extension-settings) {
  grid-column: 1 / -1;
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

.state-part {
  display: inline-block;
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
<style scoped src="./extension-names.css"></style>
