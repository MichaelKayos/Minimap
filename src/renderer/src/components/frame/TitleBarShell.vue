<script setup lang="ts">
/** Bereits auf der Startseite verfügbar. Die Knöpfe der Umgebung belegen erst später die drei Plätze. */
import { computed, defineAsyncComponent, onMounted, ref, useTemplateRef } from 'vue'
import type { Environment } from '../../../../shared/environment'
import { altAlone } from '../../frame/alt-alone'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { useWindowKey } from '../../composables/use-window-key'
import { useStartMessages } from '../../composables/use-start-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useWhiteboardStore } from '../../stores/whiteboard'
import { keyLabel } from '../../../../shared/command-keys'
import { commandKeys } from '../../../../shared/commands'
import AppIcon from '../ui/AppIcon.vue'
defineProps<{
  environment?: Environment | undefined
  drawerOpen?: boolean
  sidebarClosed?: boolean
  /** Mit Remote Control: Es gilt für den ganzen Rechner, darum auch auf der Startseite (remote-control/82), nur nicht beim Laden. */
  remote?: boolean
}>()
const RemoteControl = defineAsyncComponent(() => import('../sessions/RemoteControl.vue'))
const t = useStartMessages()
const dialogs = useDialogsStore()
const whiteboard = useWhiteboardStore()
/** Die Lupe: nur der Name und das Kürzel, keine Erklärung (suche/02). */
const searching = computed(() => dialogs.open?.kind === 'app-search')
const searchTitle = computed(() => t.value.search.openTitle(keyLabel(commandKeys(api.host.id, 'app-search'))))
/** Unter macOS steht das Menü in der Menüleiste des Systems, links die Ampel. */
const mac = api.host.id === 'darwin'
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
      'side-closed': sidebarClosed,
      'over-whiteboard': whiteboard.shown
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
      <slot name="side" />
    </div>
    <slot />
    <!-- Das Whiteboard (app-whiteboards/02), auch auf der Startseite. Der Fokus bleibt beim Klick, wo er ist. -->
    <button
      type="button"
      class="bar-button whiteboard-toggle"
      :class="{ alone: !environment }"
      :aria-label="t.whiteboard.overApp"
      :title="t.whiteboard.overApp"
      :aria-pressed="whiteboard.shown && !whiteboard.blank"
      :disabled="whiteboard.blank"
      :inert="drawerOpen"
      @mousedown.prevent
      @click="whiteboard.toggle()"
    >
      <AppIcon name="drawOver" />
    </button>
    <!-- Ohne Ordner gibt es keinen Ort zum Speichern (app-whiteboards/05). -->
    <button
      v-if="environment"
      type="button"
      class="bar-button whiteboard-create"
      :aria-label="t.whiteboard.create"
      :title="t.whiteboard.create"
      :disabled="whiteboard.blank"
      :inert="drawerOpen"
      @mousedown.prevent
      @click="whiteboard.openBlank()"
    >
      <AppIcon name="newWhiteboard" />
    </button>
    <!-- Die Suche (suche/02): direkt vor der rechten Seitenleiste, auch auf der Startseite. -->
    <button
      type="button"
      class="bar-button app-search-toggle"
      :class="{ alone: !environment }"
      :aria-label="t.search.open"
      :title="searchTitle"
      aria-haspopup="dialog"
      :aria-expanded="searching"
      :disabled="whiteboard.blocking"
      :inert="drawerOpen"
      @click="dialogs.openAppSearch()"
    >
      <AppIcon name="search" />
    </button>
    <RemoteControl v-if="remote" :inert="drawerOpen ?? false" />
    <slot name="end" />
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

.title-bar :deep(.bar-button) {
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

.title-bar :deep(.bar-button:hover:not(:disabled)) {
  color: var(--text);
  background: var(--hover);
}

/* Zurück und Vor ohne Ziel: da, aber zurückgenommen. */
.title-bar :deep(.bar-button:disabled) {
  opacity: 0.38;
  cursor: default;
}

.whiteboard-toggle,
.whiteboard-create,
.app-search-toggle {
  align-self: center;
}

/* Ohne Ordner fehlt die Mitte, die beide nach rechts schiebt, und die rechte Seitenleiste dahinter. */
.whiteboard-toggle.alone {
  margin-inline-start: auto;
}

.app-search-toggle.alone:last-child,
.app-search-toggle.alone ~ :deep(.remote-toggle) {
  margin-inline-end: 8px;
}

.title-bar .whiteboard-toggle[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

/* Die Menüs der Titelzeile, etwa der Umschalter des Ordners, liegen über dem Whiteboard (`WhiteboardSurface.vue`). */
.over-whiteboard {
  position: relative;
  z-index: 101;
}

.app-search-toggle[aria-expanded='true'] {
  background: var(--hover);
}
/* Fenster ohne Fokus: Symbole und Text treten zurück. Die Fensterknöpfe macht das System selbst. */
.inactive,
.inactive :deep(.setup-hint),
.inactive :deep(.setup-hint .button) {
  color: var(--hidden);
}

.inactive :deep(.bar-button:hover:not(:disabled)) {
  color: var(--muted);
}
</style>
