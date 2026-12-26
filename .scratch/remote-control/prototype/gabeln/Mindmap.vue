<script setup lang="ts">
/**
 * Der Gesprächsbaum als Mindmap: Jeder Knoten ist ein Chat mit Titel, Kernaussage und Stand. Sie wächst nach rechts und
 * rollt in beide Richtungen. Zusammengeführte Zweige münden in ein Konzept und mit ihm in einen Pull Request.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { Check, GitPullRequest, Merge } from '@lucide/vue'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'
import ViewHeader from '@src/renderer/src/phone/components/frame/ScreenHeader.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { kern, type Gespraeche } from './baum'
import { BREITE, HOEHE, karte } from './karte'
import Eingabe from './Eingabe.vue'

const props = defineProps<{ bestand: Gespraeche; aktuell: string; waehlt: boolean; vorgewaehlt: string[] }>()
const emit = defineEmits<{ back: []; open: [id: string] }>()
const baum = computed(() => props.bestand.baum(props.aktuell))
const bild = computed(() => karte(baum.value))
const hier = computed(() => props.bestand.von(props.aktuell))
const waehlt = ref(props.waehlt)
const gewaehlt = ref(new Set(props.vorgewaehlt))
const auftrag = ref('')
const rolle = useTemplateRef('rolle')

/** Der Weg von der Wurzel bis hierher ist hervorgehoben. */
const weg = computed(() => {
  const ids = new Set<string>()
  const sammle = (id: string): void => {
    ids.add(id)
    props.bestand.von(id).aus.forEach(sammle)
  }
  sammle(props.aktuell)
  return ids
})
onMounted(() => {
  const platz = bild.value.plaetze.find(({ knoten }) => knoten.id === props.aktuell)
  const box = rolle.value
  if (!platz || !box) return
  box.scrollLeft = platz.x + BREITE / 2 - box.clientWidth / 2 + 16
  box.scrollTop = platz.y + HOEHE / 2 - box.clientHeight / 2 + 16
})
function tippe(id: string): void {
  if (!waehlt.value) return emit('open', id)
  const neu = new Set(gewaehlt.value)
  if (!neu.delete(id)) neu.add(id)
  gewaehlt.value = neu
}
function beginne(an: boolean): void {
  waehlt.value = an
  gewaehlt.value = new Set()
}
const zusammen = (): void =>
  emit('open', props.bestand.fuehreZusammen(baum.value.map(({ id }) => id).filter((id) => gewaehlt.value.has(id)), auftrag.value.trim()))
</script>

<template>
  <article>
    <ViewHeader :title="bestand.von(bestand.wurzel(aktuell)).titel" @back="$emit('back')">
      <span>{{ baum.length }} Chats</span>
      <template v-if="waehlt" #end>
        <button type="button" class="button abbruch" @click="beginne(false)">Abbrechen</button>
      </template>
    </ViewHeader>
    <div class="rahmen">
    <div ref="rolle" class="flaeche" tabindex="0" role="region" aria-label="Mindmap">
      <div class="bild" :style="{ width: `${bild.breite}px`, height: `${bild.hoehe}px` }">
        <svg :width="bild.breite" :height="bild.hoehe" fill="none" aria-hidden="true">
          <path
            v-for="linie in bild.linien"
            :key="linie.id + linie.zu"
            :d="linie.weg"
            :class="{ weg: weg.has(linie.id) && weg.has(linie.zu) }"
          />
        </svg>
        <button
          v-for="{ knoten, x, y } in bild.plaetze"
          :key="knoten.id"
          type="button"
          class="knoten"
          :class="{ hier: !waehlt && knoten.id === aktuell, gewaehlt: waehlt && gewaehlt.has(knoten.id) }"
          :style="{ left: `${x}px`, top: `${y}px`, width: `${BREITE}px`, height: `${HOEHE}px` }"
          :aria-current="knoten.id === aktuell || undefined"
          :aria-pressed="waehlt ? gewaehlt.has(knoten.id) : undefined"
          @click="tippe(knoten.id)"
        >
          <span class="titel">{{ knoten.titel }}</span>
          <span class="kern">{{ knoten.frage?.text ?? kern(knoten) }}</span>
          <span class="stand">
            <span v-if="knoten.pr" class="word"
              ><GitPullRequest :size="14" aria-hidden="true" />#{{ knoten.pr.nummer }} · {{ knoten.pr.fertig }} von
              {{ knoten.pr.tickets }}</span
            >
            <span v-else class="status-label" :class="statusClass(knoten.status)"
              ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(knoten.status) }}</span></span
            >
            <span v-if="waehlt" class="haken"><Check v-if="gewaehlt.has(knoten.id)" :size="14" aria-hidden="true" /></span>
          </span>
        </button>
      </div>
    </div>
      <button v-if="!waehlt && baum.length > 1" type="button" class="button fuehren" @click="beginne(true)">
        <Merge :size="18" aria-hidden="true" />Zusammenführen
      </button>
    </div>
    <div v-if="waehlt" class="dock">
      <PhoneComposer
        v-model="auftrag"
        label="Was soll daraus entstehen?"
        :placeholder="gewaehlt.size < 2 ? 'Zweige antippen' : 'Auftrag'"
        :action="gewaehlt.size < 2 ? 'Konzept' : `Konzept aus ${gewaehlt.size}`"
        labelled
        :ready="gewaehlt.size > 1"
        @send="zusammen"
      />
    </div>
    <Eingabe
      v-else
      :hinweis="`Ab „${hier.titel}“`"
      nur
      @abzweigen="$emit('open', bestand.zweigeAb(aktuell, $event))"
    />
  </article>
</template>

<style scoped>
.abbruch {
  padding-inline: 14px;
  font-size: var(--text-m);
}

.rahmen {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}

/* Schwebt über der Karte, in Reichweite des Daumens. */
.fuehren {
  position: absolute;
  right: 12px;
  bottom: 8px;
  display: inline-flex;
  gap: 8px;
  align-items: center;
  background: var(--surface);
  border-color: var(--line-strong);
}

.flaeche {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.bild {
  position: relative;
  flex: none;
  box-sizing: content-box;
  margin: auto;
  padding: 16px 16px 64px;
}

.bild > svg {
  position: absolute;
  top: 16px;
  left: 16px;
  overflow: visible;
}

.bild path {
  stroke: var(--line-strong);
  stroke-width: 1.5;
}

.bild path.weg {
  stroke: var(--accent);
  stroke-width: 2;
}

.knoten {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 16px;
  box-sizing: border-box;
  padding: 10px 12px;
  color: var(--text);
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  cursor: pointer;
}

.knoten:is(.hier, .gewaehlt) {
  background: var(--selected);
  border-color: var(--accent);
}

.titel,
.kern {
  display: -webkit-box;
  overflow: hidden;
  line-height: 1.3;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.titel {
  font-size: var(--text-m);
  font-weight: 650;
}

.kern {
  color: var(--muted);
  font-size: var(--text-s);
}

.stand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  font-size: var(--text-s);
}

.haken {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  margin: -2px -4px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

.gewaehlt .haken {
  color: var(--base);
  background: var(--accent);
  border-color: var(--accent);
}
</style>
