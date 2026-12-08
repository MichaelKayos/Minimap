<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import { resumeView } from '../session-actions'
import { useTerminalsStore } from '../stores/terminals'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'

/** „Fortsetzen“. Es steht nur bei einer Session da, die nirgends läuft. */
const props = defineProps<{ session?: Session | undefined }>()
const terminals = useTerminalsStore()
const t = useMessages()

// Während des Fortsetzens bleibt der Knopf, auch wenn der Ort schon wechselt.
const view = computed(() => resumeView(props.session, terminals.resuming))
const resuming = computed(() => view.value.resuming)
const shown = computed(() => view.value.shown)
</script>

<template>
  <button
    v-if="session && shown"
    type="button"
    class="button"
    :disabled="resuming"
    @click="terminals.resume(session.id)"
  >
    <AppIcon v-if="!resuming" name="play" />
    {{ resuming ? t.sessionDialogs.resume.resuming : t.sessionDialogs.resume.resume }}
  </button>
</template>
