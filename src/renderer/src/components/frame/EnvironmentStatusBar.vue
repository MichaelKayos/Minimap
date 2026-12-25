<script setup lang="ts">
/**
 * Die Fußzeile einer Umgebung (EnvironmentView.vue): Pfad des Ordners, an einer Sandbox ihr Chip, dahinter die Wörter
 * der Erweiterungen (erweiterungen/05), zuerst der Eintrag der festen Erweiterung Git mit Branch und Zustand des
 * Checkouts (architecture/130, `GitStatusToggle.vue`), und im abgesicherten Start das leise Wort „ohne Erweiterungen“
 * (erweiterungen/12, Abnahme 06); hier hört das Fenster auch, wenn der Kern eine abschaltet.
 * Dazwischen die Kontingente der Anbieter (`ProviderQuota.vue`) und, wer per Agenten-API mitliest, sieht oder steuert
 * (`AccessStatus.vue`, agenten-zugriff/17). Davor die Statuswörter der Nutzer-Erweiterungen
 * (erweiterungen/28): höchstens eins je Erweiterung, ohne eigene Farbe, mit `lang` der Sprache, in der es steht; der
 * Knopf führt nur zur Liste der Erweiterungen (Q13). Gelesen nur aus dem Store, kein Wort lädt ein Bündel.
 */
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useUserExtensionsStore } from '../../stores/user-extensions'
import AppIcon from '../ui/AppIcon.vue'
import SandboxChip from '../ui/SandboxChip.vue'
import ProviderQuota from './ProviderQuota.vue'
import AccessStatus from '../agent-access/AccessStatus.vue'

defineProps<{ path: string; sandbox?: boolean | undefined }>()

const t = useMessages()
const slots = usePluginSlotsStore()
const users = useUserExtensionsStore()
const actions = useSidebarActions()
const words = computed(() => users.statusWords(currentLanguage()))
let releaseDisabled: (() => void) | undefined

onMounted(() => {
  releaseDisabled = users.listen()
  void users.loadMode()
  // Die Liste beim Öffnen der Umgebung: Inhaltsarten und Fähigkeiten der Nutzer-Erweiterungen stehen dann schon da,
  // ihr Code lädt erst beim ersten Gebrauch (erweiterungen/24).
  void users.load()
})
onBeforeUnmount(() => {
  releaseDisabled?.()
})
</script>

<template>
  <footer class="statusbar">
    <AppIcon name="folder" /> <span class="path" :title="path">{{ path }}</span>
    <SandboxChip v-if="sandbox" />
    <component :is="item" v-for="(item, index) in slots.statusItems" :key="index" />
    <button
      v-for="word in words"
      :key="word.id"
      type="button"
      class="status-word"
      :lang="word.lang"
      :title="t.extensions.statusWordLabel(word.name)"
      :data-status-word="word.id"
      @click="actions.settings('extensions')"
    >
      {{ word.text }}
    </button>
    <ProviderQuota />
    <AccessStatus />
    <span v-if="users.safeMode" class="safe-mode" data-safe-mode>{{ t.extensions.safeMode.word }}</span>
  </footer>
</template>

<style scoped>
.statusbar {
  grid-area: status;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 15px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.statusbar span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Statuswort einer Nutzer-Erweiterung (erweiterungen/28): ein leiser Knopf ohne eigene Farbe. */
.statusbar > .status-word {
  flex: none;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

/*
 * Wird es eng, kürzt sich zuerst der Pfad: Den Ordner nennt auch die Titelzeile, die Wörter rechts (wer zugreift,
 * Branch) stehen nur hier (agenten-zugriff/17, Live-Prüfung bei 1030 px). Ganz steht er im Tooltip.
 */
.statusbar > .path {
  flex: 0 100000 auto;
  min-width: 4ch;
}

/* Abgesicherter Start (erweiterungen/12): ein leises Wort, nie gekürzt, ohne eigene Farbe. */
.statusbar > .safe-mode {
  flex: none;
  margin-inline-start: 10px;
}

.statusbar .ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
}
</style>
