<script setup lang="ts">
/**
 * Der Rahmen des Clickdummys cli-aufrufe/30: die Seite Einstellungen mit dem Abschnitt „Anbieter / Aufruf“ aus dem
 * angenommenen Clickdummy 09 (`../aufruf/`, unverändert), in der Spalte von 860 px (Q20). Der Block „Profile“
 * (`ProviderCallProfiles.vue`) kommt in den Platz `profiles` des Abschnitts. Der Zustand `ollama` zeigt statt des
 * Abschnitts den Teil des Anbieters Ollama, nur mit dem Werkzeugangebot je Profil (Q16). Nur der Rahmen kennt den
 * Clickdummy: Ein Zustand setzt den falschen Hauptprozess, wählt Anbieter und Weg und tippt wie ein Nutzer.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { OLLAMA_TABLE } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import type { ProfileId } from '@src/shared/cli-calls/types'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import '@src/renderer/src/components/settings/settings-page.css'
import { useClickdummy } from '@clickdummy/kit'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import { useFake } from '../aufruf/fake'
import { useCallWords } from '../aufruf/texte'
import ProviderCallSection from '../aufruf/ProviderCallSection.vue'
import ProviderCallProfiles from './ProviderCallProfiles.vue'
import { useProfileWords } from './texte'
import { LOAD, SCENARIOS, type Scenario } from './zustaende'

const { state, load, isOn } = useClickdummy()
const fake = useFake()
const t = useMessages()
const words = useCallWords()
const own = useProfileWords()
const group = computed(() => t.value.settingsPage.groups.providers)

const provider = ref<ProgramProvider>('claude')
const path = ref('claude.chat')
const profile = ref<ProfileId>()
const scenario = ref<Scenario>(SCENARIOS['vorgabe']!)
const ollama = computed(() => scenario.value.provider === 'ollama')
const ollamaProfiles = previewProfiles(OLLAMA_TABLE, {})
const confirm = computed(() => !!scenario.value.confirm || isOn('rueckfrage'))
/** Jeder Zustand hängt den Abschnitt neu ein: keine Entwürfe, Gründe oder offenen Teile aus dem vorigen. */
const round = ref(0)

async function until<T extends HTMLElement = HTMLElement>(selector: string): Promise<T | null> {
  for (let tries = 0; tries < 200 && !document.querySelector(selector); tries++)
    await new Promise((resolve) => setTimeout(resolve, 25))
  return document.querySelector<T>(selector)
}

/** Setzt einen Wert in ein Feld oder eine Wahl, wie ein Nutzer. */
function type(field: HTMLInputElement | HTMLSelectElement | null, value: string, event: 'input' | 'change'): void {
  if (!field) return
  field.value = value
  field.dispatchEvent(new Event(event, { bubbles: true }))
}

async function typeScenario(next: Scenario): Promise<void> {
  await nextTick()
  if (next.type?.extra !== undefined) {
    type(await until<HTMLInputElement>('.call-extra-input'), next.type.extra, 'input')
    await nextTick()
    document.querySelector<HTMLButtonElement>('.call-extra button[type="submit"]')?.click()
  }
  const choose = next.type?.choose
  if (choose) {
    const selector = `.call-profile[data-profile="${choose.profile}"] [data-entry="${choose.entry}"] select`
    type(await until<HTMLSelectElement>(selector), choose.value, 'change')
  }
  // Beim Wechsel im Panel rollt der Block (unter den Werten) ins Bild; beim Laden über den Hash bleibt die Seite oben,
  // damit Bilder der ganzen Seite oben beginnen.
  if (!scroll) return
  const target = next.type?.extra !== undefined ? '.call-extra' : '[data-setting="call-profiles"]'
  ;(await until(target))?.scrollIntoView({ block: 'start' })
}

let scroll = false

watch(
  state,
  async (name) => {
    const next = SCENARIOS[name] ?? SCENARIOS['vorgabe']!
    const data = load ? { ...next.data, stored: { ...LOAD.stored, ...next.data?.stored } } : next.data
    fake.apply(data ?? {})
    scenario.value = next
    if (next.provider !== 'ollama') {
      provider.value = next.provider
      path.value = next.path
    }
    profile.value = next.profile
    round.value++
    document.querySelector('.settings-page')?.scrollTo({ top: 0 })
    if (next.provider !== 'ollama') await typeScenario(next)
    scroll = true
  },
  { immediate: true }
)
</script>

<template>
  <div class="clickdummy-frame">
    <section class="settings-page" data-section="calls" aria-labelledby="call-title">
      <div class="settings-page-inner call-page-inner">
        <header class="settings-page-head">
          <h1 id="call-title" tabindex="-1">
            <span class="parent">{{ group }} /</span>
            {{ ollama ? own.ollama : words.section }}
          </h1>
        </header>
        <ProviderCallProfiles v-if="ollama" :key="`ollama-${round}`" :profiles="ollamaProfiles" :open="scenario.open" />
        <ProviderCallSection
          v-else
          :key="round"
          v-model:provider="provider"
          v-model:path="path"
          v-model:profile="profile"
        >
          <template #profiles="{ path: id, profiles }">
            <ProviderCallProfiles
              :key="id"
              :path-id="id" :profiles="profiles"
              :open="id === scenario.path ? scenario.open : undefined"
              :confirm="confirm"
            />
          </template>
        </ProviderCallSection>
      </div>
    </section>
  </div>
</template>

<style scoped>
.clickdummy-frame {
  height: 100vh;
  background: var(--base);
}

/* Q20: die Spalte von „Aufruf“ ist 860 px breit wie „Vorlagen“. */
.call-page-inner {
  max-width: calc(860px + 2 * var(--page-inline));
}
</style>
