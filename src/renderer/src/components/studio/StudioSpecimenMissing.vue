<script setup lang="ts">
/**
 * Statt der Seite, solange die Musterseite fehlt (design-systems/07, D29, wie
 * im Clickdummy): „Musterseite fehlt“ und, ohne Session, „Session starten …“.
 * Der Knopf öffnet nur den Dialog „Neue Session“ für das Designsystem.
 */
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'

const store = useStudioDesignSystemTabStore()
const t = useMessages()
</script>

<template>
  <div class="stage-state" data-specimen-missing>
    <div class="state-card">
      <h2>{{ t.studio.designSystems.specimen.missing }}</h2>
      <div v-if="!store.hasSession" class="row-buttons">
        <button type="button" class="button" data-start-session @click="store.startSession()">
          {{ t.studio.designSystems.specimen.start }}
        </button>
      </div>
    </div>
  </div>
</template>
