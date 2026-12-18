<script setup lang="ts">
import { computed, ref } from 'vue'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useMessages } from '../../composables/use-i18n'
import { executableNote } from '../../settings/executable-note'
const store = useProviderSettingsStore()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const checking = ref(false)
const pathResult = ref('')
async function path(action: 'test' | 'choose' | 'reset') {
  checking.value = true
  pathResult.value = ''
  try {
    pathResult.value = executableNote(await store.executable(action), words.value)
  } catch {
    pathResult.value = words.value.failed
  } finally {
    checking.value = false
  }
}
</script>
<template>
  <details open>
    <summary>{{ words.program }}</summary>
    <div class="stack">
      <span>{{ store.current?.file || words.automatic }}</span>
      <div class="row">
        <button class="button test-path" type="button" :disabled="checking" @click="path('test')">
          {{ words.test }}
        </button>
        <button class="button" type="button" :disabled="checking" @click="path('choose')">{{ words.choose }}</button>
        <button class="button quiet" type="button" :disabled="checking || !store.current?.file" @click="path('reset')">
          {{ words.reset }}
        </button>
      </div>
      <span v-if="checking || pathResult" role="status">{{ checking ? words.waiting : pathResult }}</span>
      <small>{{ words.pathNote }}</small>
      <details>
        <summary>{{ words.install }}</summary>
        <code>{{ words.codexInstall }}</code>
        <p>{{ words.terminalLogin }}</p>
        <code>{{ words.codexLogin }}</code>
      </details>
    </div>
  </details>
</template>
<style scoped src="./provider-connections.css"></style>
