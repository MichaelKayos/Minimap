<script setup lang="ts">
/**
 * „In neuem Chat fortsetzen“ (M15, Ticket 70; D07, D22, D37, D41, Clickdummy Weg 09). Ziel und
 * Arbeitsstand wählen, den Grundkontext als Text prüfen und redigieren. Abbrechen schreibt nichts;
 * „Neuen Entwurf öffnen“ öffnet einen Chat ohne Auftrag mit genau diesem Text.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useNativeContinuation, type ContinuationProps } from '../../composables/use-native-continuation'
import { providerName } from '../../sessions/session-identity'
import ModalDialog from '../ui/ModalDialog.vue'
import NativeContextChoice from './NativeContextChoice.vue'

const props = defineProps<ContinuationProps>()
const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeContinuation)
const close = () => emit('close')
const {
  targets,
  target,
  options,
  contextId,
  material,
  empty,
  text,
  loaded,
  busy,
  failure,
  ready,
  opened,
  reload,
  submit
} = useNativeContinuation(props, close)
const label = (instance: string) => providerName(instance, messages.value.providerSettings)
</script>
<template>
  <ModalDialog
    class="modal-dialog native-dialog continuation"
    :aria-label="t.title"
    :busy="busy"
    return-focus
    @close="close"
  >
    <h2>{{ t.title }}</h2>
    <fieldset :disabled="busy">
      <label
        >{{ t.target
        }}<select class="target" v-model="target" :disabled="!!opened">
          <option v-for="item in targets" :key="item.instanceId" :value="item.instanceId">
            {{ label(item.instanceId) }}
          </option>
        </select></label
      >
      <NativeContextChoice
        v-model="contextId"
        :label="t.workContext"
        :none="t.withoutContext"
        :options="options"
        :disabled="!!recheck"
      />
      <p v-if="material" class="version" role="status">
        {{ t.version(material.title, material.revision) }}
        <button class="button quiet small reload" type="button" @click="reload">{{ t.reload }}</button>
      </p>
      <p v-else-if="contextId && empty" class="version" role="status">{{ t.empty }}</p>
      <p v-if="loaded" class="loaded" role="status">{{ t.loaded(loaded) }}</p>
      <label>{{ t.text }}<textarea class="handoff-text" v-model="text" rows="10" maxlength="200000" /></label>
    </fieldset>
    <p v-if="failure" role="alert">{{ t.failures[failure] }}</p>
    <div class="buttons">
      <button class="button quiet cancel" type="button" :disabled="busy" @click="close">{{ t.cancel }}</button>
      <button class="button primary open" type="button" :disabled="!ready" @click="submit">
        {{ opened ? t.confirm : t.open }}
      </button>
    </div>
  </ModalDialog>
</template>
<style scoped src="./native-dialog.css"></style>
<style scoped>
.continuation[open] {
  width: min(580px, 92vw);
}

fieldset,
label {
  border: none;
  display: grid;
  gap: 7px;
  min-width: 0;
  padding: 0;
  margin: 0;
}
fieldset {
  gap: 12px;
}
select,
textarea {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
}
textarea {
  max-height: 40vh;
  resize: vertical;
}
p {
  color: var(--muted);
  margin: 0;
}
.version {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
}
[role='alert'] {
  color: var(--red);
}
</style>
