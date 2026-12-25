<script setup lang="ts">
// Entwurf der Ansicht „Autopiloten“: Liste, Vorlagen und der Dialog zum Einrichten. Der Zustand kommt aus dem Panel.
import { computed, ref, shallowRef, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import AutopilotDialog from './AutopilotDialog.vue'
import AutopilotZeile from './AutopilotZeile.vue'
import { many, proposal, running, templates, workflows, type Autopilot } from './daten'
import { describe } from './katalog'
import StapelListe from './StapelListe.vue'
import { fremde, mitFastlane, stapel, vieleEintraege, type Eintrag, type Fremd } from './stapel'

const { state, load, isOn } = useClickdummy()
const items = ref<Autopilot[]>([])
const stack = ref<Eintrag[]>([])
const others = ref<Fremd[]>([])
const editing = shallowRef<{ item: Autopilot; existing: boolean; picking?: boolean }>()
const open = templates[0]!
const own: Autopilot = { ...open, id: 'eigener', name: '', where: {}, finish: ['Workflow beendet'], workflow: workflows[3]! }

watch(
  state,
  (name) => {
    editing.value = undefined
    if (name === 'leer' || name === 'einrichten' || name === 'ereignis') items.value = []
    else items.value = load ? [...many] : [...running]
    const stacked = name === 'stapel' || name === 'fastlane'
    stack.value = stacked ? structuredClone(load ? vieleEintraege : name === 'fastlane' ? mitFastlane : stapel) : []
    others.value = stacked ? [...fremde] : []
    if (name === 'fastlane')
      items.value = [
        { ...running[0]!, run: 'PR 352 · Absturz beim Öffnen großer Dateien · 3 Min.' },
        ...running.slice(1)
      ]
    if (name === 'einrichten') editing.value = { item: open, existing: false }
    if (name === 'ereignis') editing.value = { item: open, existing: false, picking: true }
    if (name === 'eigener') editing.value = { item: own, existing: false, picking: true }
    if (name === 'vorschlag') items.value = [proposal, ...items.value]
  },
  { immediate: true }
)

const missing = computed(() => templates.filter((template) => !items.value.some((item) => item.id === template.id)))
const github = computed(() => {
  if (isOn('abgemeldet')) return 'GitHub · nicht angemeldet'
  return isOn('offline') ? 'GitHub · nicht erreichbar · Stand von 08:12' : 'GitHub · Stand von eben'
})
function save(item: Autopilot) {
  const at = items.value.findIndex((entry) => entry.id === item.id)
  if (at < 0) items.value.push(item)
  else items.value.splice(at, 1, item)
  editing.value = undefined
}
function remove(id: string) {
  items.value = items.value.filter((item) => item.id !== id)
  editing.value = undefined
}
function toggle(item: Autopilot, on: boolean) {
  item.status = on ? 'waiting' : 'off'
}
/** Der Vorrang ordnet neu; angehalten wird erst, wenn ein Autopilot ihn aufnimmt. */
function setFastlane(number: number, on: boolean) {
  const changed = stack.value.map((item) => (item.number === number ? { ...item, fastlane: on } : item))
  stack.value = [...changed.filter((item) => item.fastlane), ...changed.filter((item) => !item.fastlane)]
}
function release(number: number) {
  stack.value = stack.value.filter((item) => item.number !== number)
  others.value = others.value.filter((item) => item.number !== number)
}
const setUp = (item: Autopilot) => (editing.value = { item, existing: false })
</script>
<template>
  <section class="page autopilots">
    <header>
      <div class="title-row">
        <h1 class="page-title">Autopiloten</h1>
        <div class="actions">
          <span class="github">{{ github }}</span>
          <button type="button" class="button quiet" aria-label="GitHub abgleichen" title="GitHub abgleichen">
            <AppIcon name="reload" />
          </button>
          <button type="button" class="button" @click="setUp(own)"><AppIcon name="plus" />Eigener Workflow</button>
        </div>
      </div>
    </header>
    <div class="body">
      <ul v-if="items.length" class="rows" aria-label="Autopiloten">
        <AutopilotZeile
          v-for="item in items"
          :key="item.id"
          :item="item"
          @open="editing = { item, existing: true }"
          @toggle="toggle(item, $event)"
        />
      </ul>
      <StapelListe
        v-if="stack.length || others.length"
        :items="stack"
        :others="others"
        @fastlane="setFastlane"
        @release="release"
      />
      <section v-if="missing.length" aria-labelledby="templates-title">
        <h2 id="templates-title">Vorlagen</h2>
        <ul class="cards">
          <li v-for="template in missing" :key="template.id">
            <strong>{{ template.name }}</strong>
            <span>{{ describe(template.event, template.where) }}</span>
            <button type="button" class="button" :aria-label="template.name + ' einrichten'" @click="setUp(template)">
              Einrichten
            </button>
          </li>
        </ul>
      </section>
    </div>
    <AutopilotDialog
      v-if="editing"
      :key="editing.item.id + state"
      v-bind="editing"
      @close="editing = undefined"
      @save="save"
      @remove="remove(editing.item.id)"
    />
  </section>
</template>
<style scoped>
.autopilots {
  height: 100vh;
}
.body {
  container-type: inline-size;
}
.github {
  align-self: center;
  color: var(--muted);
  font-size: var(--text-m);
}
.rows,
.cards {
  list-style: none;
  margin: 0;
  padding: 0;
}
.rows {
  margin-bottom: 24px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
  overflow: hidden;
}
h2 {
  margin: 0 0 10px;
  font-size: var(--text-l);
}
.cards {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 252px), 1fr));
}
.cards li {
  display: grid;
  gap: 6px;
  justify-items: start;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}
.cards span {
  color: var(--muted);
}
.cards .button {
  margin-top: 6px;
}
</style>
