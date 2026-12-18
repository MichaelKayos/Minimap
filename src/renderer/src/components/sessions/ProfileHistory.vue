<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeChatStore } from '../../stores/native-chat'
import type { SessionId } from '../../../../shared/brands'
import type { HistoryPage, HistoryQuery } from '../../../../shared/sessions/provider-history'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import ProfileHistoryList from './ProfileHistoryList.vue'
import ProfileHistoryRows from './ProfileHistoryRows.vue'

const props = defineProps<{ sessionId: SessionId; snapshot?: NativeSnapshot | undefined; disabled?: boolean }>()
const NativeHandoff = defineAsyncComponent(() => import('./NativeHandoff.vue'))
const handoff = ref(false)
const selected = ref<number[]>([])
const draft = useNativeChatStore().draftFor(props.sessionId)
const excerpt = computed(() =>
  history.value?.items
    .filter((_, index) => selected.value.includes(index))
    .map((item) => item.text)
    .join('\n\n')
)
const transfer = computed(() =>
  handoff.value && props.snapshot
    ? {
        snapshot: props.snapshot,
        draft,
        rows: [],
        texts: new Map<string, string>(),
        title: t.value.title,
        excerpt: excerpt.value,
        disabled: !!props.disabled
      }
    : undefined
)

const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.discovery)
const back = useTemplateRef<HTMLButtonElement>('back')
const archived = ref(false)
const busy = ref(false)
const failed = ref(false)
const list = shallowRef<Extract<HistoryPage, { kind: 'list' }>>()
const history = shallowRef<Extract<HistoryPage, { kind: 'history' }>>()
const next = computed(() => (history.value ? history.value.next : list.value?.next))
const empty = computed(() => !next.value && !(history.value ?? list.value)?.items.length)
async function load(query: HistoryQuery) {
  if (busy.value) return
  busy.value = true
  failed.value = false
  try {
    const result = await api.native.discover({ sessionId: props.sessionId, query })
    if ('reason' in result) {
      failed.value = true
      return
    }
    const page = result.value
    if (page.kind === 'history') {
      history.value = { ...page, items: [...(history.value?.items ?? []), ...page.items] }
    } else {
      const previous = query.kind === 'list' ? [] : (list.value?.items ?? [])
      list.value = { ...page, items: [...previous, ...page.items] }
      if (query.kind === 'list') archived.value = query.archived
    }
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
function leave() {
  if (history.value) {
    selected.value = []
    history.value = undefined
    failed.value = false
  } else emit('close')
}
onMounted(() => {
  back.value?.focus()
  void load({ kind: 'list', archived: false })
})
</script>
<template>
  <aside class="review" :aria-label="t.title" @keydown.esc.stop="leave">
    <div class="bar">
      <button ref="back" class="button" type="button" @click="leave">{{ messages.nativeChat.review.back }}</button>
      <strong>{{ t.title }}</strong>
    </div>
    <p>{{ t.detail }}</p>
    <NativeHandoff v-if="transfer" v-bind="transfer" @close="handoff = false" />
    <ProfileHistoryRows
      v-if="history"
      :items="history.items"
      :transferable="!!snapshot"
      :disabled="!!disabled"
      v-model="selected"
      @handoff="handoff = true"
    />
    <ProfileHistoryList v-else :list="list" :busy="busy" :archived="archived" @load="load" />
    <p v-if="busy" role="status">{{ messages.nativeChat.loading }}</p>
    <p v-else-if="failed" role="alert">{{ t.unavailable }}</p>
    <p v-else-if="empty">{{ t.empty }}</p>
    <button v-if="next" type="button" class="button" :disabled="busy" @click="load({ kind: 'page', key: next })">
      {{ t.more }}
    </button>
  </aside>
</template>
<style scoped>
.review {
  --reading-gutter: 6rem;
  min-width: 0;
  min-height: 0;
  padding: 12px;
  overflow: auto;
  border-left: 1px solid var(--line);
  background: var(--surface);
  font-size: var(--text-m);
  user-select: text;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
p {
  color: var(--muted);
  line-height: 1.5;
}
</style>
