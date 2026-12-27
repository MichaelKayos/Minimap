<script setup lang="ts">
/**
 * Block „Profile“ im Teil „Aufruf“ (cli-aufrufe/30, Spec „Berechtigungsprofile“, Q10, Q11, Q16, Q28): je Profil des
 * Wegs seine Abbildung, gleich bedient wie die Werte. Je Eintrag Name, Flag, Zustand als Wort („Vorgabe“, „geändert“,
 * „entfernt“, „fest“), ändern, entfernen, „Zurücksetzen“; „Zurücksetzen“ je Profil und „Profile zurücksetzen“ für alle
 * Profile des Wegs. Wo eine Abweichung lockert, steht die eine Zeile mit der Folge (`cliCalls.loosens`); `full` trägt
 * immer die Warnung als Wort, gleich welche Abweichung. Feste Profile (`read-only`, Codex-RPC, `claude.background`,
 * Ollama) sind zugeklappt und nur lesend. Ohne `pathId` (Ollama) nur lesend und ohne Flags.
 *
 * `confirm` (Randfall des Clickdummys, offene Frage 1 im README): eine Abweichung, die lockert, fragt an Ort und Stelle
 * nach, bevor sie gespeichert wird.
 */
import { computed, reactive } from 'vue'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import { profileLoosening } from '@src/shared/cli-calls/profile-loosening'
import type { CallValue, ProfileId } from '@src/shared/cli-calls/types'
import { api } from '@src/renderer/src/app/api'
import { useCliCallMessages } from '@src/renderer/src/composables/use-cli-call-messages'
import { entryName } from '../aufruf/call-view'
import { useCallWords } from '../aufruf/texte'
import {
  entryLines,
  isUserRules,
  modesOf,
  profileEditor,
  profileSummary,
  valueText,
  type ProfileRowView,
  type ProfileView
} from './profile-view'
import { useProfileWords } from './texte'

const props = defineProps<{
  pathId?: string | undefined
  profiles: readonly ProfileView[]
  /** Welche Profile offen beginnen; ohne Angabe die einstellbaren. */
  open?: readonly ProfileId[] | undefined
  confirm?: boolean | undefined
}>()

const t = useCliCallMessages()
const words = useCallWords()
const own = useProfileWords()

type Reason = keyof typeof words.value.reasons
/** Der Grund je Zeile, bis ein Wert gespeichert ist. */
const refused = reactive<Record<string, Reason>>({})
/** Eine Abweichung, die lockert und auf die Bestätigung wartet (nur mit `confirm`). */
const pending = reactive<Record<string, { value: CallValue; loosens: string }>>({})

const keyOf = (profile: ProfileId, row: ProfileRowView) => `${profile}:${row.entry}`
const entries = computed(() => (props.pathId ? (cliCallPath(props.pathId)?.entries ?? []) : []))
const flagOf = (row: ProfileRowView) => {
  const entry = entries.value.find((candidate) => candidate.id === row.entry)
  return entry ? entryName(entry) : undefined
}
const labelOf = (row: ProfileRowView) =>
  (t.value.cliCalls.entries as Record<string, string>)[row.label ?? row.entry] ?? row.entry
const anyChanged = computed(() => props.profiles.some((item) => item.rows.some((row) => row.state === 'changed')))
const isOpen = (item: ProfileView) => (props.open ? props.open.includes(item.profile) : !item.locked)

function stateWord(row: ProfileRowView, key: string): string {
  if (refused[key]) return words.value.reasons[refused[key]]
  if (pending[key]) return t.value.nativeOptions.fullConfirmation.pending
  if (row.state === 'locked') return words.value.states.fixed
  if (row.state === 'changed') return row.value === 'absent' ? words.value.states.removed : words.value.states.changed
  return words.value.states.default
}

function summaryWord(item: ProfileView): string {
  const { state, count } = profileSummary(item)
  if (state === 'fixed') return words.value.states.fixed
  return state === 'changed' ? `${words.value.states.changed} · ${count}` : words.value.states.default
}

/** Der Wert als Text, lesend oder im Feld; Schalter, Entferntes und Nutzerregeln als Wort. */
function shownValue(value: ProfileRowView['value']): string {
  if (isUserRules(value)) return own.value.userRules
  if (value === 'absent') return words.value.states.removed
  return valueText(value) ?? ''
}

function modeName(mode: string): string {
  const names: Record<string, { name: string } | undefined> = props.pathId?.startsWith('antigravity.')
    ? t.value.sessionDialogs.newSession.geminiModes
    : t.value.sessionDialogs.newSession.permissionModes
  const name = names[mode]?.name
  return name ?? mode
}

