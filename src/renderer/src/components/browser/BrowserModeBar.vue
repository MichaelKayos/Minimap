<script setup lang="ts">
/**
 * Die Modusleiste (design-studio/09): Durchsuchen, Elemente oder Bereich markieren.
 * Im Markiermodus stehen die Auswahl als Wort, der Tastaturweg und
 * „Kommentar hinzufügen“ daneben, nur auf einem Tab mit Prototyp (Tickets 13–15,
 * Clickdummy C02–C04). Rechts
 * „Neue Version verfügbar“, wenn die Datei während eines Entwurfs gespeichert wurde (design-studio/11).
 * Mit Dev-Browser (agent-driven-interactions/63) die Fassung im Prüftab und „Übernehmen“ mit Rückfrage.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useBrowserTabsStore, type BrowserMode } from '../../stores/browser-tabs'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import AreaDialog from './AreaDialog.vue'
import ElementListDialog from './ElementListDialog.vue'

const store = useBrowserTabsStore()
const marking = useBrowserMarkingStore()
const slots = usePluginSlotsStore()
const t = useMessages()
const props = defineProps<{ action?: string; secondary?: boolean }>()
const modes: BrowserMode[] = ['browse', 'elements', 'area']
const listOpen = ref(false)
const areaOpen = ref(false)

/** Die neue geprüfte Fassung des Prototyps dieses Tabs, die er noch nicht zeigt. */
const prototypeId = computed(() => store.active?.prototypeId)
const candidate = computed(() => (prototypeId.value ? slots.studioFrame?.devVersion(prototypeId.value) : undefined))

/** Was markiert ist, als Wort; ein Problem geht vor. */
const context = computed(() => {
  const words = t.value.browser.marking
  if (marking.problem) return words[marking.problem]
  if (store.mode === 'area') return marking.area ? words.area(marking.area.width, marking.area.height) : words.noArea
  return marking.targets.length > 0 ? words.chosen(marking.targets.length) : words.noTarget
})
</script>

<template>
  <div class="modebar">
    <div class="modes segmented" role="group" :aria-label="t.browser.modes">
      <button
        v-for="mode in modes"
        :key="mode"
        type="button"
        :aria-pressed="store.mode === mode"
        :disabled="!store.active?.source"
        @click="store.setMode(mode)"
      >
        {{ t.browser.mode[mode] }}
      </button>
    </div>
    <template v-if="store.mode !== 'browse'">
      <span class="context" :class="{ problem: marking.problem }" data-marking-context>{{ context }}</span>
      <div class="marking-actions">
        <button
          v-if="store.mode === 'elements'"
          type="button"
          class="button"
          :disabled="!marking.page"
          @click="listOpen = true"
        >
          {{ t.browser.marking.elementList }}
        </button>
        <button
          v-if="store.mode === 'area'"
          type="button"
          class="button"
          :disabled="!marking.page"
          @click="areaOpen = true"
        >
          {{ t.browser.marking.areaInput }}
        </button>
        <button
          type="button"
          class="button"
          :class="{ primary: !props.secondary }"
          :disabled="!marking.hasSelection || !store.active?.prototypeId"
          @click="marking.requestComment()"
        >
          {{ props.action ?? t.browser.marking.addComment }}
        </button>
      </div>
    </template>
    <ElementListDialog :action="props.action" v-if="listOpen" @close="listOpen = false" />
    <AreaDialog v-if="areaOpen" @close="areaOpen = false" />
    <component
      v-if="store.active?.newVersion && candidate && prototypeId && slots.panes.devVersionOffer"
      :is="slots.panes.devVersionOffer"
      :prototype-id="prototypeId"
      :version="candidate"
    />
    <div v-else-if="store.active?.newVersion" class="new-version" role="status">
      <span class="word">{{ t.browser.newVersion }}</span>
      <button type="button" class="button" @click="store.reload()">{{ t.browser.reload }}</button>
    </div>
  </div>
</template>

<style scoped>
.modebar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-height: 42px;
  padding: 5px 8px;
  background: var(--base);
  border-bottom: 1px solid var(--line);
}

.modes button {
  min-height: 26px;
  padding: 0 10px;
  font-size: var(--text-m);
  white-space: nowrap;
}

.context {
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

/* Ein Fehler beim Markieren ist rot mit Wort; Amber bleibt dem Status *braucht dich* (DESIGN.md, Clickdummy `.w-missing`). */
.context.problem {
  color: var(--red);
  font-weight: 600;
}

.marking-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.marking-actions .button,
.new-version .button {
  min-height: 30px;
  padding: 3px 10px;
  font-size: var(--text-m);
}

/* Ein Hinweis, kein Status: Wort in Textfarbe (N7). */
.new-version {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  font-size: var(--text-m);
}

.new-version .word {
  font-weight: 600;
}
</style>
