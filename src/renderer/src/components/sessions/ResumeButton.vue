<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { resumeView } from '../../sessions/session-actions'
import { useStartupStore } from '../../stores/startup'
import { useTerminalsStore } from '../../stores/terminals'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

/** „Fortsetzen“. Es steht nur bei einer Session da, die nirgends läuft. */
const props = defineProps<{ session?: Session | undefined }>()
const terminals = useTerminalsStore()
/** Solange Claude Code nicht bereit ist, ist „Fortsetzen“ aus und sagt warum (app-rahmen/32). */
const startup = useStartupStore()
const t = useMessages()

// Während des Fortsetzens bleibt der Knopf, auch wenn der Ort schon wechselt.
const view = computed(() => resumeView(props.session, terminals.resuming))
const resuming = computed(() => view.value.resuming)
const shown = computed(() => view.value.shown)
/** In schmalen Kopfzeilen steht nur das Zeichen da; der Name bleibt fürs Vorlesen. */
const label = computed(() =>
  resuming.value ? t.value.sessionDialogs.resume.resuming : t.value.sessionDialogs.resume.resume
)
</script>

<template>
  <button
    v-if="session && shown"
    type="button"
    class="button resume"
    :disabled="resuming || (session.kind !== 'native' && !!startup.sessionBlock)"
    :title="session.kind === 'native' ? undefined : startup.sessionBlockText"
    :aria-label="label"
    @click="terminals.resume(session.id)"
  >
    <span v-if="resuming" class="spinner small" aria-hidden="true"></span>
    <AppIcon v-else name="play" />
    <span class="resume-label">{{ label }}</span>
  </button>
</template>
