<script setup lang="ts">
/**
 * Die Vertrauensfrage im Fenster einer Umgebung (erweiterungen/11, Q7): Beim Öffnen des Ordners liest sie die
 * Erweiterungen und fragt, wenn welche aus `.minimap/extensions/` warten (Store `extension-trust`); ebenso nach dem
 * Knopf „Vertrauen…“ der Liste. Liegt in `EnvironmentDialogs.vue` bei den anderen Dialogen des Fensters.
 */
import { computed, onMounted } from 'vue'
import { currentLanguage } from '../../composables/use-i18n'
import { useEnvironmentStore } from '../../stores/environment'
import { useExtensionTrustStore } from '../../stores/extension-trust'
import ExtensionTrustDialog from './ExtensionTrustDialog.vue'

const trust = useExtensionTrustStore()
const environments = useEnvironmentStore()
const folder = computed(() => environments.environment?.name ?? '')
const waiting = computed(() => trust.waiting(currentLanguage()))

onMounted(() => void trust.openFolder())
</script>

<template>
  <ExtensionTrustDialog
    v-if="trust.asking && waiting.length"
    :folder="folder"
    :entries="waiting"
    @answer="(yes) => trust.answer(yes)"
  />
</template>
