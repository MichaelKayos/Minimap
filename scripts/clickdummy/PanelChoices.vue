<script setup lang="ts">
// Zustände, Lastdaten und Randfälle im Panel „Prototyp“ (user-interface/15), dazu System und Sprache der App (user-interface/17).
// Ein Zustand wechselt sofort; Daten, System und Sprache laden neu.
import type { HostId } from './hash'
import type { Workbench } from './workbench'

const props = defineProps<{ workbench: Workbench }>()
const { state, load, options } = props.workbench
const states = Object.entries(options.states ?? {})
const edgeCases = Object.entries(options.edgeCases ?? {})
const hosts: [HostId, string][] = [
  ['darwin', 'macOS'],
  ['win32', 'Windows'],
  ['linux', 'Linux']
]
const languages = [
  ['de', 'Deutsch'],
  ['en', 'English']
] as const
</script>

<template>
  <section v-if="states.length" aria-labelledby="clickdummy-states">
    <h2 id="clickdummy-states">Zustand</h2>
    <div class="control-row">
      <button
        v-for="[name, label] in states"
        :key="name"
        type="button"
        class="button"
        :aria-pressed="state === name"
        :title="`#${name}`"
        @click="state = name"
      >
        {{ label }}
      </button>
    </div>
  </section>
  <section aria-labelledby="clickdummy-host">
    <h2 id="clickdummy-host">System und Sprache</h2>
    <div class="control-row">
      <button
        v-for="[id, label] in hosts"
        :key="id"
        type="button"
        class="button"
        :aria-pressed="workbench.host === id"
        :title="`#host=${id}`"
        @click="workbench.setHost(id)"
      >
        {{ label }}
      </button>
    </div>
    <div class="control-row">
      <button
        v-for="[id, label] in languages"
        :key="id"
        type="button"
        class="button"
        :aria-pressed="workbench.language === id"
        :title="`#lang=${id}`"
        @click="workbench.setLanguage(id)"
      >
        {{ label }}
      </button>
    </div>
  </section>
  <section v-if="options.loadData || edgeCases.length" aria-labelledby="clickdummy-data">
    <h2 id="clickdummy-data">Daten</h2>
    <label v-if="options.loadData" class="check-toggle">
      <input type="checkbox" :checked="load" @change="workbench.setLoad(!load)" />
      Lastdaten (#last)
    </label>
    <label v-for="[name, edgeCase] in edgeCases" :key="name" class="check-toggle">
      <input
        type="checkbox"
        :checked="workbench.isOn(name)"
        @change="workbench.setEdgeCase(name, !workbench.isOn(name))"
      />
      {{ edgeCase.label }}
    </label>
  </section>
</template>

<style scoped>
.button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--text);
}
</style>
