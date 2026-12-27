<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { blocks, invoke, revision } from './ecs'
import { fieldsFor, records, recordAction } from './eintraege'

const props = defineProps<{ en: boolean }>()
const emit = defineEmits<{ use: [id: number] }>()
const l = (de: string, en: string) => (props.en ? en : de)
const chosen = ref('Projektdatei')
const filter = ref('')
const types = computed(() => [
  ...new Set(
    [...blocks.value]
      .sort((a, b) => Number(b.id >= 1000) - Number(a.id >= 1000) || a.entity.localeCompare(b.entity, 'de'))
      .map((b) => b.entity)
  )
])
const current = computed(() => (types.value.includes(chosen.value) ? chosen.value : types.value[0]!))
const related = computed(() => blocks.value.filter((item) => item.entity === current.value))
const fields = computed(() => fieldsFor(related.value.map((b) => b.component)))
const items = computed(() => records.value.filter((item) => item.entity === current.value))
const search = ref('')
const filtered = computed(() =>
  items.value.filter((item) =>
    [item.name, ...item.values].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())
  )
)
const id = ref<number>()
const entry = computed(() => items.value.find((item) => item.id === id.value))
const name = ref('')
const values = ref<string[]>([])
const editing = ref(false)
const removing = ref(false)
const version = ref(0)
const message = ref('')
const creating = ref(false)
const draft = ref({ entity: '', component: '', system: '' })
const detail = ref<'entries' | 'fields' | 'actions'>('entries')
const tabs = {
  entries: l('Einträge', 'Entries'),
  fields: l('Eigenschaften', 'Properties'),
  actions: l('Aktionen', 'Actions')
}
function select(value: number | undefined) {
  id.value = value
  editing.value = false
  removing.value = false
  message.value = ''
}
watch(current, () => {
  search.value = ''
  select(undefined)
  detail.value = 'entries'
})
function edit(create: boolean) {
  if (create) select(undefined)
  name.value = entry.value?.name ?? ''
  const original = entry.value
  version.value = original?.revision ?? 0
  values.value = fields.value.map((field) => original?.values[original.fields.indexOf(field)] ?? '')
  editing.value = true
}
function save() {
  const response = recordAction(
    id.value === undefined ? 'create' : 'update',
    { entity: current.value, id: id.value, revision: version.value, name: name.value, values: values.value },
    blocks.value
  )
  if (response.entry) {
    select(response.entry.id)
    message.value = l('Gespeichert', 'Saved')
  } else message.value = l('Der Stand hat sich geändert. Eintrag neu öffnen.', 'Revision changed. Reopen this entry.')
}
function remove() {
  const response = recordAction(
    'delete',
    { entity: current.value, id: id.value, revision: version.value },
    blocks.value
  )
  if (response.deleted) {
    select(undefined)
    message.value = l('Eintrag gelöscht', 'Entry deleted')
  } else message.value = l('Der Stand hat sich geändert. Löschen abgebrochen.', 'Revision changed. Deletion cancelled.')
}
function createType() {
  const type = draft.value.entity.trim()
  if (types.value.includes(type)) {
    message.value = l('Diesen Objektnamen gibt es bereits.', 'This object name already exists.')
    return
  }
  const before = revision.value
  invoke('register', { block: draft.value, revision: before })
  if (before === revision.value) {
    message.value = l('Bitte eindeutige Namen verwenden.', 'Choose unique names.')
    return
  }
  filter.value = ''
  chosen.value = type
  creating.value = false
  draft.value = { entity: '', component: '', system: '' }
}
</script>
<template>
  <div class="objects">
    <aside>
      <button
        class="button new-type"
        :disabled="editing"
        @click="
          creating = true;
          message = ''
        "
      >
        + {{ l('Neues Objekt', 'New object') }}
      </button>
      <input
        v-model="filter"
        type="search"
        :placeholder="l('Objekt suchen', 'Search objects')"
        :aria-label="l('Objekt suchen', 'Search objects')"
      />
      <div class="scroll">
        <button
          v-for="type in types.filter((x) => x.toLowerCase().includes(filter.toLowerCase()))"
          :key="type"
          class="item"
          :disabled="editing"
          :aria-pressed="!creating && type === current"
          @click="
            chosen = type;
            creating = false
          "
        >
          {{ type }} <span>{{ records.filter((r) => r.entity === type).length }}</span>
        </button>
        <p v-if="!types.some((x) => x.toLowerCase().includes(filter.toLowerCase()))">
          {{ l('Keine Treffer', 'No matches') }}
        </p>
      </div>
    </aside>
    <section>
      <form v-if="creating" class="inspector" @submit.prevent="createType">
        <h2>{{ l('Was möchtest du verwalten?', 'What are you managing?') }}</h2>
        <label
          >{{ l('Objekt', 'Object')
          }}<input v-model.trim="draft.entity" placeholder="Kundenanfrage" maxlength="100" required
        /></label>
        <label
          >{{ l('Eigenschaften, durch Kommas getrennt', 'Properties, separated by commas')
          }}<input v-model.trim="draft.component" placeholder="Absender, Frist, Status" maxlength="100" required
        /></label>
        <label
          >{{ l('Welche Aktion gehört dazu?', 'What should happen to the object?')
          }}<input v-model.trim="draft.system" placeholder="Anfrage beantworten" maxlength="100" required
        /></label>
        <div class="toolbar">
          <button class="button primary" :disabled="!draft.component.split(',').some((s) => s.trim())">
            {{ l('Objekt mit Aktion anlegen', 'Create object with action') }}</button
          ><button
            type="button"
            class="button"
            @click="
              creating = false;
              message = ''
            "
          >
            {{ l('Abbrechen', 'Cancel') }}
          </button>
        </div>
      </form>
      <template v-else>
        <h2>{{ current }}</h2>
        <div class="toolbar">
          <button
            v-for="(label, key) in tabs"
            :key="key"
            class="button"
            :disabled="editing"
            :aria-pressed="key === detail"
            @click="
              detail = key;
              message = ''
            "
          >
            {{ label }} {{ key === 'entries' ? items.length : key === 'fields' ? fields.length : related.length }}
          </button>
        </div>
        <template v-if="detail === 'entries'">
          <template v-if="!editing">
            <div class="toolbar">
              <button
                class="button primary new-entry"
                @click="
                  search = '';
                  edit(true)
                "
              >
                + {{ l('Eintrag anlegen', 'Add entry') }}
              </button>
              <input
                v-if="items.length > 1"
                v-model="search"
                class="entry-filter"
                :aria-label="l('Einträge filtern', 'Filter entries')"
                :placeholder="l('Einträge filtern', 'Filter entries')"
                type="search"
                @input="select(undefined)"
              />
            </div>
            <p v-if="!items.length">{{ l('Noch keine Einträge.', 'No entries yet.') }}</p>
            <p v-else-if="!filtered.length">{{ l('Keine passenden Einträge.', 'No matching entries.') }}</p>
            <button
              v-for="item in filtered"
              :key="item.id"
              class="item record"
              :aria-pressed="id === item.id"
              @click="select(item.id)"
            >
              {{ item.name }} <span>#{{ item.id }}</span>
            </button>
            <div v-if="entry" class="inspector">
              <h2>{{ entry.name }}</h2>
              <p v-for="(field, i) in entry.fields" :key="field"><b>{{ field }}</b> · {{ entry.values[i] || '—' }}</p>
              <div v-if="removing" class="toolbar">
                {{ l('Diesen Eintrag löschen?', 'Delete this entry?') }}
                <button class="button confirm-delete" @click="remove">
                  {{ l('Löschen bestätigen', 'Confirm deletion') }}
                </button>
                <button class="button" @click="removing = false">{{ l('Abbrechen', 'Cancel') }}</button>
              </div>
              <div v-else class="toolbar">
                <button class="button edit" @click="edit(false)">{{ l('Bearbeiten', 'Edit') }}</button>
                <button
                  class="button delete"
                  @click="
                    version = entry.revision;
                    removing = true
                  "
                >
                  {{ l('Löschen', 'Delete') }}
                </button>
              </div>
            </div>
          </template>
          <form v-else class="inspector" @submit.prevent="save">
            <label>{{ l('Bezeichnung', 'Name') }}<input v-model.trim="name" required maxlength="120" /></label>
            <label v-for="(field, i) in fields" :key="field"
              >{{ field }}<input v-model="values[i]" maxlength="500"
            /></label>
            <div class="toolbar">
              <button class="button primary" :disabled="!name">{{ l('Speichern', 'Save') }}</button>
              <button type="button" class="button" @click="select(id)">{{ l('Abbrechen', 'Cancel') }}</button>
            </div>
          </form>
        </template>
        <template v-else-if="detail === 'fields'">
          <details v-for="field in fields" :key="field" class="inspector field" :open="fields.length === 1">
            <summary>{{ field }} · Text</summary>
            <p>
              {{ current }} · {{ items.filter((item) => item.values[item.fields.indexOf(field)]).length }}
              {{ l('Einträge mit Wert', 'entries with values') }}
            </p>
            <button
              v-for="part in related.filter((part) => fieldsFor([part.component]).includes(field))"
              :key="part.id"
              class="button"
              @click="detail = 'actions'"
            >
              {{ part.system }} →
            </button>
          </details>
        </template>
        <details v-for="item in related" v-else :key="item.id" open class="inspector">
          <summary>{{ item.system }}</summary>
          <p>{{ l('Benötigt', 'Requires') }} · {{ item.component }}</p>
          <button class="button" @click="emit('use', item.id)">{{ l('Im Ablauf ansehen', 'View in flow') }} →</button>
        </details>
      </template>
      <p role="status">{{ message }}</p>
    </section>
  </div>
</template>
<style scoped>
.objects {
  display: grid;
  grid-template-columns: minmax(180px, 26%) 1fr;
  gap: 24px;
  max-width: 1120px;
}
.objects input {
  display: block;
  width: 100%;
  margin: 8px 0;
}
.objects .item span {
  float: right;
}
.objects .inspector {
  margin-top: 12px;
}
.objects section {
  min-width: 0;
  overflow-wrap: anywhere;
}
@media (max-width: 760px) {
  .objects {
    grid-template-columns: 1fr;
    gap: 8px;
  }
  .objects .scroll {
    max-height: 120px;
  }
  .objects aside {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px;
    align-items: center;
  }
  .objects .scroll {
    grid-column: 1/-1;
  }
}
</style>
