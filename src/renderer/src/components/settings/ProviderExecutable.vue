<script setup lang="ts">
/**
 * Codex in Verbindungen und Diagnose: nur noch die Befehle zur Installation. Das Programm wählt und prüft der Teil
 * Anbieter › Aufruf für jeden Anbieter (cli-aufrufe/10); hier steht es nicht ein zweites Mal.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
const t = useMessages()
const words = computed(() => t.value.providerSettings)
</script>
<template>
  <details>
    <summary>{{ words.install }}</summary>
    <code>{{ words.codexInstall }}</code>
    <code>{{ words.codexLogin }}</code>
  </details>
</template>
<style scoped src="./provider-connections.css"></style>