async function store(profile: ProfileId, row: ProfileRowView, value: CallValue): Promise<void> {
  if (!props.pathId) return
  const key = keyOf(profile, row)
  const same = JSON.stringify(value) === JSON.stringify(row.default)
  const reply = same
    ? await api.cliCalls.resetOverride({ scope: 'profile-entry', path: props.pathId, profile, entry: row.entry })
    : await api.cliCalls.setOverride({
        path: props.pathId,
        // Der Vertrag nimmt einfache Listen, nicht `readonly`.
        change: { part: 'profile', profile, entry: row.entry, value: value as Extract<CallValue, string> | { value: string } }
      })
  if ('reason' in reply) refused[key] = reply.reason
}

async function save(profile: ProfileId, row: ProfileRowView, value: CallValue): Promise<void> {
  if (!props.pathId) return
  const key = keyOf(profile, row)
  delete refused[key]
  delete pending[key]
  const loosens = props.confirm ? profileLoosening(props.pathId, profile, row.entry, value) : undefined
  if (loosens) pending[key] = { value, loosens: t.value.cliCalls.loosens[loosens] }
  else await store(profile, row, value)
}

async function confirmChange(profile: ProfileId, row: ProfileRowView): Promise<void> {
  const key = keyOf(profile, row)
  const waiting = pending[key]
  delete pending[key]
  // Ein einfacher Wert für den Vertrag, nicht der reaktive.
  if (waiting) await store(profile, row, JSON.parse(JSON.stringify(waiting.value)) as CallValue)
}

/** Abbrechen lässt den gespeicherten Wert, wie er ist. */
function cancel(profile: ProfileId, row: ProfileRowView): void {
  delete pending[keyOf(profile, row)]
}

async function reset(target: { profile: ProfileId; row?: ProfileRowView }): Promise<void> {
  if (!props.pathId) return
  const { profile, row } = target
  if (row) {
    delete refused[keyOf(profile, row)]
    delete pending[keyOf(profile, row)]
    await api.cliCalls.resetOverride({ scope: 'profile-entry', path: props.pathId, profile, entry: row.entry })
  } else await api.cliCalls.resetOverride({ scope: 'profile', path: props.pathId, profile })
}

async function resetAll(): Promise<void> {
  if (props.pathId) await api.cliCalls.resetOverride({ scope: 'profiles', path: props.pathId })
}

/** Der Wert im Bedienelement: der wartende, bis er bestätigt ist, sonst der wirksame. */
const current = (profile: ProfileId, row: ProfileRowView) => pending[keyOf(profile, row)]?.value ?? row.value
/** Ein langer fester Wert (JSON der Sandbox) steht unter dem Namen statt rechts. */
const isLong = (row: ProfileRowView) => shownValue(row.value).length > 32

const typed = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value
const checked = (event: Event) => (event.target as HTMLInputElement).checked
</script>

