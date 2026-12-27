<script setup lang="ts">
/**
 * ↺ in „Änderungen“ (git-integration/06, I5, I17): an einer Datei unter
 * „Geändert“ verwirft es diese Datei, am Kopf der Gruppe alle Dateien darin —
 * jeweils erst nach der destruktiven Rückfrage.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { GitFileRow } from '../../git-bar/file-rows'
import { useGitDiscardStore } from '../../stores/git-discard'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ rows: GitFileRow[]; all?: boolean }>()

const t = useMessages()
const discard = useGitDiscardStore()
const label = computed(() => (props.all ? t.value.gitDiscard.buttonAll : t.value.gitDiscard.button))

function open(): void {
  void discard.request(props.rows)
}
</script>

<template>
  <button
    type="button"
    class="icon-button discard-button"
    :aria-label="label"
    :title="label"
    :disabled="discard.busy"
    @click="open"
  >
    <AppIcon name="undo" />
  </button>
</template>

<style scoped>
.discard-button {
  width: 24px;
  height: 24px;
}

.discard-button .ui-icon {
  width: 14px;
  height: 14px;
}
</style>
