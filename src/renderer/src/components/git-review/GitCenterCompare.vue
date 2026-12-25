<script setup lang="ts">
import { computed, ref } from 'vue'
import { revisionAllowed } from '../../../../shared/git/explore'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import GitCenterComparison from './GitCenterComparison.vue'
const props = defineProps<{ refs: string[]; base: string; tip: string }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const base = ref(props.base)
const tip = ref(props.tip)
const compared = ref<{ base: string; tip: string }>()
function compare() {
  compared.value = { base: base.value, tip: tip.value }
}
function swap() {
  ;[base.value, tip.value] = [tip.value, base.value]
  compared.value = undefined
}
const valid = computed(() => revisionAllowed(base.value) && revisionAllowed(tip.value))
if (valid.value && base.value !== tip.value) compare()
</script>
<template>
  <form @submit.prevent="compare">
    <p>{{ c.compareHint }}</p>
    <label>{{ c.base }}<input required v-model.trim="base" list="git-revisions" @input="compared = undefined" /></label>
    <label>{{ c.tip }}<input required v-model.trim="tip" list="git-revisions" @input="compared = undefined" /></label>
    <datalist id="git-revisions">
      <option value="HEAD" />
      <option v-for="name in refs" :key="name" :value="name" />
    </datalist>
    <button type="button" class="button small" @click="swap">{{ c.swap }}</button>
    <button class="button small" :disabled="!valid">{{ c.compare }}</button>
  </form>
  <GitCenterComparison v-if="compared" :key="JSON.stringify(compared)" :range="compared" />
</template>
<style scoped>
form {
  padding: 0 12px 8px;
}
form label {
  display: grid;
  grid-template-columns: 6em 1fr;
  padding: 4px 0;
  align-items: center;
}
input {
  min-width: 0;
  padding: 5px;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  font: var(--text-s) var(--mono);
}
button {
  margin: 6px 6px 0 0;
}
</style>
