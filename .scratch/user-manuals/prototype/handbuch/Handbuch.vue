<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch, nextTick } from 'vue'
import App from '@src/renderer/src/App.vue'
import RibbonButton from '@src/renderer/src/components/frame/RibbonButton.vue'
import { useClickdummy } from '@clickdummy/kit'
import { labels } from './library'
import Reader from './Reader.vue'

const kit = useClickdummy()
const t = labels[kit.language]
const ready = ref(false)
const visible = ref(false)
const expanded = ref(false)
const help = ref<HTMLElement | null>(null)
const context = ref<'sessions' | 'move' | 'first'>('sessions')
const reader = ref<InstanceType<typeof Reader>>()
let prior: HTMLElement | null = null
let back: HTMLButtonElement | null = null
let disabled = false
let forward = false

function show(id = '', query = '') {
  if (!visible.value && back) {
    prior = document.activeElement instanceof HTMLElement ? document.activeElement : null
    disabled = back.disabled
    back.disabled = false
  }
  visible.value = true
  forward = false
  if (id !== 'resume') reader.value?.open(id, query)
  nextTick(() => reader.value?.focus())
}
function close() {
  if (!visible.value) return
  visible.value = false
  if (back) back.disabled = disabled
  nextTick(() => prior?.focus({ preventScroll: true }))
}
function preset() {
  const name = kit.state.value
  if (name === 'app') close()
  else
    show(
      name === 'fallback' ? 'review' : name === 'start' ? '' : 'first',
      kit.isOn('leer') ? 'xyz123' : name === 'suche' ? 'Ticket' : ''
    )
}
watch(kit.state, preset)

function intercept(e: MouseEvent) {
  const button = e.target instanceof Element ? e.target.closest('button') : null
  if (!button) return
  if (visible.value && button === back) {
    e.stopPropagation()
    close()
    forward = true
    const next = document.querySelector<HTMLButtonElement>('.history-forward')
    if (next) next.disabled = false
  } else if (forward && button.matches('.history-forward')) {
    e.stopPropagation()
    button.disabled = true
    show('resume')
  } else if (visible.value && button.matches('.sidebar-toggle')) {
    e.stopPropagation()
    reader.value?.toggle()
  } else if (button.matches('.ribbon-areas button,#ribbon-settings')) {
    forward = false
    close()
  }
}
function key(e: KeyboardEvent) {
  if (visible.value && e.altKey && e.key === 'ArrowLeft') {
    e.preventDefault()
    e.stopImmediatePropagation()
    back?.click()
  }
}
const observer = new MutationObserver(() => {
  const ribbon = document.querySelector('.ribbon')
  if (!ribbon) return
  expanded.value = ribbon.classList.contains('open')
  const title =
    document.querySelector<HTMLElement>('.workspace #board-title, .workspace #features-title') ??
    document.querySelector<HTMLElement>('.workspace .overview-title h1')
  help.value = title
  context.value = title?.id === 'board-title' ? 'move' : title?.id === 'features-title' ? 'first' : 'sessions'
  if (!ready.value && ribbon.querySelector('.ribbon-end')) {
    ready.value = true
    back = document.querySelector('.history-back')
    nextTick(preset)
  }
})
onMounted(() => {
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  document.addEventListener('click', intercept, true)
  window.addEventListener('keydown', key, true)
})
onBeforeUnmount(() => {
  observer.disconnect()
  document.removeEventListener('click', intercept, true)
  window.removeEventListener('keydown', key, true)
})
</script>
<template>
  <App />
  <Teleport v-if="ready" to=".ribbon-end">
    <li style="order: -1">
      <RibbonButton
        icon="file"
        :open="expanded"
        :name="t.name"
        :aria-label="t.name"
        :title="t.name"
        :aria-current="visible ? 'page' : undefined"
        id="manual-button"
        @click="show()"
      />
    </li>
  </Teleport>
  <Teleport v-if="ready && help" :to="help">
    <button class="manual-help" :title="t.help[context]" :aria-label="t.help[context]" @click="show(context)">?</button>
  </Teleport>
  <Teleport v-if="ready" to=".environment">
    <Reader v-show="visible" ref="reader" />
  </Teleport>
</template>
<style>
.environment:has(.manual:not([style*='display: none'])) > :is(.explorer, .workspace, .right-sidebar) {
  visibility: hidden;
}
.environment:has(.manual:not([style*='display: none'])) .ribbon-areas button[aria-current] {
  background: none;
  color: var(--muted);
}
.manual-help {
  app-region: no-drag;
  flex: none;
  margin-inline: 8px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  color: var(--muted);
  background: none;
  cursor: pointer;
  line-height: 1;
  padding: 0;
}
.manual-help {
  font-size: 14px;
  vertical-align: middle;
  font-weight: 500;
}
.manual-help:hover {
  color: var(--text);
  background: var(--hover);
}
</style>
