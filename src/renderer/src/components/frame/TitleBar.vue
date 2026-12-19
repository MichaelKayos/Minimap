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
import { computed, defineAsyncComponent, onMounted, onScopeDispose, ref, useTemplateRef } from 'vue'
import type { Environment } from '../../../../shared/environment'
import { altAlone } from '../../terminal/alt-alone'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { useWindowKey } from '../../composables/use-window-key'
import { historyShortcut } from '../../frame/history-keys'
import { rightToggle } from '../../frame/right-draft'
import { useInterviewsStore } from '../../stores/interviews'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { keyLabel } from '../../../../shared/command-keys'
import { commandKeys } from '../../../../shared/commands'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { useDrawerStore } from '../../stores/drawer'
import { useSidebarStore } from '../../stores/sidebar'
import { useViewHistoryStore } from '../../stores/view-history'
import AppIcon from '../ui/AppIcon.vue'
import FolderSwitcher from '../start/FolderSwitcher.vue'
import ProjectSetup from '../setup/ProjectSetup.vue'

defineProps<{ environment?: Environment | undefined }>()

const interviews = useInterviewsStore()
const t = useMessages()
// Erst im Projekt braucht der Zähler die Stores der Sessions und der Erweiterungen.
const TitleAttention = defineAsyncComponent(() => import('./TitleAttention.vue'))
const drawer = useDrawerStore()
const focus = useDocumentFocusStore()
const sidebar = useSidebarStore()
const viewHistory = useViewHistoryStore()
const dialogs = useDialogsStore()
/** Die Lupe: nur der Name und das Kürzel, keine Erklärung (suche/02). */
const searching = computed(() => dialogs.open?.kind === 'app-search')
const searchTitle = computed(() => t.value.search.openTitle(keyLabel(commandKeys(api.host.id, 'app-search'))))
/** Unter macOS steht das Menü in der Menüleiste des Systems, links die Ampel. */
const mac = api.host.id === 'darwin'
/** Zu sehen ist die Seitenleiste als Schublade (schmal) oder als Spalte (breit, nicht eingeklappt). */
const sidebarExpanded = computed(() => !focus.active && (drawer.narrow ? drawer.visible : !sidebar.collapsed))
const drawerOpen = computed(() => drawer.visible || drawer.rightDrawerVisible)
/** Bei geschlossener rechter Leiste mit Entwurf: Wort und Name sagen es (M15, D53). */
const right = computed(() => rightToggle(drawer.rightExpanded, drawer.rightDraft, t.value.sidebar))
/** Die Spalte der Seitenleiste fehlt: Der linke Teil schrumpft auf seine Knöpfe. */
const sidebarClosed = computed(() => focus.active || (!drawer.narrow && sidebar.collapsed))
const menuButton = useTemplateRef('menuButton')
/** Ein Fenster ohne Fokus nimmt seine Titelzeile zurück. */
const active = ref(true)

/** Öffnet das App-Menü als natives Popup unter dem ☰-Knopf. */
function openMenu(): void {
  const box = menuButton.value?.getBoundingClientRect()
  if (!box) return
  api.app.showMenu({
    x: Math.max(0, Math.round(box.left)),
    y: Math.max(0, Math.round(box.bottom))
  })
}

// Der Fokus kehrt nach der Schublade zum Knopf zurück; den Knopf hält die Titelzeile, nicht der Store.
const toggleButton = useTemplateRef('toggleButton')
const rightToggleButton = useTemplateRef('rightToggleButton')
onScopeDispose(drawer.handleFocus(() => toggleButton.value?.focus()))
onScopeDispose(drawer.handleRightFocus(() => rightToggleButton.value?.focus()))

// Alt allein öffnet das Menü, auch mit dem Fokus im Terminal: Dort schickt Alt
// allein nichts an `claude`. Im Erfassen, damit kein Element es vorher schluckt,
// und auch unter einem Overlay (`always`), wie bisher.
const alt = altAlone()
if (!mac) {
  useWindowKey((event) => alt.keydown(event), { capture: true, always: true })
  useWindowKey(
    (event) => {
      if (alt.keyup(event)) openMenu()
    },
    { capture: true, always: true, type: 'keyup' }
  )
}
const cancelAlt = (): void => alt.cancel()
const onFocus = (): void => {
  active.value = true
}
const onBlur = (): void => {
  active.value = false
  alt.cancel()
}

