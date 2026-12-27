<script setup lang="ts">
import type { LinkResolution } from '../../preview/link-resolution'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ address: string; target: LinkResolution; allowCreate: boolean }>()
const emit = defineEmits<{ choose: [address: string, path: string, heading?: string]; create: [address: string] }>()
const t = useMessages()
</script>
<template>
  <div tabindex="-1">
    <strong>{{ target.address }}</strong> ·
    <template v-if="target.alternatives">
      {{ t.files.markdown.missingHeading }}
      <button
        v-for="heading in target.alternatives"
        :key="heading"
        type="button"
        class="button"
        @click="emit('choose', address, target.matches[0]!, heading)"
      >
        #{{ heading }}
      </button>
    </template>
    <template v-else>
      {{ target.matches.length ? t.files.markdown.ambiguous : t.files.markdown.missingTarget }}
      <button
        v-for="path in target.matches.length ? target.matches : target.suggestions"
        :key="path"
        type="button"
        class="button"
        @click="emit('choose', address, path)"
      >
        {{ path }}
      </button>
      <button
        v-if="!target.matches.length && target.create && allowCreate"
        type="button"
        class="button"
        @click="emit('create', address)"
      >
        {{ t.files.markdown.create }} · {{ target.create }}
      </button>
    </template>
  </div>
</template>
<style scoped>
div {
  padding: 6px;
}
.selected {
  background: var(--inset);
}
button {
  margin: 4px;
}
</style>
