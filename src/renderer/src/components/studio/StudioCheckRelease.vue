<script setup lang="ts">
/**
 * Die Zeile „Prüftab“ ohne aktive Freigabe (design-studio/20, Clickdummy C08):
 * beendet mit dem Grund und „Neu freigeben …“, sonst „Prüftab freigeben …“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioCheckStore } from '../../stores/studio-check'

const t = useMessages()
const check = useStudioCheckStore()

const words = computed(() => t.value.studio.check)
</script>

<template>
  <span v-if="check.current" class="word" data-check-state="ended">
    {{ words.ended }} · {{ words.ends[check.current.end ?? 'revoked'] }}
  </span>
  <span class="grow" />
  <button type="button" class="button" data-check-open @click="check.open()">
    {{ check.current ? words.again : words.open }}
  </button>
</template>

<style scoped>
.grow {
  flex: 1;
}
</style>
