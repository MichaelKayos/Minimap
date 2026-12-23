<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useObjectMessages } from '../../../composables/use-object-messages'
import { readObjects } from '../../../../../shared/studio/ecs-objects'
import ObjectProperties from './ObjectProperties.vue'
import ObjectSelector from './ObjectSelector.vue'
import ObjectIndex from './ObjectIndex.vue'
const props = defineProps<{
  environment?: string | undefined
  model: string
  selected?: string | undefined
  allowed?: readonly string[] | undefined
}>()
const emit = defineEmits<{ change: [model: string]; select: [id: string] }>()
const t = useObjectMessages()
const data = computed(() => readObjects(props.model))
const chosen = ref(props.selected)
const editing = ref<'new' | 'edit'>()
const current = computed(() => data.value?.types.find((row) => row.id === chosen.value) ?? data.value?.types[0])
const canCreate = computed(() => !props.allowed && !editing.value)
const canEdit = computed(() => current.value && canCreate.value)
const showEditor = computed(() => editing.value && !props.allowed)
const editorKey = computed(() => current.value?.id ?? 'new')
const editTarget = computed(() => (editing.value === 'edit' ? current.value : undefined))
const indexed = computed(() => (editing.value ? undefined : current.value))
watch(
  () => props.selected,
  (id) => (chosen.value = id)
)
watch(
  () => [props.environment, props.allowed, props.model],
  () => (editing.value = undefined)
)
function choose(id: string) {
  chosen.value = id
  editing.value = undefined
  emit('select', id)
}
function save(json: string, id: string) {
  emit('change', json)
  choose(id)
}
</script>
<template>
  <section v-if="data" class="objects">
    <header>
      <span v-if="!environment">{{ t.example }}</span>
      <ObjectSelector :current="current" :types="data.types" @select="choose" />
      <button v-if="canCreate" type="button" @click="editing = 'new'">{{ t.newType }}</button>
      <button v-if="canEdit" type="button" @click="editing = 'edit'">{{ t.properties }}</button>
    </header>
    <ObjectProperties
      v-if="showEditor"
      :key="editorKey"
      :current="editTarget"
      :data="data"
      @save="save"
      @cancel="editing = undefined"
    />
    <ObjectIndex
      v-if="indexed"
      :key="JSON.stringify([environment, indexed.id])"
      :data="data"
      :type="indexed"
      :allowed="allowed"
      @change="emit('change', $event)"
    />
  </section>
  <p v-else role="alert">{{ t.invalid }}</p>
</template>
<style scoped src="./object-controls.css"></style>