<template>
  <template v-if="profiles.length">
    <h2 class="with-action" data-setting="call-profiles">
      {{ own.profiles }}
      <span v-if="pathId && anyChanged" class="heading-end">
        <button class="button quiet" type="button" data-action="reset-profiles" @click="resetAll">
          {{ own.resetProfiles }}
        </button>
      </span>
    </h2>
    <details
      v-for="item in profiles"
      :key="item.profile"
      class="call-profile"
      :data-profile="item.profile"
      :data-state="profileSummary(item).state"
      :open="isOpen(item)"
    >
      <summary>
        <span class="call-profile-name">
          <span>{{ t.nativeOptions.profiles[item.profile] }}</span>
          <code class="call-name">{{ item.profile }}</code>
        </span>
        <span class="call-profile-words">
          <span v-if="item.warns" class="state call-profile-warning">{{
            t.sessionDialogs.newSession.bypassWarning
          }}</span>
          <span class="state" role="status">{{ summaryWord(item) }}</span>
          <button
            v-if="pathId && profileSummary(item).state === 'changed'"
            class="button quiet"
            type="button"
            data-action="reset-profile"
            @click.prevent="reset({ profile: item.profile })"
          >
            {{ words.reset }}
          </button>
        </span>
      </summary>

      <template v-for="line in entryLines(item)" :key="line.row.entry">
        <div
          class="settings-row call-profile-row"
          role="group"
          :aria-label="labelOf(line.row)"
          :data-entry="line.row.entry"
          :data-state="line.row.state"
        >
          <span class="settings-row-label">
            <span>{{ labelOf(line.row) }}</span>
            <code v-if="flagOf(line.row)" class="call-name">{{ flagOf(line.row) }}</code>
            <small v-if="line.shell" class="settings-row-scope call-profile-shell"
              >{{ own.withShell }}: <code>{{ shownValue(line.shell.value) }}</code></small
            >
            <small v-else-if="line.row.shell" class="settings-row-scope">{{ own.withShell }}</small>
            <small v-if="line.row.loosens" class="settings-row-scope settings-row-note">{{
              t.cliCalls.loosens[line.row.loosens]
            }}</small>
            <code v-if="(line.row.state === 'locked' || !pathId) && isLong(line.row)" class="call-profile-value">{{
              shownValue(line.row.value)
            }}</code>
          </span>
          <span class="settings-row-control call-profile-control">
            <!-- Im festen Profil steht „fest“ nur einmal, am Namen des Profils. -->
            <span
              v-if="!item.locked"
              class="state"
              :class="{ error: refused[keyOf(item.profile, line.row)] }"
              role="status"
              >{{ stateWord(line.row, keyOf(item.profile, line.row)) }}</span
            >
            <template v-if="line.row.state === 'locked' || !pathId">
              <code v-if="!isLong(line.row)" class="call-profile-value">{{ shownValue(line.row.value) }}</code>
            </template>
            <template v-else>
              <input
                v-if="profileEditor(line.row) === 'switch'"
                type="checkbox"
                :aria-label="labelOf(line.row)"
                :checked="line.row.value === 'present'"
                @change="save(item.profile, line.row, checked($event) ? 'present' : 'absent')"
              />
              <select
                v-else-if="profileEditor(line.row) === 'mode' && line.row.value !== 'absent'"
                :aria-label="labelOf(line.row)"
                :value="valueText(current(item.profile, line.row))"
                @change="save(item.profile, line.row, { value: typed($event) })"
              >
                <option v-for="mode in modesOf(pathId, valueText(current(item.profile, line.row)) ?? '')" :key="mode" :value="mode">
                  {{ modeName(mode) }}
                </option>
              </select>
              <input
                v-else
                class="call-profile-input"
                :aria-label="labelOf(line.row)"
                :aria-invalid="refused[keyOf(item.profile, line.row)] ? 'true' : undefined"
                :disabled="line.row.value === 'absent'"
                :value="line.row.value === 'absent' || isUserRules(line.row.value) ? '' : valueText(line.row.value)"
                :placeholder="isUserRules(line.row.value) ? own.userRules : undefined"
                spellcheck="false"
                @change="save(item.profile, line.row, { value: typed($event) })"
              />
              <button
                v-if="profileEditor(line.row) !== 'switch' && line.row.value !== 'absent'"
                class="button quiet"
                type="button"
                @click="save(item.profile, line.row, 'absent')"
              >
                {{ words.remove }}
              </button>
            </template>
            <button
              v-if="line.row.state === 'changed' && !pending[keyOf(item.profile, line.row)]"
              class="button quiet"
              type="button"
              @click="reset({ profile: item.profile, row: line.row })"
            >
              {{ words.reset }}
            </button>
          </span>
        </div>
        <div v-if="pending[keyOf(item.profile, line.row)]" class="settings-confirm call-profile-confirm">
          <span role="alert">{{ pending[keyOf(item.profile, line.row)]!.loosens }}</span>
          <button class="button quiet" type="button" @click="cancel(item.profile, line.row)">
            {{ t.nativeOptions.fullConfirmation.cancel }}
          </button>
          <button class="button" type="button" @click="confirmChange(item.profile, line.row)">
            {{ t.nativeOptions.fullConfirmation.confirm }}
          </button>
        </div>
      </template>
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

/* Die Zeilen eines Profils rücken unter seinen Namen ein; die letzte trägt keine eigene Linie. */
.call-profile-row {
  padding-left: 16px;
}

.call-profile-row:last-of-type {
  border-bottom: 0;
}

.call-name {
  color: var(--muted);
  font: var(--text-s) / 1.4 var(--mono);
  font-weight: 400;
  overflow-wrap: anywhere;
}

.call-profile-shell code {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-profile-control {
  flex-wrap: wrap;
}

.call-profile-value {
  min-width: 0;
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.settings-row-control .call-profile-value {
  text-align: right;
}

.call-profile-input {
  width: 220px;
  max-width: 100%;
  font: var(--text-s) / 1.4 var(--mono);
}

.call-profile-confirm {
  margin-left: 16px;
}
</style>
