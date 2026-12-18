<script setup lang="ts">
import { computed, useId, shallowRef } from 'vue'
import type { InventoryRecord } from '../../../../shared/sessions/native-inventory'
import NativeExtensionDialog from './NativeExtensionDialog.vue'
import { X, RefreshCw } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import { useNativeInventory, type InventoryProps } from '../../composables/use-native-inventory'
import { tools } from '../../sessions/native-inventory'
import { providerName } from '../../sessions/session-identity'
import NativeInventorySection from './NativeInventorySection.vue'
import NativeInventorySkills from './NativeInventorySkills.vue'
import ModalDialog from '../ui/ModalDialog.vue'
const props = defineProps<InventoryProps>()
const emit = defineEmits<{ close: [] }>()
const heading = useId()
const messages = useMessages()
const t = computed(() => messages.value.nativeInventory)
const {
  current,
  state,
  catalog,
  skills,
  problem,
  canCheck,
  canShare,
  launching,
  refresh,
  check,
  terminal,
  instruction,
  addSkill
} = useNativeInventory(props, () => emit('close'))
const provider = computed(() => providerName(props.snapshot.providerId, messages.value.providerSettings))
const available = computed(() => tools(props.capabilities, props.draft, props.snapshot, t.value))
const supported = computed(() => props.capabilities?.features.skills === 'confirmed')
const server = shallowRef<InventoryRecord>()
const canUse = computed(
  () =>
    !!current.value &&
    !props.viewOnly &&
    !props.draft.planning &&
    props.snapshot.phase === 'free' &&
    props.draft.options?.profile === 'approval' &&
    !!props.draft.options.shell &&
    props.capabilities?.features['command-approval'] === 'confirmed'
)
const sections = ['instructions', 'mcp', 'plugins', 'memory'] as const
const issue = computed(() => (problem.value === 'limit' ? messages.value.nativeReferences.limit : t.value.blocked))
</script>
<template>
  <ModalDialog class="modal-dialog native-inventory" :aria-labelledby="heading" return-focus @close="emit('close')">
    <header>
      <h1 :id="heading">{{ t.title }}</h1>
      <button
        type="button"
        class="icon-button"
        :title="t.refresh"
        :aria-label="t.refresh"
        :disabled="state === 'loading'"
        @click="refresh"
      >
        <RefreshCw :size="15" aria-hidden="true" />
      </button>
      <button type="button" class="icon-button" :aria-label="t.close" @click="emit('close')">
        <X :size="16" aria-hidden="true" />
      </button>
    </header>
    <div class="content">
      <h2>{{ provider }} · {{ t.tools }}</h2>
      <p>{{ t.headline }}</p>
      <ul class="tools">
        <li v-for="tool in available" :key="tool.name">
          <div>{{ tool.name }} <small>{{ tool.source }}</small></div>
          <span>{{ t.states[tool.state] }}</span>
        </li>
      </ul>
      <p v-if="state !== 'ready'" role="status">{{ state === 'loading' ? t.loading : t.failed }}</p>
      <template v-if="current">
        <p v-if="current.partial" role="status">{{ t.partial }}</p>
        <NativeInventorySection section="skills" :inventory="current" :draft="draft" :can-share="false">
          <NativeInventorySkills
            :catalog="catalog"
            :skills="skills"
            :draft="draft"
            :supported="supported"
            :can-check="canCheck"
            @check="check"
            @add="addSkill"
          />
        </NativeInventorySection>
        <NativeInventorySection
          v-for="section in sections"
          :key="section"
          :section="section"
          :inventory="current"
          :draft="draft"
          :can-share="canShare"
          :can-use="canUse"
          @inspect="server = $event"
          @include="instruction"
        />
      </template>
    </div>
    <p v-if="problem" role="alert">{{ issue }}</p>
    <footer v-if="current">
      <p>{{ t.handoff }}</p>
      <button type="button" class="button" :disabled="launching" @click="terminal">{{ t.terminal }}</button>
    </footer>
  </ModalDialog>
  <NativeExtensionDialog
    v-if="server"
    :server="server"
    :draft="draft"
    :snapshot="snapshot"
    :enabled="canUse"
    @proposed="emit('close')"
    @close="server = undefined"
  />
</template>
<style scoped>
.native-inventory {
  width: min(540px, 94vw);
  max-height: 88vh;
  box-sizing: border-box;
  padding: 0;
  white-space: normal;
  line-height: 1.45;
  font-size: var(--text-m);
  color: var(--text);
  overflow-wrap: anywhere;
}
.native-inventory[open] {
  display: flex;
  flex-direction: column;
}
header,
footer,
.native-inventory :deep(li) {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
  min-width: 0;
}
header,
footer {
  padding: 12px 18px;
  flex: none;
}
header {
  border-bottom: 1px solid var(--line);
}
footer {
  border-top: 1px solid var(--line);
  flex-wrap: wrap;
}
footer p {
  flex: 1;
  min-width: 180px;
}
h1,
h2 {
  font-size: var(--text-base);
  font-weight: 600;
  margin: 0;
}
h1 {
  margin-right: auto;
}
.content {
  padding: 14px 18px;
  overflow: auto;
  min-height: 0;
}
.native-inventory :deep(details) {
  border-top: 1px solid var(--line);
  padding-block: 8px;
}
.native-inventory :deep(summary) {
  cursor: pointer;
  font-weight: 600;
  padding-block: 4px;
}
.native-inventory :deep(summary span) {
  margin-inline-start: 6px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.native-inventory :deep(p) {
  margin: 5px 0;
  color: var(--muted);
}
.native-inventory :deep(ul) {
  list-style: none;
  padding: 0;
  margin: 6px 0;
}
.native-inventory :deep(li) {
  padding-block: 4px;
}
.native-inventory :deep(li span),
.native-inventory :deep(small) {
  color: var(--muted);
  font-size: var(--text-s);
  display: block;
}
.native-inventory :deep(li span) {
  text-align: end;
}
.native-inventory :deep(.button) {
  padding: 4px 8px;
  min-height: 28px;
  font-size: var(--text-s);
  flex: none;
}
.native-inventory [role='alert'] {
  padding: 4px 18px;
  color: var(--red);
}
</style>
