<script setup lang="ts">
/**
 * „Im Studio öffnen“ im Kopf einer Custom-Seite (agent-driven-interactions/20): Der Dialog nennt die gemerkten
 * Versionen, vorgewählt die gezeigte; „Öffnen“ kopiert den eingefrorenen Stand der gewählten als neuen Prototyp und
 * öffnet ihn im Studio. Die Frage selbst bleibt, wie sie ist.
 */
import { ref, shallowRef } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { StudioExchangeReason } from '../../../../shared/interactions/studio-exchange'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useStudioExchangeStore } from '../../stores/studio-exchange'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const exchange = useStudioExchangeStore()
const slots = usePluginSlotsStore()
const shown = ref(false)
const versions = shallowRef<number[]>()
const chosen = ref(props.item.version)
const busy = ref(false)
const problem = ref<StudioExchangeReason>()

async function show(): Promise<void> {
  shown.value = true
  chosen.value = props.item.version
  problem.value = undefined
  versions.value = undefined
  try {
    const read = await api.interactions.versions({ interactionId: props.item.interactionId })
    versions.value = 'reason' in read ? [props.item.version] : read.map(({ version }) => version)
  } catch (error) {
    reportError('Versionen für das Studio', error)
    versions.value = [props.item.version]
  }
}

async function open(): Promise<void> {
  if (busy.value) return
  busy.value = true
  problem.value = await exchange.toStudio(props.item.interactionId, chosen.value)
  busy.value = false
  if (!problem.value) shown.value = false
}

function close(): void {
  if (!busy.value) shown.value = false
}
</script>

<template>
  <button
    v-if="slots.studioFrame"
    type="button"
    class="button quiet"
    aria-haspopup="dialog"
    data-test="to-studio"
    @click="show()"
  >
    {{ t.studioExchange.toStudio }}
  </button>
  <ModalDialog
    v-if="shown && slots.studioFrame"
    class="modal-dialog form-dialog to-studio"
    aria-labelledby="to-studio-title"
    :busy="busy"
    return-focus
    @close="close"
  >
    <header class="dialog-heading">
      <h1 id="to-studio-title">{{ t.studioExchange.chooseVersion }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.studioExchange.close" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="open()">
      <LoadingNotice v-if="!versions" :label="t.studioExchange.loading" />
      <ul v-else class="compact-list" role="radiogroup" aria-labelledby="to-studio-title">
        <li v-for="version in versions" :key="version">
          <label class="choice">
            <input v-model="chosen" type="radio" name="to-studio" :value="version" :disabled="busy" />
            {{ t.studioExchange.version(version, version === item.version) }}
          </label>
        </li>
      </ul>
      <p v-if="problem" class="problem" role="alert" data-test="to-studio-problem">
        {{ t.studioExchange.failed[problem] }}
      </p>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="close">
          {{ t.studioExchange.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="busy || !versions">
          {{ t.studioExchange.open }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.choice {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 4px 0;
}

.problem {
  margin: 0;
}
</style>
