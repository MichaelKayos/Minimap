<script setup lang="ts">
/** Die Wege am unteren Rand eines Pull Requests: ihn übergeben und in seinen Chat, den vorhandenen oder einen neuen. */
import type { RemoteRow } from '../../../../../shared/remote'
import { useRemoteText } from '../../composables/use-remote-text'
import ScreenDock from '../frame/ScreenDock.vue'

defineProps<{
  /** Ob er sich hier übergeben lässt. */
  giving: boolean
  /** Übergeben geht gerade nicht. */
  locked: boolean
  /** Der Chat, in dem man weiterschreibt. */
  chat: RemoteRow | undefined
  /** Das Projekt, in dem ohne ihn ein neuer beginnt. */
  beginIn: string | undefined
  /** Ein neuer Chat kann gerade nicht beginnen. */
  waits: boolean
}>()
defineEmits<{ give: []; open: [chat: RemoteRow]; begin: [projectId: string] }>()
const t = useRemoteText()
</script>

<template>
  <ScreenDock choice>
    <button v-if="giving" type="button" class="button" :disabled="locked" @click="$emit('give')">
      {{ t.autopilot.give }}
    </button>
    <button v-if="chat" type="button" class="button primary" @click="$emit('open', chat)">
      {{ t.pulls.enter }}
    </button>
    <button v-else-if="beginIn" type="button" class="button primary" :disabled="waits" @click="$emit('begin', beginIn)">
      {{ t.pulls.start }}
    </button>
  </ScreenDock>
</template>
