<script setup lang="ts">
/**
 * Die Vorlagen eines Speicherbereichs in der Übersicht (whiteboard-vorlagen/01, Entscheidungen 1
 * und 2; Clickdummy „Vorlagen“): Kacheln mit Vorschau, das Kachelmenü öffnet eine Vorlage im
 * Editor, verwendet sie für ein neues Board (whiteboard-vorlagen/02), benennt sie um oder entfernt sie nach Rückfrage (`dialogs.confirm`). Eine Vorlage ist eine eigene Datei:
 * Bearbeiten im Editor ändert weder ihre Quelle noch Boards, die aus ihr entstanden sind.
 * Projektvorlagen teilt Git, persönliche bleiben im Profil.
 */
import { computed, shallowRef } from 'vue'
import type { WhiteboardTemplate } from '../../../../shared/contract/whiteboard-library'
import { menuEntries } from '../../../../shared/commands'
import { whiteboardTemplateCommands } from '../../../../shared/whiteboards/template-commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardTemplates } from '../../composables/use-whiteboard-templates'
import { toMenuItems } from '../../menus/menu-items'
import { useWhiteboardCreateDialogStore } from '../../stores/whiteboard-create-dialog'
import { useDrawerStore } from '../../stores/drawer'
import { useSidebarStore } from '../../stores/sidebar'
import { useWhiteboardLibraryStore } from '../../stores/whiteboard-library'
import { useWhiteboardScopeStore } from '../../stores/whiteboard-scope'
import ContextMenu from '../ui/ContextMenu.vue'
import WhiteboardScopeSwitch from './WhiteboardScopeSwitch.vue'
import WhiteboardTemplateDialog from './WhiteboardTemplateDialog.vue'
import WhiteboardTemplateTile from './WhiteboardTemplateTile.vue'

const t = useMessages()
const drawer = useDrawerStore()
const sidebar = useSidebarStore()
const scope = useWhiteboardScopeStore()
const library = useWhiteboardLibraryStore()
const manage = useWhiteboardTemplates()
const createDialog = useWhiteboardCreateDialogStore()

/** Bis die Bibliothek des Bereichs geladen ist, keine. */
const loaded = computed(() => library.library?.scope === scope.scope)

function open(template: WhiteboardTemplate): void {
  library.open({ scope: scope.scope, path: template.path, name: template.name })
}

interface Menu {
  template: WhiteboardTemplate
  opener: HTMLElement | undefined
  x: number
  y: number
}
const menu = shallowRef<Menu>()

/** Öffnet das Menü am Mauszeiger; ohne Mausposition (Kontextmenütaste) an der Kachel. */
function showMenu(template: WhiteboardTemplate, event: MouseEvent): void {
  const opener = event.target instanceof HTMLElement ? event.target : undefined
  const box = opener?.getBoundingClientRect()
  const byKey = event.clientX === 0 && event.clientY === 0 && box
  menu.value = { template, opener, x: byKey ? box.left : event.clientX, y: byKey ? box.bottom : event.clientY }
}

function closeMenu(restoreFocus: boolean): void {
  const opener = menu.value?.opener
  menu.value = undefined
  if (restoreFocus && opener?.isConnected) opener.focus()
}

const menuItems = computed(() => {
  const template = menu.value?.template
  if (!template) return []
  return toMenuItems(menuEntries(whiteboardTemplateCommands, t.value, undefined, api.host.id), {
    'whiteboard-template-use': () => createDialog.show({ scope: scope.scope, template: template.id }),
    'whiteboard-template-open': () => open(template),
    'whiteboard-template-rename': () => manage.askRename(template),
    'whiteboard-template-remove': () => void manage.remove(template)
  })
})
</script>

<template>
  <section class="page whiteboard-templates" aria-labelledby="whiteboard-templates-title">
    <header>
      <div class="title-row">
        <h1 id="whiteboard-templates-title" class="page-title">{{ t.whiteboardTemplates.title }}</h1>
        <WhiteboardScopeSwitch v-if="drawer.narrow || sidebar.collapsed" />
      </div>
    </header>
    <div class="body">
      <p v-if="!manage.request.value && manage.error.value" class="notice failure" role="alert">
        {{ manage.error.value }}
      </p>
      <div
        v-if="manage.templates.value.length > 0"
        class="template-grid"
        :aria-label="t.whiteboardTemplates.title"
        role="list"
      >
        <div
          v-for="template in manage.templates.value"
          :key="template.id"
          role="listitem"
          @contextmenu.prevent="showMenu(template, $event)"
        >
          <WhiteboardTemplateTile :scope="scope.scope" :template="template" @open="open(template)" />
        </div>
      </div>
      <p v-else-if="loaded" class="notice empty">{{ t.whiteboardTemplates.empty }}</p>
    </div>
    <ContextMenu
      v-if="menu"
      :items="menuItems"
      :x="menu.x"
      :y="menu.y"
      :label="t.whiteboardTemplates.actions(menu.template.name)"
      @close="closeMenu"
    />
    <WhiteboardTemplateDialog
      v-if="manage.request.value"
      :request="manage.request.value"
      :scope="scope.scope"
      :templates="manage.templates.value"
      :preview="manage.preview.value"
      :checking="manage.checking.value"
      :busy="manage.busy.value"
      :error="manage.error.value"
      @close="manage.cancel"
      @submit="(name) => void manage.submit(name)"
    />
  </section>
</template>

<style scoped>
.whiteboard-templates {
  flex: 1;
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(224px, 100%), 1fr));
  gap: 14px;
}
</style>
