<script setup lang="ts">
/**
 * Block „Profile“ im Teil „Aufruf“ (cli-aufrufe/31, aus dem Clickdummy 30; Spec „Berechtigungsprofile“, Q10, Q11, Q16,
 * Q28, Q36, Q41): je Profil des Wegs seine Abbildung, gleich bedient wie die Werte und sofort gespeichert. Je Profil
 * eine zuklappbare Gruppe mit Name, Kennung, der Warnung bei `full` (gleich welche Abweichung) und einem Wort
 * („Vorgabe“, „geändert · n“, „fest“), dazu „Zurücksetzen“ je Profil und „Profile zurücksetzen“ für alle Profile des
 * Wegs. Keine Rückfrage vor einer Lockerung, nur die Zeile mit der Folge (Q36). Feste Profile (`read-only`, Codex-RPC,
 * `claude.background`, Ollama) beginnen zugeklappt (Q41). Kommen die Werte aus dem Profil eines anderen Wegs (Q44:
 * `claude.background` aus „Terminal“), steht das als Wort vor dem Zustand. Ohne `pathId` (Ollama) nur lesend und ohne Flags.
 */
import { computed, reactive, watch } from 'vue'
import { cliCallPath } from '../../../../shared/cli-calls/catalog'
import type { CliCallReason, ProfileId } from '../../../../shared/cli-calls/types'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import {
  entryLines,
  profileSummary,
  startsOpen,
  type ProfileRowView,
  type ProfileView
} from '../../settings/profile-view'
import { pathName } from '../../settings/call-view'
import { useCliCallsStore } from '../../stores/cli-calls'
import type { ProfileValue } from './ProviderCallProfileEditor.vue'
import ProviderCallProfileRow from './ProviderCallProfileRow.vue'
import ProviderCallReset from './ProviderCallReset.vue'

const props = defineProps<{ pathId?: string | undefined; profiles: readonly ProfileView[] }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const store = useCliCallsStore()

/** Der Grund je Zeile, je Profil und für alle Profile (`ALL`), bis das Schreiben dort gelingt. */
const refused = reactive<Record<string, CliCallReason | 'unsaved'>>({})
const ALL = '*'
const wordOf = (key: string) => {
  const reason = refused[key]
  return reason && words.value.reasons[reason]
}
const keyOf = (profile: ProfileId, row: ProfileRowView) => `${profile}:${row.entry}${row.shell ? ':shell' : ''}`
function clear(gone: (key: string) => boolean): void {
  for (const key of Object.keys(refused)) if (gone(key)) delete refused[key]
}
// „Alle zurücksetzen“ schreibt auch die Profile dieses Wegs.
watch(
  () => store.overwritten,
  (written) => {
    if (written && !written.entry && written.provider === cliCallPath(props.pathId ?? '')?.provider) clear(() => true)
  }
)
/** „Profile zurücksetzen“ nur mit Weg und einer Abweichung. */
const resettable = computed(
  () => !!props.pathId && props.profiles.some((item) => item.rows.some((row) => row.state === 'changed'))
)

function summaryWord(state: 'fixed' | 'changed' | 'default', count: number): string {
  if (state === 'fixed') return words.value.states.fixed
  return state === 'changed' ? `${words.value.states.changed} · ${count}` : words.value.states.default
}

/** Woher die Werte eines Profils kommen, als Wort mit dem Namen des Wegs (Q44); leer, wenn aus dem eigenen. */
function fromWord(from: string | undefined): string | undefined {
  const path = from === undefined ? undefined : cliCallPath(from)
  return path && words.value.profilesFrom(pathName(words.value.paths, path))
}

/** Je Profil, was seine Kopfzeile zeigt, und seine Zeilen. */
const groups = computed(() =>
  props.profiles.map((item) => {
    const { state, count } = profileSummary(item)
    return {
      item,
      state,
      // Kommen die Werte aus einem anderen Weg, steht das vor dem Zustand: „aus Terminal · fest“ (Q44).
      word: [fromWord(item.from), summaryWord(state, count)].filter(Boolean).join(' · '),
      resettable: !!props.pathId && state === 'changed',
      lines: entryLines(item)
    }
  })
)

