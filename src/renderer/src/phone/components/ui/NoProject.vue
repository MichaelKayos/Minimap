<script setup lang="ts">
/** Am Rechner ist kein Projekt offen. Darf dieses Gerät eines öffnen, führt der Knopf zum Umschalter. */
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'

const t = useRemoteText()
const { navigation, projects } = usePhone()
const { closed } = projects
</script>

<template>
  <div class="empty">
    <p>{{ t.noProject }}</p>
    <button v-if="closed.length" type="button" class="button" @click="navigation.toSettings">
      {{ t.projects.choose }}
    </button>
  </div>
</template>
