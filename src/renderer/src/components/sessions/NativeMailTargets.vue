<script setup lang="ts">
import { computed, ref, watch, useId, useTemplateRef, nextTick } from 'vue'
import { Plus, Check } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import type { NativeMail } from '../../composables/use-native-mail'
import type { SessionId } from '../../../../shared/brands'
import { sessionStatusWord } from '../../sessions/status'
const props = defineProps<{ mail: NativeMail }>()
const { sessionId, rows, query, mode, loading, chosen, unavailable, include, remove, open, close } = props.mail
const messages = useMessages()
/** Der Anbieter als Wort; ein weiteres Konto trägt sonst seine Kennung. */
const provider = (id: string | undefined) => id && providerName(id, messages.value.providerSettings)
const t = computed(() => messages.value.nativeMail)
const index = ref(0)
const search = useTemplateRef('search')
const options = useTemplateRef('options')
const list = useId()
const candidates = computed(() => rows.value.filter((item) => item.id !== sessionId))
const matches = computed(() =>
  candidates.value.filter((item) =>
    [item.title, provider(item.providerId), item.worktree, item.id]
      .join(' ')
      .toLowerCase()
      .includes(query.value.toLowerCase())
  )
)
watch(
  [mode, query],
  () => {
    index.value = 0
    void nextTick(() => search.value?.focus())
  },
  { immediate: true }
)
watch(index, (n) => options.value?.children[n]?.scrollIntoView?.({ block: 'nearest' }), { flush: 'post' })
function selected(id: SessionId) {
  return chosen.value.findIndex((t) => t.kind === 'session' && t.sessionId === id)
}
function pick(n: number) {
  const item = matches.value[n]
  if (!item || unavailable(item)) return
  const i = selected(item.id)
  if (i >= 0) remove(i)
  else include({ kind: 'session', sessionId: item.id })
}
</script>
<template>
  <input
    ref="search"
    v-model="query"
    role="combobox"
    aria-expanded="true"
    :aria-controls="list"
    :aria-activedescendant="matches[index] ? list + '-' + index : undefined"
    :aria-label="t.search"
    :placeholder="t.search"
    @keydown.down.prevent="index = Math.max(0, Math.min(matches.length - 1, index + 1))"
    @keydown.up.prevent="index = Math.max(0, index - 1)"
    @keydown.enter.prevent="pick(index)"
  />
  <div class="targets" role="listbox" aria-multiselectable="true" :id="list" :aria-label="t.sessions" ref="options">
    <button
      class="mail-target button quiet"
      role="option"
      v-for="(s, n) in matches"
      :key="s.id"
      :id="list + '-' + n"
      :aria-selected="selected(s.id) >= 0"
      :disabled="unavailable(s)"
      :class="{ highlight: index === n }"
      @click="pick(n)"
    >
      <Check v-if="selected(s.id) >= 0" /><span
        >{{ s.title }} · {{ s.id.slice(0, 8)
        }}<small>{{ provider(s.providerId) }} · {{ s.worktree || s.cwd }}</small></span
      ><small>{{ sessionStatusWord(s.status) }}<template v-if="unavailable(s)"> · {{ t.invalid }}</template></small>
    </button>
  </div>
  <small v-if="!matches.length">{{ loading ? t.loading : t.empty }}</small>
  <small v-if="chosen.length >= 10">{{ t.many }}</small>
  <div class="buttons">
    <button class="button quiet" :disabled="chosen.length >= 10" @click="open('new')"><Plus />{{ t.new }}</button>
    <button class="button" @click="close">{{ t.done }} ({{ chosen.length }})</button>
  </div>
</template>
<style scoped>
.mail-target {
  height: auto;
  text-align: left;
  white-space: normal;
  padding: 8px;
  width: 100%;
  min-width: 0;
}
.mail-target span {
  flex: 1;
  min-width: 0;
}
.highlight {
  box-shadow: inset 0 0 0 1px var(--line-accent);
}
.mail-target[aria-selected='true'] {
  background: var(--selected);
}
</style>
