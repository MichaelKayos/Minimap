<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import { useMessages } from '../../composables/use-i18n'
import ModalDialog from '../ui/ModalDialog.vue'
import SessionKindChoice from './SessionKindChoice.vue'
const emit = defineEmits<{ close: [] }>()
const settings = useSettingsStore()
const draft = ref(settings.values.preferredSessionKind)
const t = useMessages()
const words = computed(() => t.value.sessionDialogs.newSession.native)
function save() {
  settings.set('preferredSessionKind', draft.value)
  emit('close')
}
</script>
<template>
  <ModalDialog
    class="modal-dialog form-dialog preferences"
    aria-labelledby="preference-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading"><h1 id="preference-title">{{ words.settings }}</h1></header>
    <div class="field">
      <strong>{{ words.preference }}</strong>
      <SessionKindChoice v-model="draft" />
      <small role="status">{{ draft === 'native' ? words.nativeDescription : words.terminalDescription }}</small>
      <small>{{ words.description }}</small>
    </div>
    <div class="actions">
      <button class="button quiet" type="button" @click="emit('close')">{{ t.sessionDialogs.cancel }}</button>
      <button class="button primary" type="button" @click="save">{{ words.save }}</button>
    </div>
  </ModalDialog>
</template>
<style scoped>
.preferences {
  width: min(440px, calc(100vw - 24px));
}
.field {
  padding: 16px;
  gap: 12px;
}
small {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}
</style>
