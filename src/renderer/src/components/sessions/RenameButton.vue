<script setup lang="ts">
import { computed } from 'vue'
import { renameBlock, type Session } from '../../../../shared/session'
import { useDialogsStore } from '../../stores/dialogs'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'

/** ✎ auf der Kachel und in der Kopfzeile. Gesperrt sagt der Hinweis, warum. */
const props = defineProps<{ session: Session }>()

const dialogs = useDialogsStore()
const t = useMessages()
const blocked = computed(() => renameBlock(props.session, t.value))
</script>

<template>
  <!--
    Nur „aria-disabled“: So zeigt auch der gesperrte Knopf seinen Hinweis. Klick
    und Tasten gehen nicht weiter an die Kachel.
  -->
  <button
    type="button"
    class="button quiet rename"
    :aria-disabled="!!blocked"
    :aria-label="blocked ? t.sessionDialogs.rename.blocked(blocked) : t.sessionDialogs.rename.rename"
    :title="blocked ?? t.sessionDialogs.rename.rename"
    @click.stop="dialogs.openRename(session)"
    @keydown.enter.stop
    @keydown.space.stop
  >
    <AppIcon name="rename" />
  </button>
</template>

<style scoped>
.rename {
  flex-shrink: 0;
  width: 30px;
  min-height: 30px;
  padding: 0;
}

.button.rename[aria-disabled='true'] {
  border-color: transparent;
  background: transparent;
  opacity: 0.48;
  cursor: default;
}
</style>
