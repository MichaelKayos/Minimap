<script setup lang="ts">
/**
 * „Neue Session“ vorn im Raster der Ansicht eines Worktrees (worktree-management/09,
 * Q28): startet direkt in diesem Worktree (`quickStart` im Store, über den Start
 * aus worktree-management/04). Fehlt der Ordner, ist sie gesperrt. Im Hauptordner
 * steht stattdessen die gewohnte Karte (NewSessionCard.vue); beider Stil steht in
 * styles/components.css.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'

const props = defineProps<{ path: string }>()

const t = useMessages()
const store = useWorktreesStore()
const missing = computed(() => store.worktrees.find(({ path }) => path === props.path)?.state?.kind === 'missing')
</script>

<template>
  <div class="new-card">
    <button
      type="button"
      class="new-session"
      :disabled="missing || !store.offers.startIn"
      @click="void store.quickStart(path)"
    >
      <span class="new-icon"><AppIcon name="plus" /></span>
      {{ t.environment.worktree.view.newSession }}
    </button>
  </div>
</template>
