<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useObjectMessages } from '../../../composables/use-object-messages'
import type { ObjectModel, ObjectType, ObjectField, ObjectEntry } from '../../../../../shared/studio/ecs-objects'
import ObjectEntryForm from './ObjectEntryForm.vue'
import ObjectEntryActions from './ObjectEntryActions.vue'
const props = defineProps<{
  data: ObjectModel
  type: ObjectType
  allowed?: readonly string[] | undefined
  displayRevision?: ReadonlyMap<string, string>
}>()
const emit = defineEmits<{ change: [json: string] }>()
const t = useObjectMessages()
const permitted = computed(() => (props.allowed ? new Set(props.allowed) : undefined))
const visible = computed(() => props.data.entries.filter((row) => !permitted.value || permitted.value.has(row.id)))
const targets = computed(() => new Map(visible.value.map((row) => [row.id, row])))
const items = computed(() => visible.value.filter((row) => row.type === props.type.id))
const search = ref('')
const field = ref('')
const order = ref(1)
const selected = ref('')
const index = ref<HTMLElement>()
const editing = ref(false)
const canEdit = computed(() => editing.value && !props.allowed)
const current = computed(() => items.value.find((row) => row.id === selected.value))

function revisionOf(row: ObjectEntry) {
  return props.displayRevision?.get(row.id) ?? row.revision
}
function display(row: ObjectEntry, f: ObjectField) {
  const value = row.values[f.id]
  if (!value) return ''
  if (f.kind === 'reference') {
    const target = targets.value.get(value)
    return target?.type === f.target ? target.title : t.value.hidden
  }
  if (f.kind === 'status' && (value === 'open' || value === 'active' || value === 'done')) return t.value[value]
  return value
}
const filtered = computed(() => {
  const query = search.value.trim().toLowerCase()
  const fields = props.type.fields.filter((f) => !field.value || f.id === field.value)
  return items.value
    .filter((row) => {
      if (!query || (!field.value && row.title.toLowerCase().includes(query))) return true
      return fields.some((f) => display(row, f).toLowerCase().includes(query))
    })
    .sort((a, b) => order.value * a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
})
let position = 0
function reset() {
  editing.value = false
  selected.value = ''
  position = 0
  search.value = ''
  field.value = ''
}
watch(permitted, reset)
watch(
  () => props.data,
  () => {
    if (!current.value && selected.value && !editing.value) reset()
    if (!props.type.fields.some((f) => f.id === field.value)) field.value = ''
  }
)
function open(id: string) {
  position = index.value?.scrollTop ?? 0
  selected.value = id
  editing.value = !id
}
async function back() {
  const id = selected.value
  editing.value = false
  selected.value = ''
  await nextTick()
  if (index.value) {
    index.value.scrollTop = position
    Array.from(index.value.querySelectorAll<HTMLButtonElement>('[data-id]'))
      .find((row) => row.dataset['id'] === id)
      ?.focus({ preventScroll: true })
  }
}
function save(row: ObjectEntry) {
  if (props.allowed) return
  const entries = props.data.entries.filter((e) => e.id !== row.id)
  emit('change', JSON.stringify({ ...props.data, entries: [...entries, row] }))
  selected.value = row.id
  editing.value = false
}
function remove(json: string) {
  if (props.allowed) return
  void back()
  emit('change', json)
}
</script>
<template>
  <ObjectEntryForm
    v-if="canEdit"
    :type="type"
    :current="current"
    :entries="visible"
    @cancel="editing = false"
    @save="save"
  />
  <article v-else-if="current">
    <button type="button" @click="back">{{ t.back }}</button>
    <h3>{{ current.title }}</h3>
    <p>{{ t.revision }} {{ revisionOf(current) }}</p>
    <dl>
      <template v-for="f in type.fields" :key="f.id"
        ><dt>{{ f.title }}</dt>
        <dd>{{ display(current, f) }}</dd></template
      >
    </dl>
    <ObjectEntryActions
      :current="current"
      :data="data"
      :read-only="!!allowed"
      @edit="editing = true"
      @remove="remove"
    />
  </article>
  <template v-else>
    <header>
      <strong aria-live="polite">{{ t.entries }} · {{ filtered.length }}</strong>
      <button type="button" v-if="!allowed" @click="open('')">{{ t.newEntry }}</button>
      <small v-else>{{ t.readOnly }}</small>
    </header>
    <nav :aria-label="t.entries">
      <label>{{ t.search }}<input type="search" v-model="search" /></label>
      <label
        >{{ t.filter
        }}<select v-model="field">
          <option value="">{{ t.all }}</option>
          <option v-for="f in type.fields" :key="f.id" :value="f.id">{{ f.title }}</option>
        </select></label
      >
      <label
        >{{ t.order
        }}<select v-model="order">
          <option :value="1">{{ t.ascending }}</option>
          <option :value="-1">{{ t.descending }}</option>
        </select></label
      >
    </nav>
    <div class="entry-list" ref="index">
      <button v-for="row in filtered" :key="row.id" type="button" :data-id="row.id" @click="open(row.id)">
        <strong>{{ row.title }}</strong><span>{{ t.revision }} {{ revisionOf(row) }}</span>
      </button>
      <p v-if="!filtered.length">{{ t.empty }}</p>
    </div>
  </template>
</template>
<style scoped>
.entry-list {
  display: grid;
  gap: 4px;
  max-height: 24rem;
  overflow: auto;
  align-content: start;
}
.entry-list button {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  text-align: start;
}
span,
dt {
  color: var(--muted);
}
span {
  overflow-wrap: anywhere;
  min-width: 0;
}
article {
  overflow-wrap: anywhere;
}
dd {
  margin: 4px 0 12px;
}
</style>
