<script setup lang="ts">
/**
 * Ein Eintrag im Menü „Filtern“ (`SessionFilterMenu.vue`, app-rahmen/72): Häkchen oder
 * leere Spalte, das Wort und rechts die Zahl, wenn der Eintrag filtert. Auch „Filter
 * löschen“ ist ein Eintrag, ohne Häkchen und ohne Zahl. Klick und `data-action` gibt das
 * Menü an den Knopf weiter.
 */
import { computed } from 'vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  role: 'menuitemcheckbox' | 'menuitemradio' | 'menuitem'
  word: string
  /** Angehakt; „Filter löschen“ (`menuitem`) hakt nichts an und trägt kein `aria-checked`. */
  checked?: boolean
  /** Fehlt bei „Anzeige“ und „Filter löschen“: Die Wahl filtert nicht. */
  count?: number | undefined
}>()
const ariaChecked = computed(() => (props.role === 'menuitem' ? undefined : props.checked))
</script>

<template>
  <button type="button" :role="role" class="menu-item" tabindex="-1" :aria-checked="ariaChecked">
    <AppIcon v-if="checked" name="check" class="mark" />
    <span v-else class="mark" aria-hidden="true"></span>
    <span class="item-word">{{ word }}</span>
    <span v-if="count !== undefined" class="item-count" aria-hidden="true">{{ count }}</span>
  </button>
</template>

<style scoped>
/* Der Rest des Eintrags steht in styles/buttons.css (`.menu-item`). */
.menu-item {
  display: grid;
  flex: none;
  grid-template-columns: 14px minmax(0, 1fr) auto;
  width: 100%;
  padding: 0 10px 0 8px;
  font-size: var(--text-m);
}

.menu-item[aria-checked='true'] .item-word {
  font-weight: 600;
}

.mark {
  width: 14px;
  height: 14px;
  color: var(--text);
}

.item-word {
  overflow-wrap: anywhere;
}

.item-count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>
