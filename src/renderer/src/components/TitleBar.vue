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
 *   „Projekt einrichten …“ und „Datei suchen“. Rechts davon zeichnet das System
 *   die Fensterknöpfe (`titleBarOverlay`); die Zeile lässt ihnen Platz.
 * - Freie Stellen sind Ziehfläche, Bedienelemente nicht.
 *
 * Solange die Schublade offen ist, ist alles außer ihrem Knopf `inert`.
 */
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import type { Environment } from '../../../shared/environment'
import { altAlone } from '../alt-alone'
import { api } from '../app/api'
import { appShortcut } from '../app/shortcut'
import { historyShortcut } from '../history-keys'
import { useMessages } from '../i18n'
import { useDrawerStore } from '../stores/drawer'
import { useSidebarStore } from '../stores/sidebar'
import { useTerminalsStore } from '../stores/terminals'
import { useViewHistoryStore } from '../stores/view-history'
import AppIcon from './AppIcon.vue'
import FolderSwitcher from './FolderSwitcher.vue'
import ProjectSetup from './setup/ProjectSetup.vue'

defineProps<{ environment?: Environment | undefined }>()

const t = useMessages()
const drawer = useDrawerStore()
const sidebar = useSidebarStore()
const viewHistory = useViewHistoryStore()
/** Unter macOS steht das Menü in der Menüleiste des Systems, links die Ampel. */
const mac = api.host.id === 'darwin'
/** Zu sehen ist die Seitenleiste als Schublade (schmal) oder als Spalte (breit, nicht eingeklappt). */
const sidebarExpanded = computed(() => (drawer.narrow ? drawer.visible : !sidebar.collapsed))
/** Die Spalte der Seitenleiste fehlt: Der linke Teil schrumpft auf seine Knöpfe. */
const sidebarClosed = computed(() => !drawer.narrow && sidebar.collapsed)
const searchShortcut = appShortcut.command('fileSearch')
const menuButton = useTemplateRef('menuButton')
/** Ein Fenster ohne Fokus nimmt seine Titelzeile zurück. */
const active = ref(true)

/** Öffnet das App-Menü als natives Popup unter dem ☰-Knopf. */
function openMenu(): void {
  const box = menuButton.value?.getBoundingClientRect()
  if (!box) return
  api.app.showMenu({ x: Math.max(0, Math.round(box.left)), y: Math.max(0, Math.round(box.bottom)) })
}

/** Datei suchen gibt es nur in einer Umgebung; der Speicher der Terminals gehört ihr. */
function openSearch(): void {
  useTerminalsStore().openSearch()
}

function rememberToggle(element: unknown): void {
  drawer.toggleButton = element instanceof HTMLElement ? element : null
}

// Alt allein öffnet das Menü, auch mit dem Fokus im Terminal: Dort schickt Alt
// allein nichts an `claude`. Im Erfassen, damit kein Element es vorher schluckt.
const alt = altAlone()
const onKeydown = (event: KeyboardEvent): void => alt.keydown(event)
const onKeyup = (event: KeyboardEvent): void => {
  if (alt.keyup(event)) openMenu()
}
const cancelAlt = (): void => alt.cancel()
const onFocus = (): void => {
  active.value = true
}
const onBlur = (): void => {
  active.value = false
  alt.cancel()
}

onMounted(() => {
  active.value = document.hasFocus()
  window.addEventListener('focus', onFocus)
  window.addEventListener('blur', onBlur)
  if (mac) return
  window.addEventListener('keydown', onKeydown, true)
  window.addEventListener('keyup', onKeyup, true)
  window.addEventListener('pointerdown', cancelAlt, true)
  window.addEventListener('wheel', cancelAlt, { capture: true, passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', onFocus)
  window.removeEventListener('blur', onBlur)
  window.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('keyup', onKeyup, true)
  window.removeEventListener('pointerdown', cancelAlt, true)
  window.removeEventListener('wheel', cancelAlt, { capture: true })
})
</script>

<template>
  <header
    class="title-bar"
    :class="{ inactive: !active, mac, 'in-environment': !!environment, 'side-closed': sidebarClosed }"
    :style="environment ? { '--sidebar-width': `${sidebar.shown}px` } : undefined"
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
        :inert="drawer.visible"
        @click="openMenu"
      >
        <AppIcon name="menu" />
      </button>
      <button
        v-if="environment"
        :ref="rememberToggle"
        type="button"
        class="bar-button sidebar-toggle"
        :aria-label="t.sidebar.label"
        aria-controls="environment-explorer"
        :aria-expanded="sidebarExpanded"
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
        :inert="drawer.visible"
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
        :inert="drawer.visible"
        @click="viewHistory.forward()"
      >
        <AppIcon name="arrow" />
      </button>
    </div>
    <div v-if="environment" class="main" :inert="drawer.visible">
      <FolderSwitcher :environment="environment" />
      <span class="space"></span>
      <!-- Hinweis und Dialog „Projekt einrichten …“ (setup-onboarding/01). -->
      <ProjectSetup :environment-name="environment.name" />
      <button type="button" class="search" :aria-label="t.files.explorer.searchFile" :title="t.files.explorer.searchFileShortcut(searchShortcut)" @click="openSearch">
        <AppIcon name="search" />
        <span class="label">{{ t.files.explorer.searchFile }}</span>
        <kbd aria-hidden="true">{{ searchShortcut }}</kbd>
      </button>
    </div>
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

/* Über der Seitenleiste so breit wie sie, in ihrer Fläche; ihre Linie rechts läuft hier weiter. */
.in-environment .side {
  width: var(--sidebar-width, 252px);
  border-right: 1px solid var(--line);
}

/* Eingeklappt: nur die Knöpfe; der Umschalter des Ordners rückt nach links. */
.in-environment.side-closed .side {
  width: auto;
  border-right: 0;
}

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
  opacity: .38;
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

.space {
  flex: 1;
  align-self: stretch;
  min-width: 16px;
}

.main :deep(.setup-hint .button) {
  min-height: 28px;
  padding-block: 0;
}

.search {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  height: 28px;
  padding: 0 8px 0 9px;
  color: var(--hidden);
  font-size: var(--text-m);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.search:hover {
  color: var(--muted);
  border-color: var(--line-hover);
}

.search .label {
  white-space: nowrap;
}

.search kbd {
  font: var(--text-s)/1 var(--sans);
}

/* Fenster ohne Fokus: Symbole und Text treten zurück. Die Fensterknöpfe macht das System selbst. */
.inactive,
.inactive .search,
.inactive :deep(.setup-hint),
.inactive :deep(.setup-hint .button) {
  color: var(--hidden);
}

.inactive .bar-button:hover:not(:disabled) {
  color: var(--muted);
}

/* Schmales Fenster: Schublade statt Seitenleiste, Suche nur als Symbol, kein Hinweis zum Einrichten. */
@media (max-width: 760px) {
  .in-environment .side {
    width: auto;
    border-right: 0;
  }

  .main :deep(.setup-hint) {
    display: none;
  }

  .search {
    width: 32px;
    padding: 0;
    justify-content: center;
    background: transparent;
    border-color: transparent;
  }

  .search:hover {
    background: var(--hover);
  }

  .search kbd {
    display: none;
  }

  /* Für Bildschirmleser bleibt der Name des Knopfs. */
  .search .label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
</style>
