<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cleanShellName, SHELL_NAME_MAX } from '../../../../shared/terminal/shell-name'
import { useMessages } from '../../composables/use-i18n'
import { useShellsStore } from '../../stores/shells'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ shellId: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const shells = useShellsStore()
const name = ref(shells.titleOf(props.shellId))
const field = useTemplateRef('field')
const shell = computed(() => shells.byId(props.shellId))
const possible = computed(() => !!shell.value && !!cleanShellName(name.value))

onMounted(() => field.value?.select())
watch(
  shell,
  (entry) => {
    if (!entry) emit('close')
  },
  { immediate: true }
)

function submit(): void {
  if (!possible.value) return
  shells.rename(props.shellId, name.value)
  emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog shell-rename-dialog"
    aria-labelledby="shell-rename-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="shell-rename-title">{{ t.environment.shell.rename }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ t.environment.shell.name }}</span>
          <input
            ref="field"
            v-model="name"
            type="text"
            :maxlength="SHELL_NAME_MAX"
            autocomplete="off"
            spellcheck="false"
            autofocus
          />
        </label>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">
          {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary confirm" :disabled="!possible">
          {{ t.sessionDialogs.rename.rename }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.shell-rename-dialog {
  width: min(470px, calc(100vw - 24px));
}

.fields {
  padding: 14px 16px;
}

input {
  width: 100%;
}
</style>