onMounted(() => (active.value = document.hasFocus()))
useDomEvent('window', 'focus', onFocus)
useDomEvent('window', 'blur', onBlur)
if (!mac) {
  useDomEvent('window', 'pointerdown', cancelAlt, { capture: true })
  useDomEvent('window', 'wheel', cancelAlt, { capture: true, passive: true })
}
</script>

<template>
  <header
    class="title-bar"
    :class="{
      inactive: !active,
      mac,
      'in-environment': !!environment,
      'side-closed': sidebarClosed
    }"
  >
    <div class="side">
      <button
        v-if="!mac"
        ref="menuButton"
        type="button"
        class="bar-button"
        :aria-label="t.environment.titleBar.menu"
        :title="t.environment.titleBar.menuTitle"
        aria-haspopup="menu"
        :inert="drawerOpen"
        @click="openMenu"
      >
        <AppIcon name="menu" />
      </button>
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
    </div>
    <div v-if="environment" class="main" :inert="drawerOpen">
      <FolderSwitcher :environment="environment" />
      <TitleAttention />
      <span class="space"></span>
      <!-- Hinweis und Dialog „Projekt einrichten …“ (setup-onboarding/01). -->
      <ProjectSetup :environment-name="environment.name" />
      <button
        type="button"
        class="bar-button"
        data-ideate-global
        :title="t.studio.interview.open"
        :aria-label="t.studio.interview.open"
        :inert="drawerOpen"
        @click="interviews.open()"
      >
        <AppIcon name="chat" />
      </button>
    </div>
    <!-- Die Suche (suche/02): direkt vor der rechten Seitenleiste, auch auf der Startseite. -->
    <button
      type="button"
      class="bar-button app-search-toggle"
      :class="{ alone: !environment }"
      :aria-label="t.search.open"
      :title="searchTitle"
      aria-haspopup="dialog"
      :aria-expanded="searching"
      :inert="drawerOpen"
      @click="dialogs.openAppSearch()"
    >
      <AppIcon name="search" />
    </button>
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
  </header>
</template>

<style scoped>
.title-bar {
  display: flex;
  flex: none;
  box-sizing: border-box;
  height: var(--title-bar-height);
  /*
   * Rechts zeichnet das System die Fensterknöpfe über die Seite
   * (`titleBarOverlay`). Ohne sie, etwa unter macOS, ist der Rand 0.
   */
  padding-right: calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw));
  color: var(--muted);
  background: var(--sidebar);
  user-select: none;
  -webkit-app-region: drag;
}

/* Kein Bedienelement startet ein Ziehen, auch nicht im Hinweis „Projekt einrichten …“. */
.title-bar :deep(:is(button, a, input, select, [tabindex])) {
  -webkit-app-region: no-drag;
}

.side {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  box-sizing: border-box;
  min-width: 0;
  padding-left: 6px;
}

/* Der Umschalter des Ordners folgt gleich auf die Knöpfe, ob die Seitenleiste offen ist oder nicht. */

/* Unter macOS steht links die Ampel. */
.mac .side {
  padding-left: 80px;
}

.bar-button {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 30px;
  padding: 0;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.bar-button:hover:not(:disabled) {
  color: var(--text);
  background: var(--hover);
}

/* Zurück und Vor ohne Ziel: da, aber zurückgenommen. */
.bar-button:disabled {
  opacity: 0.38;
  cursor: default;
}

.main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding-inline: 10px 8px;
}

/* Ohne Ordner fehlt die Mitte, die sie nach rechts schiebt, und die rechte Seitenleiste dahinter. */
.app-search-toggle {
  align-self: center;
}

.app-search-toggle.alone {
  margin-inline: auto 8px;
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

.app-search-toggle[aria-expanded='true'],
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

/* Fenster ohne Fokus: Symbole und Text treten zurück. Die Fensterknöpfe macht das System selbst. */
.inactive,
.inactive :deep(.setup-hint),
.inactive :deep(.setup-hint .button) {
  color: var(--hidden);
}

.inactive .bar-button:hover:not(:disabled) {
  color: var(--muted);
}

/* Schmales Fenster: Schublade statt Seitenleiste, kein Hinweis zum Einrichten. */
@media (max-width: 760px) {
  .main :deep(.setup-hint) {
    display: none;
  }
}
</style>
