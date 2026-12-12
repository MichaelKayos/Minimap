<script setup lang="ts">
/**
 * Der Umschalter des Ordners in der Titelzeile einer Umgebung (app-rahmen/29):
 * Logo, Ordnername und Git-Branch. Er öffnet die zuletzt geöffneten Ordner,
 * „Ordner öffnen …“ und „Startseite“. Ein anderer Ordner öffnet sich in seinem
 * Fenster; dieses bleibt offen und fragt nichts.
 *
 * Das Menü ist Teil der Oberfläche, kein App-Menü des Systems; Tastatur und
 * Schließen kommen aus `usePopupMenu`, die Einträge aus dem Register.
 */
import { storeToRefs } from 'pinia'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import {
  commandTitle,
  execute,
  folderMenuCommands,
  menuEntries,
  type FolderMenuCommandId,
  type Handlers,
  type UiCommandId
} from '../../../../shared/commands'
import type { Environment, RecentEnvironment } from '../../../../shared/environment'
import { api } from '../../app/api'
import { readableError, type ReadableError } from '../../errors/readable-error'
import { appShortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { usePopupMenu } from '../../composables/use-popup-menu'
import { useGitBranchStore } from '../../stores/git-branch'
import AppIcon from '../ui/AppIcon.vue'
import BrandLogo from '../frame/BrandLogo.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'

const props = defineProps<{ environment: Environment }>()

const t = useMessages()
const texts = computed(() => t.value.environment.titleBar.folder)
const menuId = useId()
const folderShortcut = appShortcut.command('open-folder')
const title = (id: UiCommandId): string => commandTitle(t.value, id)
/** Die beiden Wege unter den Ordnern, aus dem Register. */
const commands = computed(() => menuEntries(folderMenuCommands, t.value, undefined, api.host.id))
const icons = { 'folder-choose': 'folder', 'folder-start-page': 'back' } as const satisfies Record<
  FolderMenuCommandId,
  string
>

const store = useGitBranchStore()
const { branch } = storeToRefs(store)
let release: (() => void) | undefined
onMounted(() => {
  release = store.watch()
})
onBeforeUnmount(() => release?.())

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const { open, hide, onToggleKey, onMenuKey } = usePopupMenu(root, toggle, { items, show: (focus) => void show(focus) })

/** Die zuletzt geöffneten Ordner; der aktuelle steht immer darin. */
const recent = ref<RecentEnvironment[]>([])
const entries = computed(() =>
  recent.value.some((entry) => entry.path === props.environment.path)
    ? recent.value
    : [{ ...props.environment, openedAt: 0 }, ...recent.value]
)

async function load(): Promise<void> {
  try {
    recent.value = await api.environments.recent()
  } catch {
    // Dann zeigt das Menü nur den aktuellen Ordner und die beiden Wege darunter.
    recent.value = []
  }
}

function items(): HTMLElement[] {
  return [...(menu.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
}

function focusItem(index: number): void {
  items()[index]?.focus()
}

/** Von der Tastatur: Fokus auf dem aktuellen Ordner (Pfeil hoch: letzter Eintrag). */
async function show(focus: 'current' | 'last' | undefined): Promise<void> {
  open.value = true
  await load()
  await nextTick()
  if (!focus || !open.value) return
  const all = items()
  const current = all.findIndex((item) => item.getAttribute('aria-checked') === 'true')
  focusItem(focus === 'last' ? all.length - 1 : Math.max(0, current))
}

/** Ein anderer Ordner öffnet sich oder der Ordnerdialog ist offen; beides meldet der Aufruf erst am Ende. */
const busy = ref(false)
/** Das Öffnen scheiterte: ein Hinweis unter dem Knopf, bis er geschlossen wird. */
const failure = ref<ReadableError>()

async function run(action: () => Promise<void>): Promise<void> {
  if (busy.value) return
  busy.value = true
  failure.value = undefined
  try {
    await action()
  } catch (error) {
    failure.value = readableError(error)
  } finally {
    busy.value = false
  }
}

function openRecent(entry: Environment): void {
  hide(true)
  if (entry.path === props.environment.path) return
  void run(() => api.environments.openBeside(entry.path))
}

const runs: Handlers<FolderMenuCommandId, void> = {
  'folder-choose': () => {
    hide(true)
    void run(() => api.environments.chooseBeside())
  },
  'folder-start-page': () => {
    hide(true)
    void api.app.showStartPage()
  }
}
</script>

<template>
  <div ref="root" class="folder-switcher">
    <button
      ref="toggle"
      type="button"
      class="switch"
      :title="environment.path"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      :aria-busy="busy"
      @click="open ? hide(false) : show(undefined)"
      @keydown="onToggleKey"
    >
      <BrandLogo />
      <bdi class="name truncate">{{ environment.name }}</bdi>
      <span v-if="busy" class="busy-word" role="status">
        <span class="spinner" aria-hidden="true"></span>
        {{ t.start.opening }}
      </span>
      <span v-else-if="branch" class="branch truncate" :title="texts.branch(branch)">{{ branch }}</span>
      <AppIcon name="right" class="small chevron" />
    </button>
    <div v-if="failure" class="failure" role="alert">
      <p>{{ t.start.openFailed(failure.text) }}</p>
      <ErrorDetails :error="failure" />
      <button type="button" class="button quiet" @click="failure = undefined">
        {{ t.environment.view.closeNotice }}
      </button>
    </div>
    <div v-if="open" :id="menuId" ref="menu" class="menu" role="menu" :aria-label="texts.menu" @keydown="onMenuKey">
      <div class="label" aria-hidden="true">{{ title('folder-recent') }}</div>
      <button
        v-for="entry in entries"
        :key="entry.path"
        type="button"
        class="item"
        role="menuitemradio"
        data-command="folder-recent"
        tabindex="-1"
        :aria-checked="entry.path === environment.path"
        :title="entry.path"
        @click="openRecent(entry)"
      >
        <AppIcon name="check" class="small check" :class="{ shown: entry.path === environment.path }" />
        <span class="text">
          <bdi class="entry-name">{{ entry.name }}</bdi>
          <span class="path">{{ entry.path }}</span>
        </span>
      </button>
      <hr />
      <button
        v-for="entry in commands"
        :key="entry.id"
        type="button"
        class="item"
        role="menuitem"
        tabindex="-1"
        :data-command="entry.id"
        @click="execute(runs, entry.id, undefined)"
      >
        <AppIcon :name="icons[entry.id]" class="small icon" />
        <span class="text">{{ entry.label }}</span>
        <kbd v-if="entry.id === 'folder-choose'" class="menu-shortcut" aria-hidden="true">{{ folderShortcut }}</kbd>
      </button>
    </div>
  </div>
</template>

<style scoped>
.folder-switcher {
  position: relative;
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
}

.switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 30px;
  padding: 0 6px;
  color: var(--text);
  font: inherit;
  font-weight: 650;
  letter-spacing: -0.01em;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.switch:hover,
.switch[aria-expanded='true'] {
  background: var(--hover);
}

.switch .brand-logo {
  flex: none;
  width: 18px;
  height: 18px;
}

/* Bei Platzmangel kürzt zuerst der Branch (Gewicht 100), dann der Name. */
.name {
  flex: 0 1 auto;
  min-width: 3ch;
  max-width: 28ch;
}

.branch {
  flex: 0 100 auto;
  min-width: 0;
  color: var(--hidden);
  font-size: var(--text-s);
  font-weight: 400;
  letter-spacing: 0;
}

.busy-word {
  display: inline-flex;
  flex: 0 100 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
  letter-spacing: 0;
  white-space: nowrap;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.busy-word .spinner {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
}

.failure {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  display: grid;
  justify-items: start;
  gap: 6px;
  box-sizing: border-box;
  width: max-content;
  max-width: min(480px, calc(100vw - 16px));
  padding: 10px 12px;
  color: var(--text);
  font-size: var(--text-m);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
  -webkit-app-region: no-drag;
}

.failure p {
  margin: 0;
}

.chevron {
  color: var(--hidden);
  transform: rotate(90deg);
}

:global(.inactive) .switch {
  color: var(--muted);
}

.menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 300px;
  max-width: min(480px, calc(100vw - 16px));
  padding: 5px;
  color: var(--text);
  font-size: var(--text-m);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  -webkit-app-region: no-drag;
}

.label {
  padding: 6px 10px 4px;
  color: var(--hidden);
  font-size: var(--text-s);
  font-weight: 600;
}

.menu hr {
  margin: 5px 6px;
  border: 0;
  border-top: 1px solid var(--line);
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 30px;
  padding: 5px 8px 5px 10px;
  color: inherit;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.item:hover,
.item:focus-visible {
  background: var(--hover);
}

.item:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 1px var(--line-accent);
}

.item .text {
  display: grid;
  flex: 1;
  min-width: 0;
  text-align: left;
}

.item .text > * {
  overflow: hidden;
  text-overflow: ellipsis;
}

.item .path {
  color: var(--hidden);
  font-size: var(--text-s);
}

.item .icon,
.item .check {
  color: var(--hidden);
}

.item .check {
  color: var(--accent);
  visibility: hidden;
}

.item .check.shown {
  visibility: visible;
}

/* Schmales Fenster: ohne Branch. */
@media (max-width: 760px) {
  .branch {
    display: none;
  }
}
</style>
