<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { imageAddress, withImageDecision, type ImageDecision } from '../../../../shared/external-image'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import type { RemoteTarget } from '../../composables/use-document-images'
import { useEnvironmentStore } from '../../stores/environment'
import { useSettingsStore } from '../../stores/settings'

const props = defineProps<{ item: RemoteTarget }>()
const messages = useMessages()
const labels = computed(() => messages.value.externalImages)
const environment = useEnvironmentStore()
const settings = useSettingsStore()
const root = computed(() => environment.environment?.path)
const original = props.item.address
const address = ref(original)
const originalHost = imageAddress(original)!.hostname
const host = computed(() => imageAddress(address.value)!.hostname)
const rules = computed(() => (root.value ? settings.values.markdownImageAccess[root.value] : undefined))
const rule = computed(() => rules.value?.[host.value])
const phase = ref<'ask' | 'loading' | 'ready' | 'blocked' | 'failed' | 'type' | 'too-large'>('ask')
const once = ref(false)
let generation = 0

/** Ohne Entscheidung fällt der Host weg, ein leerer Ordner ganz (`withImageDecision`, wie „Entfernen“ in den Einstellungen). */
function remember(decision: ImageDecision | undefined, domain = host.value) {
  if (!root.value) return
  once.value = false
  settings.set(
    'markdownImageAccess',
    withImageDecision(settings.values.markdownImageAccess, root.value, domain, decision)
  )
}

async function load() {
  const attempt = ++generation
  phase.value = 'loading'
  const result = await api.preview
    .externalImage({ address: address.value, once: once.value })
    .catch(() => ({ reason: 'failed' }) as const)
  if (attempt !== generation) return
  if ('reason' in result) {
    phase.value = result.reason === 'approval' ? 'ask' : result.reason
    return
  }
  if ('redirect' in result) {
    once.value = false
    address.value = result.redirect
    return
  }
  props.item.show(result)
  phase.value = 'ready'
}

watch(root, () => {
  once.value = false
  address.value = original
})
watch(
  [root, address, rule, once, () => rules.value?.[originalHost]],
  (_, __, cleanup) => {
    cleanup(() => {
      generation++
    })
    props.item.reset()
    if (address.value !== original && rules.value?.[originalHost] === 'block') {
      address.value = original
      return
    }
    if (rule.value === 'block') phase.value = 'blocked'
    else if (root.value && (rule.value === 'allow' || once.value)) void load()
    else phase.value = 'ask'
  },
  { immediate: true }
)
</script>
<template>
  <Teleport :to="item.host">
    <span class="remote-controls" @click.stop.prevent>
      <span role="status"><bdi>{{ host }}</bdi> · {{ labels[phase] }}</span>
      <template v-if="phase === 'ask' && root">
        <button type="button" class="button remote-once" @click="once = true">{{ labels.once }}</button>
        <button type="button" class="button remote-allow" @click="remember('allow')">{{ labels.allow }}</button>
        <button type="button" class="button remote-block" @click="remember('block')">{{ labels.block }}</button>
      </template>
      <button
        v-if="rule || once"
        type="button"
        class="button remote-revoke"
        @click="rule ? remember(undefined) : (once = false)"
      >
        {{ labels.revoke }}
      </button>
      <button
        v-if="host !== originalHost && rules?.[originalHost]"
        type="button"
        class="button"
        @click="
          remember(undefined, originalHost);
          address = original
        "
      >
        {{ labels.revokeHost(originalHost) }}
      </button>
    </span>
  </Teleport>
</template>
<style scoped>
.remote-controls {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  margin: 4px;
  font: var(--text-m)/1.5 var(--sans);
}
.remote-controls .button {
  min-height: 28px;
  padding: 4px 8px;
  white-space: normal;
  color: var(--text);
  background: var(--inset);
  border-color: var(--line-strong);
}
.remote-controls .button:hover {
  background: var(--hover);
}
</style>
