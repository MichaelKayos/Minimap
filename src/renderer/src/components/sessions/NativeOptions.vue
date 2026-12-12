<script setup lang="ts">
import { computed, ref } from 'vue'
import type { NativeDraft } from '../../../../shared/contract/native'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import NativeModel from './NativeModel.vue'
import { canApprove } from '../../sessions/native-options'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ capabilities: NativeCapabilities; snapshot: NativeSnapshot }>()
const options = defineModel<NativeDraft['options']>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const dialog = ref<'selection' | 'access'>()
const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot.config : undefined))
const allowed = computed(() => canApprove(props.capabilities))
const accessChoices = computed(() => ({ approval: !!active.value || !allowed.value, 'read-only': !!active.value }))
const modelName = computed(() => [options.value.model, options.value.effort].filter(Boolean).join(' · '))
const profile = computed(() => active.value?.profile ?? options.value.profile)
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
      :aria-label="t.selection + ' · ' + modelName"
      :title="t.selection + ' · ' + modelName"
      aria-haspopup="dialog"
      @click="dialog = 'selection'"
    >
      <span class="truncate">{{ modelName }}</span>
    </button>
    <button
      type="button"
      class="button quiet access"
      :aria-label="t.access + ' · ' + t.profiles[profile]"
      :title="t.access + ' · ' + t.profiles[profile]"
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
        <NativeModel :pending="!!active" v-model="options" :capabilities="capabilities" />
      </template>
      <template v-else>
        <p v-if="active">{{ t.locked }}</p>
        <label v-for="(label, key) in t.profiles" :key="key"
          ><input
            type="radio"
            name="profile"
            :checked="profile === key"
            :disabled="accessChoices[key]"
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
.native-options > .button::after {
  content: '';
  width: 5px;
  height: 5px;
  flex: none;
  border-right: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  transform: translateY(-1px) rotate(45deg);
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

.close {
  justify-self: end;
}
</style>
