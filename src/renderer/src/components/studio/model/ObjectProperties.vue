<script setup lang="ts">
import ObjectFormActions from './ObjectFormActions.vue'
import { computed, ref } from 'vue'
import { useObjectMessages } from '../../../composables/use-object-messages'
import {
  fieldKinds,
  nameIssue,
  fieldIssue,
  planType,
  newField,
  type ObjectModel,
  type ObjectType
} from '../../../../../shared/studio/ecs-objects'
const props = defineProps<{ data: ObjectModel; current?: ObjectType | undefined }>()
const emit = defineEmits<{ save: [model: string, id: string]; cancel: [] }>()
const t = useObjectMessages()
const draft = ref<ObjectType>(
  props.current
    ? { ...props.current, fields: props.current.fields.map((f) => ({ ...f })) }
    : { id: crypto.randomUUID(), title: '', fields: [] }
)
const plan = computed(() => planType(props.data, draft.value))
const titleIssue = computed(() => nameIssue(props.data.types, draft.value))
const issues = computed(() =>
  draft.value.fields.map((f) =>
    plan.value.missing.has(f.id) ? 'missing' : fieldIssue(props.data.types, draft.value.fields, f)
  )
)
const confirmed = ref(false)
const invalid = computed(
  () => !!titleIssue.value || issues.value.some(Boolean) || (plan.value.affected.length > 0 && !confirmed.value)
)
function move(index: number, offset: number) {
  const rows = draft.value.fields
  const [item] = rows.splice(index, 1)
  if (item) rows.splice(index + offset, 0, item)
}
function save() {
  const json = plan.value.save(confirmed.value)
  if (json) emit('save', json, draft.value.id)
}
</script>
<template>
  <form @submit.prevent="save" @input="confirmed = false">
    <label>{{ t.type }}<input v-model="draft.title" autofocus /></label>
    <small v-if="titleIssue">{{ t[titleIssue] }}</small>
    <fieldset v-for="(f, i) in draft.fields" :key="f.id">
      <legend>{{ t.properties }} {{ i + 1 }}</legend>
      <label>{{ t.field }}<input v-model="f.title" /></label>
      <label
        >{{ t.kind
        }}<select v-model="f.kind" @change="f.target = ''">
          <option v-for="kind in fieldKinds" :key="kind" :value="kind">{{ t.formats[kind] }}</option>
        </select></label
      >
      <label v-if="f.kind === 'reference'"
        >{{ t.target
        }}<select v-model="f.target">
          <option value="">{{ t.choose }}</option>
          <option v-for="type in data.types" :key="type.id" :value="type.id">{{ type.title }}</option>
        </select></label
      >
      <label><input type="checkbox" v-model="f.required" />{{ t.mandatory }}</label>
      <button type="button" :disabled="i === 0" @click="move(i, -1)">{{ t.up }}</button>
      <button type="button" :disabled="i === draft.fields.length - 1" @click="move(i, 1)">{{ t.down }}</button>
      <button
        type="button"
        @click="
          draft.fields.splice(i, 1);
          confirmed = false
        "
      >
        {{ t.remove }}
      </button>
      <small v-if="issues[i]">{{ t[issues[i]!] }}</small>
    </fieldset>
    <button
      type="button"
      @click="
        draft.fields.push(newField());
        confirmed = false
      "
    >
      {{ t.add }}
    </button>
    <div v-if="plan.affected.length" role="status">
      <p>{{ t.migration }} · {{ plan.affected.join(', ') }}</p>
      <label v-if="!plan.missing.size"><input type="checkbox" v-model="confirmed" @input.stop />{{ t.discard }}</label>
    </div>
    <ObjectFormActions :invalid="invalid" @cancel="emit('cancel')" />
  </form>
</template>
