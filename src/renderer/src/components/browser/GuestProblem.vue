<script setup lang="ts">
/**
 * Fehlerflächen statt der Seite (design-studio/09, Konzept §4): Ursache als
 * Überschrift, betroffene Adresse und die passende nächste Aktion.
 */
import { computed } from 'vue'
import type { TabSurface } from '../../browser/tabs'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ surface: Exclude<TabSurface, 'guest' | 'blank'>; address: string }>()
const emit = defineEmits<{ reload: []; close: []; changeAddress: [] }>()
const t = useMessages()

const title = computed(() => t.value.browser.problem[props.surface])
</script>

<template>
  <div class="stage-state">
    <div class="state-card" role="alert">
      <h2>{{ title }}</h2>
      <p v-if="address && surface !== 'crashed'" class="addr">{{ address }}</p>
      <div class="row-buttons">
        <template v-if="surface === 'crashed'">
          <button type="button" class="button primary" @click="emit('reload')">{{ t.browser.reload }}</button>
          <button type="button" class="button" @click="emit('close')">{{ t.browser.closeTab }}</button>
        </template>
        <button v-else-if="surface === 'blocked'" type="button" class="button primary" @click="emit('changeAddress')">
          {{ t.browser.problem.changeAddress }}
        </button>
        <button v-else type="button" class="button primary" @click="emit('reload')">
          {{ t.browser.problem.retry }}
        </button>
      </div>
    </div>
  </div>
</template>
