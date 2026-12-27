<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watchEffect, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { useSettingsStore } from '../../stores/settings'
import { useMessages } from '../../composables/use-i18n'
import { codeText, revealCodeMatch } from '../../preview/code-block'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ block: HTMLElement }>()
const messages = useMessages()
const labels = computed(() => messages.value.codeBlocks)
const settings = useSettingsStore()
const block = props.block
const controls = block.querySelector<HTMLElement>('.code-controls')!
const summary = block.querySelector<HTMLElement>('.code-summary')!
const pre = block.querySelector('pre')!
const count = Number(block.dataset['count'])
const title = computed(() =>
  [block.dataset['language'] || labels.value.plain, block.dataset['filename']].filter(Boolean).join(' · ')
)
const long = computed(() => count >= 30 && settings.values.markdownShortCode)
const expanded = ref(false)
const wrapped = ref(false)
const numbered = ref(false)
const large = ref(false)
const full = useTemplateRef<HTMLElement>('full')
watch(full, (host) => {
  if (host) host.replaceChildren(pre.cloneNode(true))
})
const feedback = ref<'copied' | 'failed'>()
let timer: ReturnType<typeof setTimeout> | undefined

function expand() {
  expanded.value = true
}
function match() {
  revealCodeMatch(block)
}
block.addEventListener('expand-code', expand)
block.addEventListener('beforematch', match)
onBeforeUnmount(() => {
  clearTimeout(timer)
  block.removeEventListener('expand-code', expand)
  block.removeEventListener('beforematch', match)
})
watchEffect(() => {
  block.toggleAttribute('data-short', long.value && !expanded.value)
  block.toggleAttribute('data-wrap', wrapped.value)
  block.toggleAttribute('data-numbers', numbered.value)
})
async function copy() {
  const result = await api.clipboard.writeText(codeText(block)).catch(() => undefined)
  feedback.value = result?.ok ? 'copied' : 'failed'
  clearTimeout(timer)
  timer = setTimeout(() => {
    feedback.value = undefined
  }, 2000)
}
</script>
<template>
  <Teleport :to="controls">
    <span class="code-title" :title="title">{{ title }}</span>
    <span class="code-buttons">
      <button class="button code-numbers" type="button" :aria-pressed="numbered" @click="numbered = !numbered">
        {{ labels.numbers }}
      </button>
      <button
        class="button code-wrap"
        type="button"
        :aria-pressed="wrapped"
        @click="
          wrapped = !wrapped;
          expand()
        "
      >
        {{ labels.wrap }}
      </button>
      <button class="button code-large" type="button" @click="large = true">{{ labels.large }}</button>
      <button class="button code-copy" type="button" @click="copy">{{ labels.copy }}</button>
    </span>
    <span role="status" class="code-feedback">{{ feedback ? labels[feedback] : '' }}</span>
  </Teleport>
  <Teleport v-if="long" :to="summary">
    <button class="button code-expand" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
      {{ expanded ? labels.collapse : labels.expand(count) }}
    </button>
  </Teleport>
  <ModalDialog v-if="large" class="modal-dialog code-dialog" :aria-label="title" return-focus @close="large = false">
    <header class="dialog-heading">
      <h1>{{ title }}</h1>
      <button class="button" type="button" @click="copy">{{ feedback ? labels[feedback] : labels.copy }}</button>
      <button class="button" type="button" autofocus @click="large = false">{{ labels.close }}</button>
    </header>
    <div class="code-full" :data-wrap="wrapped || undefined" :data-numbers="numbered || undefined" ref="full"></div>
  </ModalDialog>
</template>
<style src="./code-block.css"></style>
