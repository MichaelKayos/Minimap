<script setup lang="ts">
import { useEnvironmentStore } from '../../stores/environment'
import { ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import CloudSessionDialog from './CloudSessionDialog.vue'

const props = defineProps<{
  available: boolean
  disabled: boolean
  confirming: boolean
  named: boolean
  draft: boolean
}>()
const emit = defineEmits<{ opened: [] }>()
const t = useMessages()
const visible = ref(false)
const environment = useEnvironmentStore()

function started() {
  visible.value = false
  if (!props.named && !props.draft) emit('opened')
}
</script>

<template>
  <button
    v-if="available"
    type="button"
    class="button quiet open-cloud"
    aria-haspopup="dialog"
    :disabled="disabled || confirming"
    @click="visible = true"
  >
    {{ t.sessionDialogs.cloud.title }}
  </button>
  <CloudSessionDialog
    v-if="visible"
    :key="environment.environment?.path ?? 0"
    @keydown.stop
    @cancel="visible = false"
    @opened="started"
  />
</template>

<style scoped>
.open-cloud {
  margin-left: auto;
}
</style>
