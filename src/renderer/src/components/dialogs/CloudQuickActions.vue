<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  targets: readonly string[]
  selected: string
  locked: boolean
  provider: 'codex' | 'claude'
}>()
const emit = defineEmits<{ pick: [target: string]; forget: [target: string] }>()
const t = useMessages()
const words = computed(() => t.value.sessionDialogs.cloud.recent)
const copied = ref<string>()
const failed = ref(false)
let attempt = 0
let timer: ReturnType<typeof setTimeout> | undefined

function reset(): void {
  attempt++
  clearTimeout(timer)
  copied.value = undefined
  failed.value = false
}

watch([() => props.provider, () => props.targets], reset)
onUnmounted(reset)

async function copy(target: string): Promise<void> {
  reset()
  const current = attempt
  const result = await api.clipboard.writeText(target).catch(() => undefined)
  if (current !== attempt || !props.targets.includes(target)) return
  if (result?.ok) {
    copied.value = target
    timer = setTimeout(reset, 2000)
  } else {
    failed.value = true
  }
}
</script>

<template>
  <div v-if="targets.length" class="cloud-recent" role="group" :aria-label="words[provider]">
    <span class="caption">{{ words[provider] }}</span>
    <div v-for="target in targets" :key="target" class="cloud-row">
      <button
        type="button"
        class="button quiet small cloud-pick"
        :disabled="locked"
        :aria-current="target === selected ? 'true' : undefined"
        :title="words.pick(target)"
        :aria-label="words.pick(target)"
        @click="emit('pick', target)"
      >
        <span>{{ target }}</span>
      </button>
      <button
        type="button"
        class="button quiet small cloud-copy"
        :disabled="locked"
        :aria-label="`${words.copy} ${target}`"
        @click="copy(target)"
      >
        <span aria-live="polite">{{ copied === target ? words.copied : words.copy }}</span>
      </button>
      <button
        type="button"
        class="button quiet small cloud-forget"
        :disabled="locked"
        :title="words.forget(target)"
        :aria-label="words.forget(target)"
        @click="emit('forget', target)"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <p v-if="failed" class="error" role="alert">{{ words.copyFailed }}</p>
  </div>
</template>

<style scoped>
.cloud-recent {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.cloud-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 4px;
}

.cloud-pick {
  min-width: 0;
  justify-content: flex-start;
}

.cloud-pick[aria-current] {
  border-color: var(--accent);
  color: var(--accent);
}

.cloud-pick span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
