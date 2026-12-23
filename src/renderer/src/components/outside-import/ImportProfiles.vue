<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useImportStore } from '../../stores/outside-import'
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
const id = ref('')
const name = ref('')
const global = ref(false)
const budget = ref(2000)
watch(
  () => store.state?.budget,
  (value) => {
    if (value !== undefined) budget.value = value / 1000000
  },
  { immediate: true }
)
function choose() {
  const profile = store.state?.profiles.find((p) => p.id === id.value)
  name.value = profile?.name ?? ''
  global.value = profile?.global ?? false
  if (profile) store.options = structuredClone(profile.options)
}
async function save() {
  const key = id.value || crypto.randomUUID()
  if (await store.saveProfile(key, name.value.trim(), global.value)) id.value = key
}
async function remove() {
  await store.control(id.value, 'removeProfile')
  if (!store.reason) {
    id.value = ''
    choose()
  }
}
</script>
<template>
  <details>
    <summary>{{ t.profiles }}</summary>
    <div>
      <label
        >{{ t.profile
        }}<select v-model="id" data-import="profile" @change="choose">
          <option value="">{{ t.newProfile }}</option>
          <option v-for="profile in store.state?.profiles" :key="profile.id" :value="profile.id">
            {{ profile.name }} · {{ profile.global ? t.global : t.local }}
          </option>
        </select></label
      >
      <label>{{ t.name }}<input v-model="name" maxlength="100" /></label>
      <label class="scope"><input type="checkbox" v-model="global" /> {{ t.global }}</label>
      <button type="button" class="button" data-import="save" :disabled="!name.trim()" @click="save">
        {{ t.save }}
      </button>
      <button v-if="id" type="button" class="button" @click="remove">{{ t.remove }}</button>
    </div>
    <div>
      <label
        >{{ t.conflict }}
        <select v-model="store.options.conflict">
          <option v-for="(label, key) in t.choices" :key="key" :value="key">{{ label }}</option>
        </select></label
      >
    </div>
    <div>
      <label>{{ t.budget }} <input type="number" min="1" step="1" v-model.number="budget" /></label>
      <button
        type="button"
        class="button"
        :disabled="!(budget > 0) || !Number.isSafeInteger(budget * 1000000) || budget * 1000000 === store.state?.budget"
        @click="store.setBudget(budget * 1000000)"
      >
        {{ t.save }}
      </button>
    </div>
  </details>
</template>
<style scoped>
div {
  display: flex;
  align-items: end;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}
label:not(.scope) {
  display: grid;
  gap: 4px;
  max-width: 100%;
}
select,
input {
  min-width: 0;
}
</style>
