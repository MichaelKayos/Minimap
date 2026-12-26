import { computed, ref, watch } from 'vue'
import type { InboxGrant } from '../../../shared/agent-inbox/access'
import type { InboxDiagnostic } from '../../../shared/agent-inbox/model'
import type { ProfilePreset } from '../../../shared/agent-inbox/profile-presets'
import {
  inboxProfileId,
  type InboxProfileOpenResult,
  type InboxProfilePreview,
  type InboxProfileWrite,
  type InboxProfileWriteResult
} from '../../../shared/agent-inbox/profile-edit'
import type { InboxPreferences } from '../../../shared/agent-inbox/view-memory'
import {
  agentMark,
  confirmsSave,
  preparedFields,
  profileCommand,
  requestedFields,
  type ProfileDialog
} from '../agent-inbox/profiles'
import { editableProfile } from '../../../shared/agent-inbox/profile-fields'
import { latest } from '../util/latest'
import { useFullConfirmation } from './use-full-confirmation'
import { useInboxProfileMessages } from './use-inbox-profile-messages'

type Marks = NonNullable<InboxPreferences['marks']>

/** Was der Dialog liest und schreibt; die Komponente reicht Stores, Fokus und `close` herein. */
export interface ProfileServices {
  open: (id: string) => Promise<InboxProfileOpenResult>
  preview: (command: InboxProfileWrite) => Promise<InboxProfilePreview>
  save: (command: InboxProfileWrite) => Promise<InboxProfileWriteResult>
  marks: () => Marks | undefined
  rememberMarks: (marks: Marks) => void
  close: () => void
  /** Setzt den Fokus auf das Namensfeld, sobald es da ist. */
  focus: () => Promise<void>
}

interface ProfileInputs {
  initial: 'list' | 'new'
  editId?: string | undefined
  grant?: InboxGrant | undefined
}

/**
 * Anlegen und Bearbeiten von Agentenprofilen der Inbox (infrastructure/24): erst Name oder Vorlage
 * (`prep`), dann die Felder mit Vorschau der Datei. „Speichern“ holt die Vorschau; braucht sie
 * eine Freigabe, zeigt der Dialog erst die Rechte (`review`) und speichert mit „Erlauben“. Jede
 * Änderung an den Feldern verwirft Vorschau und Rückfrage; eine ältere Vorschau zählt dann nicht.
 * Mit `full` wartet jedes Speichern zuerst auf „Bestätigen“ an Ort und Stelle (`fullPending`, cli-aufrufe/41).
 */
