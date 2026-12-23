<script setup lang="ts">
/**
 * Die Titelzeile jedes Fensters (app-rahmen/28, ADR 0012), über jeder Ansicht:
 * Laden, Startup-Hinweis, Startseite und Umgebung. Sie ersetzt Titelleiste und
 * Menüleiste des Systems und die frühere Kopfzeile der Umgebung.
 *
 * - Links ☰ für das App-Menü (nicht unter macOS; dort beginnt die Zeile rechts
 *   der Ampel) und in einer Umgebung der Knopf der Seitenleiste, in jeder Breite:
 *   im breiten Fenster klappt er sie ein und aus (app-rahmen/31), im schmalen
 *   öffnet er die Schublade.
 * - In einer Umgebung über dem Arbeitsbereich der Umschalter des Ordners
 *   (`FolderSwitcher.vue`: Logo, Ordner, Branch), rechts
 *   „Projekt einrichten …“, dann die Lupe der Suche (auch auf der Startseite) und der
 *   Knopf der rechten Seitenleiste. Rechts davon zeichnet das System
 *   die Fensterknöpfe (`titleBarOverlay`); die Zeile lässt ihnen Platz.
 * - Freie Stellen sind Ziehfläche, Bedienelemente nicht.
 *
 * Solange die Schublade offen ist, ist alles außer ihrem Knopf `inert`.
 */
import { computed, defineAsyncComponent, onScopeDispose, useTemplateRef } from 'vue'
import type { Environment } from '../../../../shared/environment'
import { api } from '../../app/api'
import { historyShortcut } from '../../frame/history-keys'
import { rightToggle } from '../../frame/right-draft'
import { useMessages } from '../../composables/use-i18n'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { useDrawerStore } from '../../stores/drawer'
import { useSidebarStore } from '../../stores/sidebar'
import { useViewHistoryStore } from '../../stores/view-history'
import AppIcon from '../ui/AppIcon.vue'
import ProjectSetup from '../setup/ProjectSetup.vue'
import TitleBarShell from './TitleBarShell.vue'
defineProps<{ environment?: Environment | undefined }>()

const t = useMessages()
// Der Ordnerumschalter wird wie der Zähler erst in einer geöffneten Umgebung gebraucht.
const FolderSwitcher = defineAsyncComponent(() => import('../start/FolderSwitcher.vue'))
// Erst im Projekt braucht der Zähler die Stores der Sessions und der Erweiterungen.
const RemoteControl = defineAsyncComponent(() => import('../sessions/RemoteControl.vue'))
const TitleAttention = defineAsyncComponent(() => import('./TitleAttention.vue'))
const drawer = useDrawerStore()
const focus = useDocumentFocusStore()
const sidebar = useSidebarStore()
const viewHistory = useViewHistoryStore()
/** Zu sehen ist die Seitenleiste als Schublade (schmal) oder als Spalte (breit, nicht eingeklappt). */
const sidebarExpanded = computed(() => !focus.active && (drawer.narrow ? drawer.visible : !sidebar.collapsed))
const drawerOpen = computed(() => drawer.visible || drawer.rightDrawerVisible)
/** Bei geschlossener rechter Leiste mit Entwurf: Wort und Name sagen es (M15, D53). */
const right = computed(() => rightToggle(drawer.rightExpanded, drawer.rightDraft, t.value.sidebar))
/** Die Spalte der Seitenleiste fehlt: Der linke Teil schrumpft auf seine Knöpfe. */
const sidebarClosed = computed(() => focus.active || (!drawer.narrow && sidebar.collapsed))
// Der Fokus kehrt nach der Schublade zum Knopf zurück; den Knopf hält die Titelzeile, nicht der Store.
const toggleButton = useTemplateRef('toggleButton')
const rightToggleButton = useTemplateRef('rightToggleButton')
onScopeDispose(drawer.handleFocus(() => toggleButton.value?.focus()))
onScopeDispose(drawer.handleRightFocus(() => rightToggleButton.value?.focus()))
</script>
<template>
  <TitleBarShell :environment="environment" :drawer-open="drawerOpen" :sidebar-closed="sidebarClosed">
    <template #side>
      <button
        v-if="environment"
        ref="toggleButton"
        type="button"
        class="bar-button sidebar-toggle"
        :aria-label="t.sidebar.label"
        aria-controls="environment-explorer"
        :aria-expanded="sidebarExpanded"
        :inert="drawer.rightDrawerVisible"
        @click="drawer.toggle()"
      >
        <AppIcon name="panel" />
      </button>
      <!-- Zurück und Vor zwischen den zuletzt gezeigten Ansichten (app-rahmen/30). -->
      <button
        v-if="environment"
        type="button"
        class="bar-button history-back"
        :aria-label="t.environment.titleBar.back"
        :title="t.environment.titleBar.backTitle(historyShortcut(api.host, 'back'))"
        :disabled="!viewHistory.hasBack"
        :inert="drawerOpen"
        @click="viewHistory.back()"
      >
        <AppIcon name="back" />
      </button>
      <button
        v-if="environment"
        type="button"
        class="bar-button history-forward"
        :aria-label="t.environment.titleBar.forward"
        :title="t.environment.titleBar.forwardTitle(historyShortcut(api.host, 'forward'))"
        :disabled="!viewHistory.hasForward"
        :inert="drawerOpen"
        @click="viewHistory.forward()"
      >
        <AppIcon name="arrow" />
      </button>
    </template>
    <div v-if="environment" class="main" :inert="drawerOpen">
      <FolderSwitcher :environment="environment" />
      <TitleAttention />
      <span class="space"></span>
      <!-- Hinweis und Dialog „Projekt einrichten …“ (setup-onboarding/01). -->
      <ProjectSetup :environment-name="environment.name" />
    </div>
    <template #end>
      <RemoteControl :inert="drawerOpen" />
      <button
        v-if="environment"
        ref="rightToggleButton"
        type="button"
        class="bar-button right-sidebar-toggle"
        :class="{ 'has-draft': right.word }"
        :aria-label="right.label"
        :title="right.label"
        aria-controls="environment-right-sidebar"
        :aria-expanded="drawer.rightExpanded"
        :inert="drawer.visible"
        @click="drawer.toggleRight()"
      >
        <AppIcon name="panel" />
        <span v-if="right.word" class="draft-word">{{ right.word }}</span>
      </button>
    </template>
  </TitleBarShell>
</template>
<style scoped>
.main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding-inline: 10px 8px;
}
.right-sidebar-toggle {
  align-self: center;
  margin-inline-end: 8px;
}

.right-sidebar-toggle .ui-icon {
  transform: scaleX(-1);
}

/* Mit Entwurf in der geschlossenen Leiste: Symbol und Wort (D53). */
.right-sidebar-toggle.has-draft {
  grid-auto-flow: column;
  gap: 4px;
  width: auto;
  padding-inline: 6px 8px;
  color: var(--text);
  font-size: var(--text-s);
}

.right-sidebar-toggle[aria-expanded='true'] {
  background: var(--hover);
}

.space {
  flex: 1;
  align-self: stretch;
  min-width: 16px;
}

.main :deep(.setup-hint .button) {
  min-height: 28px;
  padding-block: 0;
}

/* Schmales Fenster: Schublade statt Seitenleiste, kein Hinweis zum Einrichten. */
@media (max-width: 760px) {
  .main :deep(.setup-hint) {
    display: none;
  }
}
</style>
