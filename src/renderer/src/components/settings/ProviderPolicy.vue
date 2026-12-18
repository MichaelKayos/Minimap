<script setup lang="ts">
/** „Regeln für diesen Ordner“ der Gruppe Anbieter (app-rahmen/76), im Entwurf. */
import { computed } from 'vue'
import type { SavePreferences } from '../../../../shared/provider-settings'
import { useMessages } from '../../composables/use-i18n'

const draft = defineModel<SavePreferences>({ required: true })
const t = useMessages()
const words = computed(() => t.value.providerSettings)

/** An mit vorsichtigen Rechten, aus ohne Regeln. */
function manage(): void {
  draft.value.policy = draft.value.policy
    ? null
    : { trusted: false, autonomous: false, handoffs: false, readOnly: true }
}
</script>

<template>
  <section class="trust">
    <h3>{{ words.trust }}</h3>
    <label
      ><input type="checkbox" class="managed" :checked="!!draft.policy" @change="manage" />{{ words.managed }}</label
    >
    <div v-if="draft.policy" class="policy">
      <label><input v-model="draft.policy.trusted" type="checkbox" />{{ words.trusted }}</label>
      <label><input v-model="draft.policy.readOnly" type="checkbox" />{{ words.readOnly }}</label>
      <label><input v-model="draft.policy.autonomous" type="checkbox" />{{ words.automation }}</label>
      <label><input v-model="draft.policy.handoffs" type="checkbox" />{{ words.handoffs }}</label>
    </div>
  </section>
</template>

<style scoped src="./settings-providers.css"></style>
