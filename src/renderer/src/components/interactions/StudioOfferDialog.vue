<script setup lang="ts">
/**
 * „Zur Entscheidung stellen“ an einem Prototyp (agent-driven-interactions/20): Der Stand wird eine neue Frage der
 * zugeordneten Session mit Frage und Optionen aus dem Katalog. Der Dialog nennt den Empfänger mit Statuswort; ohne
 * Session gibt es nichts zu senden. Über den Behälter `dialogs` der Erweiterung eingehängt.
 */
import { computed } from 'vue'
import { sessionByAnyId } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useStudioExchangeStore } from '../../stores/studio-exchange'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const t = useMessages()
const words = computed(() => t.value.studioExchange)
const exchange = useStudioExchangeStore()
const slots = usePluginSlotsStore()
const sessions = useSessionsStore()

const entry = computed(() => exchange.offering && slots.studioFrame?.prototype(exchange.offering.prototypeId))
const session = computed(() => {
  const id = entry.value?.session
  return id ? sessionByAnyId([...(sessions.sessions ?? [])], id) : undefined
})
const canSend = computed(() => !!session.value && !exchange.busy && !exchange.offered)
</script>

<template>
  <ModalDialog
    v-if="exchange.offering && entry"
    class="modal-dialog form-dialog studio-offer"
    aria-labelledby="studio-offer-title"
    :busy="exchange.busy"
    return-focus
    @close="exchange.closeOffer()"
  >
    <header class="dialog-heading">
      <h1 id="studio-offer-title">{{ words.offerHeading(entry.name ?? entry.id) }}</h1>
      <button type="button" class="button quiet close" :aria-label="words.close" @click="exchange.closeOffer()">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="exchange.offer()">
      <dl class="fields">
        <dt>{{ words.recipient }}</dt>
        <dd data-test="offer-recipient">
          <template v-if="session">{{ titleOf(session) }} · {{ sessionStatusWord(session.status) }}</template>
          <template v-else>{{ words.noSession }}</template>
        </dd>
      </dl>
      <p v-if="exchange.offered" class="status" role="status" data-test="offer-done">{{ words.offered }}</p>
      <p v-if="exchange.problem" class="problem" role="alert" data-test="offer-problem">
        {{ words.failed[exchange.problem] }}
      </p>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="exchange.busy" @click="exchange.closeOffer()">
          {{ exchange.offered ? words.close : words.cancel }} <kbd>Esc</kbd>
        </button>
        <button v-if="!exchange.offered" type="submit" class="button primary" :disabled="!canSend">
          {{ words.send }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}

.fields dd {
  margin: 0;
}

.status,
.problem {
  margin: 0;
}
</style>
