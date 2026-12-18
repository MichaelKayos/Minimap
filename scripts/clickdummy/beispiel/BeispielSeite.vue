<script setup lang="ts">
// Ein eigener Entwurf im Ordner des Clickdummys: Er setzt die echte Startseite in den Rahmen der App. Im Zustand
// `hinweis` steht darüber ein entworfener Hinweis; ob er eingeklappt ist, merkt sich localStorage, bis „Zurücksetzen“.
import { ref, watch } from 'vue'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'
import { useClickdummy } from '@clickdummy/kit'

const folded = 'clickdummy-beispiel.hinweis-zu'
const { state } = useClickdummy()
const open = ref(localStorage.getItem(folded) === null)
watch(open, (isOpen) => (isOpen ? localStorage.removeItem(folded) : localStorage.setItem(folded, '1')))
</script>

<template>
  <div class="app-frame">
    <div class="app-view lined">
      <details
        v-if="state === 'hinweis'"
        class="notice-banner draft"
        :open="open"
        @toggle="open = ($event.target as HTMLDetailsElement).open"
      >
        <summary>Entwurf: Neu in dieser Version</summary>
        <p>Ein Hinweis, wie ihn ein Ticket entwerfen könnte.</p>
        <button type="button" class="button quiet" @click="state = 'start'">Ausblenden</button>
      </details>
      <StartPage />
    </div>
  </div>
</template>

<style scoped>
/* Der Hinweis klappt auf: Zeilen untereinander statt der Reihe von `.notice-banner`. */
.draft {
  display: grid;
  justify-items: start;
}

.draft p {
  margin: 6px 0 0;
}
</style>
