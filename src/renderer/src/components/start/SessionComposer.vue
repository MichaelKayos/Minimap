<script setup lang="ts">
import { computed, watch } from 'vue'
import { ArrowUp } from '@lucide/vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { shortcutsFor } from '../../menus/shortcuts'
import { isStartShortcut } from '../../sessions/new-session-form'
import { useComposerDraftsStore } from '../../stores/composer-drafts'

const props = defineProps<{
  project: { name: string; path: string } | undefined
  busy?: boolean
  chooseOnSubmit?: boolean
  action?: string
}>()
const emit = defineEmits<{ start: [prompt: string] }>()
const drafts = useComposerDraftsStore()
const t = useMessages()
const shortcut = shortcutsFor(api.host)
const path = computed(() => props.project?.path ?? '')
const prompt = computed({
  get: () => drafts.read(path.value),
  set: (text: string) => drafts.write(path.value, text)
})
watch(path, (next, previous) => {
  if (!previous && drafts.accept(next, drafts.read(''))) drafts.write('', '')
})
const disabled = computed(() => props.busy || (!path.value && !props.chooseOnSubmit) || !prompt.value.trim())
function submit() {
  if (!disabled.value) emit('start', prompt.value)
}
function key(event: KeyboardEvent) {
  const { matches, start } = isStartShortcut(event, shortcut.modifier)
  if (matches) event.preventDefault()
  if (start) submit()
}
</script>
<template>
  <section class="composer">
    <h2>{{ t.composer.title }}</h2>
    <form @submit.prevent="submit">
      <textarea
        autofocus
        v-model="prompt"
        :readonly="busy"
        :aria-label="t.composer.prompt"
        :placeholder="t.composer.placeholder"
        @keydown="key"
      />
      <div class="tools">
        <slot />
        <button class="button primary send" type="submit" :disabled="disabled" :aria-busy="busy || undefined">
          <ArrowUp :size="16" aria-hidden="true" />{{ action ?? t.composer.transfer }}
          <kbd>{{ shortcut.label('Enter') }}</kbd>
        </button>
      </div>
    </form>
  </section>
</template>
<style scoped>
.composer {
  max-width: 820px;
  margin-inline: auto;
  min-width: 0;
}
h2 {
  font-size: clamp(22px, 3vw, 30px);
  letter-spacing: -0.03em;
  text-align: center;
  margin: 0 0 23px;
  font-weight: 650;
}
form {
  box-sizing: border-box;
  border: 1px solid var(--field-line);
  border-radius: 16px;
  padding: 15px;
  background: var(--surface);
}
form:focus-within {
  border-color: var(--line-accent);
}
textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  height: 85px;
  resize: vertical;
  padding: 4px 6px;
  background: none;
  border: none;
  color: var(--text);
  font-size: 17px;
}
textarea:focus-visible {
  outline: none;
}
form:has(textarea:focus-visible) {
  border-color: var(--line-accent);
}
textarea::placeholder {
  color: var(--muted);
}
.tools {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.send {
  margin-left: auto;
}
kbd {
  font-size: var(--text-s);
  font-family: inherit;
  opacity: 0.85;
}
</style>
