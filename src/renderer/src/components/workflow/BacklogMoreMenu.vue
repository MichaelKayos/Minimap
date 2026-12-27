<script setup lang="ts">
/**
 * „⋯“ in der Kopfzeile des Feature Backlogs (Spec Entscheidung 12): ein kleines Menü mit „Anforderungen importieren …“.
 * Derselbe Befehl steht im Befehls-Register (`requirements-import`), damit ihn auch die Suche findet (workflow-board/62).
 */
import { useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useButtonMenu } from '../../composables/use-popup-menu'
import { placeWithoutAnchor } from '../../terminal/anchor-placement'
import AppIcon from '../ui/AppIcon.vue'

const emit = defineEmits<{ import: [] }>()
const t = useMessages()
const menuId = useId()
const { root, toggle, items, menu, open, show, hide, onToggleKey, onMenuKey } = useButtonMenu((menu, toggle) =>
  placeWithoutAnchor(menu, toggle, { align: 'end' })
)

function pick(): void {
  hide(true)
  emit('import')
}
</script>

<template>
  <div ref="root" class="backlog-more">
    <button
      ref="toggle"
      type="button"
      class="button quiet square"
      :aria-label="t.workflow.requirementsImport.more"
      :title="t.workflow.requirementsImport.more"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="open ? hide(false) : show(false)"
      @keydown="onToggleKey"
    >
      <AppIcon name="more" />
    </button>
    <div v-if="open" :id="menuId" ref="menu" class="menu popup-menu" role="menu" @keydown="onMenuKey">
      <button
        ref="items"
        type="button"
        role="menuitem"
        class="menu-item"
        data-command="requirements-import"
        @click="pick"
      >
        {{ t.workflow.requirementsImport.open }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Die Kopfzeile schneidet ab: Das Menü steht fest am Knopf, rechtsbündig (wie `SessionFilterMenu.vue`). */
.backlog-more {
  display: inline-flex;
}

.backlog-more > .button {
  anchor-name: --backlog-more;
}

.menu {
  position: fixed;
  position-anchor: --backlog-more;
  top: calc(anchor(bottom) + 4px);
  right: anchor(right);
  position-try-fallbacks: flip-inline;
  z-index: 60;
}

.menu-item {
  display: flex;
  padding: 0 10px;
  white-space: nowrap;
}
</style>
