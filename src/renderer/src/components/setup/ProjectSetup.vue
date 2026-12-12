<script setup lang="ts">
/**
 * „Projekt einrichten …“ (setup-onboarding/01): der unaufdringliche Hinweis in der
 * Titelzeile (app-rahmen/28), solange der Ordner nicht eingerichtet ist, und der Dialog, der
 * auch über das Menü aufgeht. Beim ersten Öffnen eines nicht eingerichteten
 * Ordners geht der Dialog einmal von selbst auf (setup-onboarding/02), außer der
 * Hinweis ist für ihn ausgeblendet. Der Hinweis meldet sich nicht im Live-Bereich:
 * Er ist ein Angebot, keine Nachricht.
 */
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import type { SetupStatus } from '../../../../shared/setup/model'
import { followValue } from '../../../../shared/contract/follow-value'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { dismissedStatus, shouldOffer, showHint as hintShown } from '../../setup/setup-state'
import { followCommands } from '../../menus/window-commands'
import { useSetupStore } from '../../stores/setup'
import AppIcon from '../ui/AppIcon.vue'

// Den Dialog erst beim ersten Öffnen laden: Er gehört nicht zum ersten Bild und zieht den Store des Boards mit (Budget des Einstiegs).
const SetupDialog = defineAsyncComponent(() => import('./SetupDialog.vue'))

defineProps<{ environmentName: string }>()
const t = useMessages()
const setup = useSetupStore()
const status = ref<SetupStatus>()
const open = ref(false)
const showHint = computed(() => hintShown(status.value))

const stops: Array<() => void> = []
onMounted(() => {
  stops.push(followCommands({ 'project-setup': () => void (open.value = true) }))
  // Ohne Antwort kein Hinweis: Er ist nur ein Angebot.
  stops.push(
    followValue(api.setup.onStatusChanged, api.setup.status, (latest, fromEvent) => {
      status.value = latest
      if (!fromEvent) offerOnce(latest)
    })
  )
})
onBeforeUnmount(() => stops.forEach((stop) => stop()))

/** Öffnet den Dialog für einen Ordner nur einmal von selbst; gemerkt wird es in den Einstellungen der App. */
function offerOnce(latest: SetupStatus): void {
  if (!shouldOffer(latest)) return
  open.value = true
  setup.markOffered()
}

function dismiss(): void {
  if (status.value) status.value = dismissedStatus(status.value)
  setup.dismissHint()
}
</script>

<template>
  <div v-if="showHint" class="setup-hint">
    <span class="setup-hint-text truncate">{{ t.setup.hint.text }}</span>
    <button type="button" class="button quiet setup-hint-action" @click="open = true">{{ t.setup.hint.action }}</button>
    <button
      type="button"
      class="button quiet setup-hint-dismiss"
      :aria-label="t.setup.hint.dismiss"
      :title="t.setup.hint.dismiss"
      @click="dismiss"
    >
      <AppIcon name="close" />
    </button>
  </div>
  <SetupDialog v-if="open" :environment-name="environmentName" @close="open = false" />
</template>

<style scoped>
.setup-hint {
  display: inline-flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin-left: auto;
  color: var(--muted);
  font-size: var(--text-s);
}

.setup-hint-action,
.setup-hint-dismiss {
  flex: none;
  padding-inline: 8px;
}

/* Schmal bleibt nur der Knopf. */
@media (max-width: 1100px) {
  .setup-hint-text {
    display: none;
  }
}
</style>
