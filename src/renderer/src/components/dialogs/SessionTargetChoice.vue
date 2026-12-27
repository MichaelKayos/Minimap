<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import type { ProviderTarget } from '../../../../shared/sessions/provider-target'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{
  choices: ProviderTarget[]
  selected: ProviderTarget | undefined
  disabled: boolean
  status: string
  keyOf: (target: ProviderTarget) => string
}>()
/** Das Zahnrad: „Neue Session“ schließt und öffnet die Gruppe Anbieter der Seite Einstellungen (app-rahmen/76). */
const emit = defineEmits<{ settings: [] }>()
const kind = defineModel<string>({ required: true })
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const providers = computed(() => [...new Set(props.choices.map((item) => item.instanceId))])
const kinds = computed(() => props.choices.filter((item) => item.instanceId === props.selected?.instanceId))
const adjusted = ref(false)
const hint = computed(() => [adjusted.value ? words.value.autoKind : '', props.status].filter(Boolean).join(' '))
const only = computed(() =>
  providers.value.length === 1 && props.selected ? name(props.selected.instanceId) : undefined
)
function name(id: string) {
  return providerName(id, words.value)
}
const provider = computed({
  get: () => props.selected?.instanceId ?? '',
  set: (id: string) => {
    const matching = props.choices.filter((item) => item.instanceId === id)
    const kept = matching.find((item) => item.kind === props.selected?.kind)
    const next = kept ?? matching[0]
    if (!next) return
    adjusted.value = !kept
    kind.value = props.keyOf(next)
  }
})
</script>
<template>
  <div class="target-row">
    <label class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.native.provider }}</span>
      <strong v-if="only">{{ only }}</strong>
      <select v-else-if="providers.length" v-model="provider" class="session-provider" :disabled="disabled">
        <option v-if="!selected" disabled value="">{{ words.idle }}</option>
        <option v-for="id in providers" :key="id" :value="id">{{ name(id) }}</option>
      </select>
      <span v-else>{{ words.idle }}</span>
    </label>
    <label class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.native.kind }}</span>
      <select
        :key="selected?.instanceId"
        v-model="kind"
        class="session-kind"
        :disabled="disabled || !selected"
        @change="adjusted = false"
      >
        <option v-if="!selected" :value="kind" disabled>{{ words.idle }}</option>
        <option v-for="item in kinds" :key="keyOf(item)" :value="keyOf(item)">{{ words[item.kind] }}</option>
      </select>
    </label>
    <button
      type="button"
      class="button quiet"
      :title="words.title"
      :aria-label="words.title"
      :disabled="disabled"
      @click="emit('settings')"
    >
      <AppIcon name="settings" />
    </button>
  </div>
  <small v-if="hint" role="status">{{ hint }}</small>
</template>
<style scoped>
.target-row {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: end;
}
select {
  width: 100%;
  max-width: 100%;
}
strong {
  min-height: 30px;
  display: flex;
  align-items: center;
}
small {
  color: var(--muted);
}
</style>
