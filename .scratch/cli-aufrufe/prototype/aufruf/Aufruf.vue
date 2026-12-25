<script setup lang="ts">
/**
 * Der Rahmen des Clickdummys cli-aufrufe/09: die Seite Einstellungen mit dem neuen Abschnitt „Anbieter / Aufruf“, in der
 * Spalte und mit den Stilen der echten Seite (`settings-page.css`, Container `settings`). Nur der Rahmen kennt den
 * Clickdummy: Ein Zustand setzt den falschen Hauptprozess, wählt Anbieter und Weg und tippt, wo ein Grund erst beim
 * Speichern entsteht, wie ein Nutzer. Der Entwurf selbst ist `ProviderCallSection.vue`.
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { ProfileId } from '@src/shared/cli-calls/types'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import '@src/renderer/src/components/settings/settings-page.css'
import { useClickdummy } from '@clickdummy/kit'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import { useFake } from './fake'
import { useCallWords } from './texte'
import { LOAD, SCENARIOS } from './zustaende'
import ProviderCallSection from './ProviderCallSection.vue'

const { state, load } = useClickdummy()
const fake = useFake()
const t = useMessages()
const words = useCallWords()
const group = computed(() => t.value.settingsPage.groups.providers)

const provider = ref<ProgramProvider>('claude')
const path = ref('claude.chat')
const profile = ref<ProfileId>()
/** Jeder Zustand hängt den Abschnitt neu ein: keine Entwürfe, Gründe oder offenen Teile aus dem vorigen. */
const round = ref(0)

/** Wartet, bis ein Element da ist. */
async function until<T extends HTMLElement = HTMLElement>(selector: string): Promise<T | null> {
  for (let tries = 0; tries < 200 && !document.querySelector(selector); tries++)
    await new Promise((resolve) => setTimeout(resolve, 25))
  return document.querySelector<T>(selector)
}

/** Tippt einen Wert in ein Feld, wie ein Nutzer. */
function type(input: HTMLInputElement | null, value: string): void {
  if (!input) return
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function typeScenario(scenario: (typeof SCENARIOS)[string]): Promise<void> {
  await nextTick()
  if (scenario.type?.extra !== undefined) {
    type(await until<HTMLInputElement>('.call-extra-input'), scenario.type.extra)
    await nextTick()
    document.querySelector<HTMLButtonElement>('.call-extra button[type="submit"]')?.click()
  }
  const variable = scenario.type?.variable
  if (variable) {
    const add = await until('.call-variables-actions .button')
    add?.click()
    await nextTick()
    const rows = document.querySelectorAll<HTMLElement>('.call-variable')
    const row = rows[rows.length - 1]
    type(row?.querySelector<HTMLInputElement>('.call-variable-name') ?? null, variable.name)
    type(row?.querySelector<HTMLInputElement>('.call-variable-value') ?? null, variable.value)
    await nextTick()
    document.querySelector<HTMLButtonElement>('.call-variables button[type="submit"]')?.click()
  }
  if (scenario.openFixed) (await until<HTMLDetailsElement>('.call-fixed'))?.setAttribute('open', '')
}

watch(
  state,
  async (name) => {
    const scenario = SCENARIOS[name] ?? SCENARIOS['vorgabe']!
    const data = load ? { ...scenario.data, stored: { ...LOAD.stored, ...scenario.data?.stored } } : scenario.data
    fake.apply(data ?? {})
    provider.value = scenario.provider
    path.value = scenario.path
    profile.value = scenario.profile
    round.value++
    document.querySelector('.settings-page')?.scrollTo({ top: 0 })
    await typeScenario(scenario)
  },
  { immediate: true }
)
</script>

<template>
  <div class="clickdummy-frame">
    <section class="settings-page" data-section="calls" aria-labelledby="call-title">
      <div class="settings-page-inner">
        <header class="settings-page-head">
          <h1 id="call-title" tabindex="-1">
            <span class="parent">{{ group }} /</span>
            {{ words.section }}
          </h1>
        </header>
        <ProviderCallSection :key="round" v-model:provider="provider" v-model:path="path" v-model:profile="profile" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.clickdummy-frame {
  height: 100vh;
  background: var(--base);
}
</style>