export function useInboxProfileEditor(inputs: ProfileInputs, services: ProfileServices) {
  const t = useInboxProfileMessages()
  const requested = inputs.grant?.requested
  const dialog = ref<ProfileDialog>({ kind: inputs.initial })
  const busy = ref(false)
  const error = ref<InboxDiagnostic['reason']>()
  const fields = ref(requested ? requestedFields(requested) : editableProfile())
  const prep = ref(inputs.initial === 'new' && !inputs.grant)
  const preset = ref<ProfilePreset | ''>('')
  const mark = ref(requested ? agentMark(requested.actor.slice(6), true) : agentMark('', false))
  const preview = ref<Extract<InboxProfilePreview, { ok: true }>>()
  const review = ref(false)
  const full = useFullConfirmation((_: true) => save(true))
  const previewOpen = ref(false)
  const canContinue = computed(() => !!fields.value.name.trim() || !!preset.value)
  const external = computed(() => fields.value.provider === 'mailbox')
  const closeOnSave = !!inputs.editId || inputs.initial === 'new'
  const next = latest()
  let refresh: ReturnType<typeof setTimeout> | undefined

  watch(
    fields,
    () => {
      next()
      preview.value = undefined
      review.value = false
      full.cancel()
    },
    { deep: true, flush: 'sync' }
  )
  watch(
    fields,
    () => {
      if (!previewOpen.value) return
      clearTimeout(refresh)
      refresh = setTimeout(() => void showPreview(), 200)
    },
    { deep: true }
  )

  function prepare(): void {
    const prepared = preparedFields(fields.value, preset.value, t.value.inboxProfile.presets)
    if (!prepared) return
    fields.value = prepared
    mark.value = agentMark(inboxProfileId(prepared.name), external.value)
    prep.value = false
    void services.focus()
  }

  const command = (): InboxProfileWrite | undefined => profileCommand(dialog.value, fields.value, requested?.actor)

  async function showPreview(): Promise<void> {
    const value = command()
    if (!value) return
    const current = next()
    const result = await services.preview(value)
    if (!current()) return
    if ('reason' in result) {
      error.value = result.reason
      return
    }
    error.value = undefined
    preview.value = result
  }

  function setPreviewOpen(open: boolean): void {
    previewOpen.value = open
    if (open) void showPreview()
  }

  function showList(): void {
    dialog.value = { kind: 'list' }
    error.value = undefined
  }

  function cancel(): void {
    if (full.cancel()) return
    if (review.value) review.value = false
    else if (inputs.initial === 'new' || inputs.editId) services.close()
    else showList()
  }

  function newProfile(): void {
    fields.value = editableProfile()
    error.value = undefined
    prep.value = true
    preset.value = ''
    dialog.value = { kind: 'new' }
    void services.focus()
  }

  async function editProfile(profileId: string): Promise<void> {
    if (busy.value) return
    busy.value = true
    error.value = undefined
    const loaded = await services.open(profileId)
    busy.value = false
    if ('reason' in loaded) {
      error.value = loaded.reason
      return
    }
    fields.value = editableProfile(loaded.profile, profileId)
    prep.value = false
    mark.value = { ...(services.marks()?.[profileId] ?? agentMark(profileId, loaded.profile?.provider === 'mailbox')) }
    dialog.value = { kind: 'edit', id: profileId, version: loaded.version }
    await services.focus()
  }

  /** Ob gespeichert werden darf; braucht die Vorschau eine Freigabe, erst nach der Rückfrage. */
  async function canSave(): Promise<boolean> {
    if (review.value) return true
    await showPreview()
    if (!preview.value) return false
    review.value = !!preview.value.approval
    return !review.value
  }

  async function write(input: InboxProfileWrite): Promise<void> {
    if (!(await canSave())) return
    const approval = preview.value?.approval
    const saved = await services.save(approval ? { ...input, approval } : input)
    if ('reason' in saved) {
      error.value = saved.reason
      review.value = false
      return
    }
    services.rememberMarks({ ...services.marks(), [saved.id]: { ...mark.value } })
    if (closeOnSave) services.close()
    else showList()
  }

  async function save(confirmed = false): Promise<void> {
    if (prep.value) return prepare()
    const input = command()
    if (!input || busy.value || (full.pending.value && !confirmed)) return
    if (full.ask(!confirmed && !review.value && confirmsSave(fields.value) ? true : undefined)) return
    clearTimeout(refresh)
    busy.value = true
    error.value = undefined
    try {
      await write(input)
    } finally {
      busy.value = false
    }
  }

  /** „Bestätigen“ an Ort und Stelle: speichert weiter wie „Speichern“, mit Vorschau und Freigabe der Rechte. */
  async function confirmFull(): Promise<void> {
    if (!busy.value) await full.confirm()
  }

  function dispose(): void {
    clearTimeout(refresh)
  }

  const id = computed(() => (dialog.value.kind === 'edit' ? dialog.value.id : undefined))

  return {
    requested,
    dialog,
    busy,
    error,
    fields,
    prep,
    preset,
    mark,
    preview,
    review,
    fullPending: full.pending,
    canContinue,
    id,
    setPreviewOpen,
    cancel,
    newProfile,
    editProfile,
    save: () => save(),
    confirmFull,
    dispose
  }
}
