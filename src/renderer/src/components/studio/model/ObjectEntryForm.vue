<script setup lang="ts">
import ObjectFormActions from './ObjectFormActions.vue'
import ObjectValueInput from './ObjectValueInput.vue'
import { computed, ref } from 'vue'
import { useObjectMessages } from '../../../composables/use-object-messages'
import { valueIssue, type ObjectEntry, type ObjectType } from '../../../../../shared/studio/ecs-objects'
const props = defineProps<{ type: ObjectType; current?: ObjectEntry | undefined; entries: ObjectEntry[] }>()
const emit = defineEmits<{ save: [row: ObjectEntry]; cancel: [] }>()
const t = useObjectMessages()
const basis = () => JSON.stringify([props.type, props.current])
const before = basis()
const changed = computed(() => basis() !== before)
const title = ref(props.current?.title ?? '')
const values = ref<Record<string, string>>({ ...props.current?.values })

const issues = computed(() => props.type.fields.map((f) => valueIssue(props.entries, f, values.value[f.id])))
const invalid = computed(() => changed.value || !title.value.trim() || issues.value.some(Boolean))
function save() {
  if (invalid.value) return
  emit('save', {
    type: props.type.id,
    id: props.current?.id ?? crypto.randomUUID(),
    title: title.value.trim(),
    revision: (props.current?.revision ?? 0) + 1,
    values: values.value
  })
}
</script>
<template>
  <form @submit.prevent="save">
    <p v-if="changed" role="alert">{{ t.changed }}</p>
    <label>{{ t.name }}<input v-model="title" required /></label>
    <label v-for="(f, i) in type.fields" :key="f.id">
      {{ f.title }}
      <ObjectValueInput :f="f" :entries="entries" v-model="values[f.id]" />
      <span v-if="f.required">{{ t.mandatory }}</span>
      <small v-if="issues[i]">{{ t[issues[i]!] }}</small>
    </label>
    <ObjectFormActions :invalid="invalid" @cancel="emit('cancel')" />
  </form>
</template>
