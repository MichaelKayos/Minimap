<script setup lang="ts">
import { computed, ref } from 'vue'
import type { NativeDraft } from '../../../../shared/contract/native'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import { canApprove, selectModel } from '../../sessions/native-options'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ capabilities: NativeCapabilities; snapshot: NativeSnapshot }>()
const options = defineModel<NativeDraft['options']>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const dialog = ref<'selection' | 'access'>()
const model = computed(() => props.capabilities.models.find((item) => item.id === options.value.model))
const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot.config : undefined))
const allowed = computed(() => canApprove(props.capabilities))
const profile = computed(() => active.value?.profile ?? options.value.profile)
const adjustment = ref<'adjusted' | 'unset'>()
function choose(event: Event) {
  const field = event.target
  if (!(field instanceof HTMLSelectElement)) return
  const item = props.capabilities.models.find((entry) => entry.id === field.value)
  if (!item) return
  const selected = selectModel(item, options.value.effort)
  adjustment.value = selected.adjusted ? (selected.effort ? 'adjusted' : 'unset') : undefined
  options.value = { ...options.value, model: selected.model, effort: selected.effort }
}
function changeProfile(value: NativeDraft['options']['profile']) {
  if (props.snapshot.phase !== 'free' || (value === 'approval' && !allowed.value)) return
  options.value = { ...options.value, profile: value }
}
</script>
<template>
  <div class="native-options">
    <button
      type="button"
      class="button quiet selection"
      :aria-label="t.selection + ' · ' + options.model"
      aria-haspopup="dialog"
      @click="dialog = 'selection'"
    >
      <span class="truncate"
        >{{ options.model }}<template v-if="options.effort"> · {{ options.effort }}</template></span
      >
    </button>
    <button
      type="button"
      class="button quiet access"
      :aria-label="t.access + ' · ' + t.profiles[profile]"
      aria-haspopup="dialog"
      @click="dialog = 'access'"
    >
      {{ t.profiles[profile] }}
    </button>
    <ModalDialog
      v-if="dialog"
      class="modal-dialog form-dialog option-dialog"
      :aria-label="t[dialog]"
      return-focus
      @close="dialog = undefined"
    >
      <h1>{{ t[dialog] }}</h1>
      <template v-if="dialog === 'selection'">
        <p v-if="active">{{ t.pending }}</p>
        <label class="field"
          ><span class="caption">{{ t.model }}</span>
          <select :value="options.model" @change="choose">
            <option v-for="item in capabilities.models" :key="item.id" :value="item.id">{{ item.id }}</option>
          </select></label
        >
        <label class="field"
          ><span class="caption">{{ t.effort }}</span>
          <select v-model="options.effort" :disabled="!model?.efforts.length" @change="adjustment = undefined">
            <option v-if="!model?.defaultEffort" :value="null">{{ t.unknown }}</option>
            <option v-for="effort in model?.efforts" :key="effort" :value="effort">{{ effort }}</option>
          </select></label
        >
        <p v-if="adjustment" role="status">{{ t[adjustment] }}</p>
      </template>
      <template v-else>
        <p v-if="active">{{ t.locked }}</p>
        <label v-for="(label, key) in t.profiles" :key="key"
          ><input
            type="radio"
            name="profile"
            :checked="profile === key"
            :disabled="!!active || (key === 'approval' && !allowed)"
            @change="changeProfile(key)"
          />
          {{ label }}</label
        >
        <p v-if="!allowed">{{ t.unavailable }}</p>
      </template>
      <button class="button close" type="button" @click="dialog = undefined">{{ t.close }}</button>
    </ModalDialog>
  </div>
</template>
<style scoped>
.native-options {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  gap: 4px;
  flex-wrap: wrap;
}
.native-options > .button {
  max-width: 100%;
  padding: 3px 6px;
  font-size: var(--text-m);
  color: var(--muted);
  min-height: 28px;
}
.selection {
  min-width: 0;
}
.option-dialog[open] {
  width: min(380px, calc(100vw - 32px));
  display: grid;
  gap: 14px;
  padding: 20px;
}
h1,
p {
  margin: 0;
  overflow-wrap: anywhere;
}
h1 {
  font-size: var(--text-l);
}
p {
  color: var(--muted);
  font-size: var(--text-m);
}
select {
  min-width: 0;
  width: 100%;
}
.close {
  justify-self: end;
}
</style>