async function save(profile: ProfileId, row: ProfileRowView, value: ProfileValue): Promise<void> {
  if (!props.pathId) return
  const key = keyOf(profile, row)
  delete refused[key]
  const reply = await store.setProfileEntry(props.pathId, { profile, entry: row.entry, shell: row.shell }, value)
  settle(key, reply)
}

/**
 * Ein Grund steht an seiner Stelle (Zeile, Profil, `ALL`). Gelungen fällt er dort weg, ebenso darunter und darüber:
 * Das Wort am Profil gilt nicht mehr, wenn eine seiner Zeilen geschrieben ist.
 */
function settle(key: string, reply: Awaited<ReturnType<typeof store.reset>>): void {
  if ('reason' in reply) refused[key] = reply.reason
  else clear((other) => key === ALL || other === ALL || other.startsWith(`${key}:`) || key.startsWith(`${other}:`))
}

/** Setzt zurück; ein Grund steht dort, wo der Knopf ist. */
async function reset(key: string, target: Parameters<typeof store.reset>[0]): Promise<void> {
  delete refused[key]
  settle(key, await store.reset(target))
}

function resetRow(profile: ProfileId, row: ProfileRowView): void {
  if (!props.pathId) return
  const shell = row.shell ? { shell: true } : {}
  void reset(keyOf(profile, row), {
    scope: 'profile-entry',
    path: props.pathId,
    profile,
    entry: row.entry,
    ...shell
  })
}

function resetProfile(profile: ProfileId): void {
  if (props.pathId) void reset(profile, { scope: 'profile', path: props.pathId, profile })
}

function resetAll(): void {
  if (props.pathId) void reset(ALL, { scope: 'profiles', path: props.pathId })
}
</script>

<template>
  <template v-if="profiles.length">
    <h2 class="with-action" data-setting="call-profiles">
      {{ words.profiles }}
      <span v-if="resettable" class="heading-end">
        <ProviderCallReset
          :label="words.resetProfiles"
          action="reset-profiles"
          shown
          :refused="wordOf(ALL)"
          @reset="resetAll"
        />
      </span>
    </h2>
    <details
      v-for="{ item, state, word, resettable: own, lines } in groups"
      :key="item.profile"
      class="call-profile"
      :data-profile="item.profile"
      :data-state="state"
      :open="startsOpen(item)"
    >
      <summary>
        <span class="call-profile-name">
          <span>{{ t.nativeOptions.profiles[item.profile] }}</span>
          <code class="call-profile-id">{{ item.profile }}</code>
        </span>
        <span class="call-profile-words">
          <span v-if="item.warns" class="state call-profile-warning">{{
            t.sessionDialogs.newSession.bypassWarning
          }}</span>
          <span class="state" role="status">{{ word }}</span>
          <ProviderCallReset
            :label="words.reset"
            action="reset-profile"
            :shown="own"
            :refused="wordOf(item.profile)"
            @reset="resetProfile(item.profile)"
          />
        </span>
      </summary>
      <ProviderCallProfileRow
        v-for="line in lines"
        :key="keyOf(item.profile, line.row)"
        :line="line"
        :path-id="pathId"
        :locked="item.locked"
        :refused="refused[keyOf(item.profile, line.row)]"
        @save="(value) => save(item.profile, line.row, value)"
        @reset="resetRow(item.profile, line.row)"
      />
    </details>
  </template>
</template>

<style scoped>
.call-profile {
  border-bottom: 1px solid var(--line);
}

.call-profile > summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 16px;
  min-height: 34px;
  padding: 6px 0;
  cursor: pointer;
}

.call-profile[open] > summary {
  border-bottom: 1px solid var(--line);
}

.call-profile-name {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-weight: 600;
}

.call-profile-id {
  color: var(--muted);
  font: var(--text-s) / 1.4 var(--mono);
  font-weight: 400;
}

.call-profile-words {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.call-profile-words .state {
  color: var(--muted);
  font-size: var(--text-s);
}

.call-profile-words .call-profile-warning {
  color: var(--red);
}
</style>
