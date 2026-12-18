<script setup lang="ts">
/**
 * „Prüftab freigeben“ (design-studio/20, Konzept §8, Clickdummy C08): Session,
 * Prototyp, Quelle, Dauer und Speicher als Fakten, dazu der Umfang „Nur
 * beobachten“ oder „Lesen und testen“. Ein anderer Umfang ist eine neue
 * Freigabe, ohne Neustart der Session.
 */
import { computed, ref } from 'vue'
import { addressOf } from '../../../../shared/browser'
import type { CheckScope } from '../../../../shared/studio/check-tab'
import { useMessages } from '../../composables/use-i18n'
import { useStudioCheckStore } from '../../stores/studio-check'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import './studio-dialog.css'

const t = useMessages()
const check = useStudioCheckStore()
const handoffs = useStudioHandoffsStore()
const scope = ref<CheckScope>(check.current?.scope ?? 'observe')

const words = computed(() => t.value.studio.check)
const facts = computed(() => {
  const prototype = handoffs.prototype
  const session = handoffs.session
  return [
    { label: words.value.facts.session, value: session?.title ?? handoffs.strip?.session ?? '' },
    { label: words.value.facts.prototype, value: prototype?.name ?? '' },
    { label: words.value.facts.source, value: prototype?.source ? addressOf(prototype.source) : '', mono: true },
    { label: words.value.facts.duration, value: words.value.facts.durationValue },
    { label: words.value.facts.storage, value: words.value.facts.storageValue }
  ]
})
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog studio-check"
    aria-labelledby="studio-check-title"
    :busy="check.pending"
    @close="check.close()"
  >
    <header class="dialog-heading">
      <h1 id="studio-check-title">{{ words.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="check.close()"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="check.approve(scope)">
      <div class="fields">
        <dl class="facts" data-check-facts>
          <template v-for="fact in facts" :key="fact.label">
            <dt>{{ fact.label }}</dt>
            <dd :class="{ mono: fact.mono }">{{ fact.value }}</dd>
          </template>
        </dl>
        <fieldset class="choices">
          <legend>{{ words.scopeLabel }}</legend>
          <label>
            <input v-model="scope" type="radio" value="observe" name="check-scope" data-check-scope="observe" />
            <span>{{ words.scope.observe }}</span>
          </label>
          <label>
            <input v-model="scope" type="radio" value="test" name="check-scope" data-check-scope="test" />
            <span>{{ words.scope.test }}</span>
          </label>
        </fieldset>
      </div>
      <p v-if="check.problem" class="failure" role="alert" data-check-problem>{{ words.reasons[check.problem] }}</p>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="check.pending" @click="check.close()">
          {{ words.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="check.pending" data-check-approve>
          {{ words.approve }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 12px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
}

.facts dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.choices {
  display: grid;
  gap: 8px;
  padding: 0;
  border: 0;
  margin: 0;
}

.choices legend {
  margin-bottom: 4px;
  color: var(--muted);
}

.choices label {
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>
