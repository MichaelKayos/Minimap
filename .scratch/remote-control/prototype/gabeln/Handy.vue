<script setup lang="ts">
/** Der Clickdummy: die Handyseite mit einer Ansicht für Chats und Sessions, der Mindmap und dem Weg zum Pull Request. */
import { computed, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import '../handyseite.css'
import { beispiel, gespraeche, viele } from './baum'
import Chat from './Chat.vue'
import Liste from './Liste.vue'
import Mindmap from './Mindmap.vue'
import Reiter from './Reiter.vue'

const { state, isOn, load } = useClickdummy()
const bestand = gespraeche(isOn('leer') ? [] : load ? viele() : beispiel())
const ort = ref<{ art: 'liste' | 'chat' | 'karte'; id: string; waehlt?: boolean; entwurf?: boolean; ab?: number }>({
  art: 'liste',
  id: 'export'
})
const drei = ['format', 'datev', 'monatlich']
let konzept: string | undefined
function mitKonzept(fertig: boolean): string {
  konzept ??= bestand.fuehreZusammen(drei, '')
  const chat = bestand.von(konzept)
  if (fertig && chat.frage) bestand.beantworte(konzept, chat.frage.wahl[0]!)
  return konzept
}
const orte: Record<string, () => typeof ort.value> = {
  liste: () => ({ art: 'liste', id: 'export' }),
  chat: () => ({ art: 'chat', id: 'export' }),
  zweig: () => ({ art: 'chat', id: 'format' }),
  lauf: () => ({ art: 'chat', id: 'grosse' }),
  frueher: () => ({ art: 'chat', id: 'export', ab: 2 }),
  frage: () => ({ art: 'chat', id: 'datev' }),
  karte: () => ({ art: 'karte', id: 'format' }),
  auswahl: () => ({ art: 'karte', id: 'format', waehlt: true }),
  konzept: () => ({ art: 'chat', id: mitKonzept(false) }),
  entwurf: () => ({ art: 'chat', id: mitKonzept(true), entwurf: true }),
  muendung: () => {
    const id = mitKonzept(true)
    bestand.von(id).pr = { nummer: 412, fertig: 0, tickets: 3 }
    return { art: 'karte', id }
  }
}
watch(state, (name) => (ort.value = (orte[String(name)] ?? orte['liste']!)()), { immediate: true })
const oeffne = (id: string): void => void (ort.value = { art: 'chat', id })
const zurueck = (): void => void (ort.value = { art: 'liste', id: ort.value.id })
const wartend = computed(() => bestand.alle.filter(({ status }) => status === 'needs-you').length)
</script>

<template>
  <div class="stage">
    <div class="remote phone">
      <main class="panes">
      <Liste
        v-if="ort.art === 'liste'"
        class="view"
        :bestand="bestand"
        @open="oeffne"
        @map="ort = { art: 'karte', id: $event }"
      />
      <Mindmap
        v-else-if="ort.art === 'karte'"
        :key="`karte-${ort.id}-${ort.waehlt}`"
        class="view"
        :bestand="bestand"
        :aktuell="ort.id"
        :waehlt="!!ort.waehlt"
        :vorgewaehlt="ort.waehlt ? drei : []"
        @back="oeffne(ort.id)"
        @open="oeffne"
      />
      <Chat
        v-else
        :key="ort.id + ort.ab"
        class="view"
        :id="ort.id"
        :bestand="bestand"
        :ab="ort.ab"
        :entwurf="!!ort.entwurf"
        @back="zurueck"
        @open="oeffne"
        @map="ort = { art: 'karte', id: ort.id }"
      />
      </main>
      <Reiter :waiting="wartend" @chats="zurueck" />
    </div>
  </div>
</template>

<style scoped>
/* Der Handyrahmen gehört zum Clickdummy, nicht zur App; auf einem echten Handy fällt er weg. */
.stage {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  height: 100dvh;
  background: var(--sidebar);
}

.phone {
  width: 390px;
  min-width: 0;
  height: min(844px, calc(100dvh - 32px));
  border: 1px solid var(--line-strong);
  border-radius: 28px;
}

@media (max-width: 500px) {
  .phone {
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
  }
}
</style>
