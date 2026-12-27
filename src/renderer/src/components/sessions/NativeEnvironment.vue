<script setup lang="ts">
// Der Reiter „Umgebung“ der Begleitfläche einer nativen Session: wo die Session arbeitet und welche Dateien sie
// angelegt, geändert oder gelöscht hat (native-agent-sessions/57, Clickdummy prototype/umgebung).
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeEnvironment } from '../../composables/use-native-environment'
import NativeEnvironmentFiles from './NativeEnvironmentFiles.vue'
import NativeEnvironmentFolder from './NativeEnvironmentFolder.vue'

// Ohne `active` gilt der Reiter als zu sehen (sonst machte Vue aus dem fehlenden Schalter `false`).
const props = withDefaults(defineProps<{ snapshot: NativeSnapshot; cwd?: string | undefined; active?: boolean }>(), {
  active: true
})
const view = useNativeEnvironment(props)
</script>

<template>
  <div class="native-environment">
    <NativeEnvironmentFolder :view="view" />
    <NativeEnvironmentFiles v-if="view.files.value.length" :view="view" />
  </div>
</template>

<style scoped>
.native-environment {
  container: environment / inline-size;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px 8px;
  overflow: auto;
  min-height: 0;
  flex: 1;
}
</style>
