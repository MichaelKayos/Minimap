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
</script>

<template>
  <button
    v-if="session && shown"
    type="button"
    class="button"
    :disabled="resuming || (session.kind !== 'native' && !!startup.sessionBlock)"
    :title="session.kind === 'native' ? undefined : startup.sessionBlockText"
    @click="terminals.resume(session.id)"
  >
    <AppIcon v-if="!resuming" name="play" />
    {{ resuming ? t.sessionDialogs.resume.resuming : t.sessionDialogs.resume.resume }}
  </button>
</template>
