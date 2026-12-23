<script setup lang="ts">
import { initialProbe } from '../../../studio/marking-probe'
import MarkingDraft from './MarkingDraft.vue'
import { validMarkingGap } from '../../../../../shared/studio/marking-contract'
import MarkingParameter from './MarkingParameter.vue'
import { computed, ref, watch } from 'vue'
import RuleActivation from './RuleActivation.vue'
import MarkingExplanation from './MarkingExplanation.vue'
import RuleComparison from './RuleComparison.vue'
import { markingTable } from '../../../../../shared/studio/marking-definition'
import { THRESHOLDS } from '../../../../../shared/studio/marking-rule'
import type { ProductModel, ProductView } from '../../../../../shared/studio/product-model'
import { useProductMessages } from '../../../composables/use-product-messages'
import RuleEditor from './RuleEditor.vue'
const props = defineProps<{
  model: ProductModel
  revision?: number
  active: ProductView['active']
  environment?: string | undefined
  dirty: boolean
  openGroup?: string | undefined
}>()
const emit = defineEmits<{
  edit: [model: ProductModel]
  select: [copy: boolean]
  dirty: [value: boolean]
  blocked: []
}>()
// Beide Eingaben teilen denselben vorläufigen Fehler. Speichern und
// Aktivieren sehen weiterhin ausschließlich die validierte Kopie.
const probe = ref(initialProbe())
watch(
  () => props.environment,
  () => {
    probe.value = initialProbe()
  },
  { flush: 'sync' }
)
const pendingGap = ref<number>()
const gapInvalid = computed(() => pendingGap.value !== undefined)
watch(
  () => [props.environment, props.model.copy],
  () => {
    pendingGap.value = undefined
  }
)
const standard = ref(!props.openGroup)
function editorState(state: { dirty: boolean; standard: boolean }) {
  standard.value = state.standard
  emit('dirty', state.dirty)
}
const t = useProductMessages()
const copy = computed(() => props.model.copy)
const disabled = computed(() => props.dirty || gapInvalid.value || !standard.value)
const minimum = computed(() => copy.value?.gap ?? THRESHOLDS.gap)
const incompatible = computed(() => !!copy.value && copy.value.major !== markingTable.version.major)
const visibleDraft = computed(() => showMarking.value && !incompatible.value)
const showMarking = computed(() => standard.value || incompatible.value)
const preview = computed(() => ({
  gap: pendingGap.value ?? minimum.value,
  variant: copy.value ? t.value.copy : t.value.original,
  activeGap: props.environment ? (props.active?.gap ?? THRESHOLDS.gap) : undefined
}))
const rows = computed(() => {
  const base: { label: string; gap: number }[] = [{ label: t.value.original, gap: THRESHOLDS.gap }]
  if (copy.value) {
    base.push({ label: t.value.copy, gap: copy.value.gap })
    if (incompatible.value || copy.value.base !== THRESHOLDS.gap)
      base.unshift({ label: t.value.baseline, gap: copy.value.base })
  }
  return base
})
function editDraft(raw: string | undefined) {
  if (gapInvalid.value) return
  const next = { ...props.model }
  if (raw === undefined) delete next.decisionDraft
  else next.decisionDraft = raw
  emit('edit', next)
}
function change(gap: number) {
  pendingGap.value = validMarkingGap(gap) ? undefined : gap
  if (gapInvalid.value || incompatible.value) return
  emit('edit', {
    ...props.model,
    copy: { major: markingTable.version.major, base: copy.value?.base ?? THRESHOLDS.gap, gap }
  })
}
</script>
<template>
  <section class="variants">
    <div v-if="showMarking" class="marking">
      <MarkingParameter
        :copy="copy"
        :pending-gap="pendingGap"
        :gap-invalid="gapInvalid"
        :incompatible="incompatible"
        @gap="change"
      />
      <RuleComparison v-if="!gapInvalid" :rows="rows" />
      <MarkingExplanation v-model:probe="probe" v-if="!incompatible" :key="environment ?? ''" v-bind="preview" />
      <RuleActivation
        v-if="environment"
        :copy="copy"
        :active="active"
        :incompatible="incompatible"
        :dirty="dirty"
        :disabled="disabled"
        @select="(value) => emit('select', value)"
      />
    </div>
    <MarkingDraft
      v-model:probe="probe"
      v-if="visibleDraft"
      v-show="!gapInvalid"
      :inert="gapInvalid"
      :key="JSON.stringify([environment, revision])"
      :raw="model.decisionDraft"
      :gap="minimum"
      @edit="editDraft"
    />
    <RuleEditor
      v-if="!incompatible"
      :environment="environment"
      :groups="model.groups"
      :minimum-gap="minimum"
      :pending-gap="pendingGap"
      :open-group="openGroup"
      @state="editorState"
      @blocked="emit('blocked')"
      @gap="change"
      @groups="(groups) => emit('edit', { ...model, groups })"
    />
  </section>
</template>
<style scoped>
.marking,
.variants {
  display: grid;
  min-width: 0;
  gap: 14px;
}
</style>
