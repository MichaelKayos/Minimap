import { isClaudeInstance } from '../../../shared/accounts/instance'
import { computed, type Ref } from 'vue'
import type { Draft } from '../sessions/native-queue'
import type { NativeDraft } from '../../../shared/contract/native'
import type { SessionId } from '../../../shared/brands'
import type { Access } from '../../../shared/sessions/native-draft'
import { permittedNativeProfiles, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import { targets } from '../../../shared/provider-settings'
import {
  accessOf,
  confirmsProfile,
  permissionItems,
  selectModel,
  sessionModel,
  type OptionItem,
  type OptionsState
} from '../sessions/native-options'
import { useFullConfirmation } from './use-full-confirmation'
import { useMessages } from './use-i18n'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'
import { useNativeChatStore } from '../stores/native-chat'

export type OptionKind = 'selection' | 'effort' | 'access'
export type { OptionItem }
type Options = NativeDraft['options']
type Source = {
  sessionId: SessionId
  capabilities: NativeCapabilities
  snapshot: OptionsState
  draft: Draft
  busy: boolean
}
export function useNativeOptions(props: Source, options: Ref<Options>) {
  const messages = useMessages()
  const t = computed(() => messages.value.nativeOptions)
  const notices = useNoticesStore()
  const chat = useNativeChatStore()
  // Das Profil, das auf seine Bestätigung wartet (cli-aufrufe/40); bis dahin gilt das vorige.
  // Die Session gilt erst als bestätigt, wenn das Profil auch wirklich gesetzt ist.
  const full = useFullConfirmation((key: Options['profile']) => {
    if (props.busy || !editable() || !selectable(key)) return
    applyAccess(key)
    chat.confirmFull(props.sessionId)
  })
  const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot.config : undefined))
  const model = computed(() => props.capabilities.models.find((item) => item.id === options.value.model))
  // Bei Ollama ist das Modell je Session fest (G22): nach dem ersten Lauf keine Wahl mehr, ein anderes heißt neue Session.
  const ollama = computed(() => String(props.snapshot.providerId) === targets.ollama.instanceId)
  const fixedModel = computed(() => ollama.value && sessionModel(props.snapshot) !== undefined)
  const profiles = computed(() => permittedNativeProfiles(props.capabilities))
  const approval = computed(() => profiles.value.includes('approval'))
  const commands = computed(() => approval.value && props.capabilities.features['command-approval'] === 'confirmed')
  const access = computed(() => accessOf(!!props.draft.planning, active.value, options.value))
  const planAvailable = computed(() => !props.draft.review && !props.draft.plan && profiles.value.includes('read-only'))
  const permissions = computed(() =>
    permissionItems({
      profiles: profiles.value,
      approval: approval.value,
      commands: commands.value,
      planAvailable: planAvailable.value,
      planReserved: !!props.draft.plan,
      claude: isClaudeInstance(props.snapshot.providerId)
    })
  )
  const profileLabel = computed(
    () => permissions.value.find((item) => item.key === access.value)?.label ?? t.value.unknown
  )
  // Bei Ollama heißt der Aufwand „Denken“ mit „aus“ und „an“ wie im Startdialog (G20): `high` ist an, sonst aus.
  function level(key: string) {
    if (ollama.value) return key === 'high' ? t.value.thinking.on : t.value.thinking.off
    return Object.entries(t.value.efforts).find(([id]) => id === key)?.[1] ?? key
  }
  const effortLabel = computed(() => {
    if (!model.value?.efforts.length) return undefined
    const label = level(options.value.effort ?? 'default')
    return ollama.value ? t.value.thinking.chip(label) : label
  })
  const effortOptions = computed(() => {
    const rows: OptionItem[] = (model.value?.efforts ?? []).map((key) => ({ key, label: level(key) }))
    if (!model.value?.defaultEffort)
      rows.unshift({ key: '', label: ollama.value ? level('') : t.value.providerDefault })
    return rows
  })
  function menu(kind: OptionKind) {
    if (kind === 'access')
      return {
        kind,
        title: t.value.access,
        items: permissions.value,
        selected: access.value,
        locked: props.snapshot.phase !== 'free' && props.snapshot.phase !== 'draft',
        hint: accessHint(),
        pending: full.waiting.value
      }
    return kind === 'effort' ? effortMenu() : modelMenu()
  }
  function effortMenu() {
    const selected = options.value.effort ?? ''
    const items = effortOptions.value
    const title = ollama.value ? t.value.thinking.title : t.value.effort
    return { kind: 'effort' as const, title, items, selected, locked: false, hint: undefined }
  }
  function modelMenu() {
    return {
      kind: 'selection' as const,
      title: t.value.model,
      items: props.capabilities.models.map((item) => ({ key: item.id, label: item.id })),
      selected: options.value.model,
      locked: fixedModel.value,
      hint: fixedModel.value ? t.value.modelFixed : undefined
    }
  }
  function accessHint() {
    if (active.value) return t.value.locked
    if (commands.value) return t.value.shellWarning
    return approval.value ? t.value.fileApprovalHint : t.value.unavailable
  }
  function selectable(key: string): key is Options['profile'] {
    if (key === 'read-only') return true
    if (key === 'approval') return approval.value
    return (key === 'workspace' || key === 'full') && profiles.value.includes(key)
  }
  /** Ob die Wahl noch auf ihre Bestätigung wartet: einmal je Session, nur bei Profilen, die sie verlangen (Q11). */
  function awaitsConfirmation(key: string): boolean {
    const asks = confirmsProfile(key) && selectable(key) && !chat.fullConfirmed(props.sessionId)
    return full.ask(asks ? key : undefined)
  }
  const editable = () => props.snapshot.phase === 'free' || props.snapshot.phase === 'draft'
  function changeAccess(key: string) {
    if (!editable() || awaitsConfirmation(key)) return
    applyAccess(key)
  }
  function applyAccess(key: string) {
    const { model, effort } = options.value
    // Nur hier wählt der Nutzer den Zugriff, auch wenn derselbe schon dasteht (remote-control/546).
    const choice = (access: Access) => {
      props.draft.access = access
      options.value = { model, effort, ...access }
    }
    if (key === 'plan') {
      if (!planAvailable.value) return
      props.draft.planning = true
      // Nur für den Plan: Danach gilt wieder, was der Nutzer zuvor gewählt hat.
      options.value = { model, effort, profile: 'read-only' }
      return
    }
    props.draft.planning = false
    if (key === 'shell' && commands.value) choice({ profile: 'approval', shell: true })
    else if (selectable(key)) choice({ profile: key })
  }
  function choose(kind: OptionKind, key: string) {
    if (props.busy) return
    if (kind === 'access') return changeAccess(key)
    if (kind === 'effort') {
      if (effortOptions.value.some((item) => item.key === key))
        options.value = { ...options.value, effort: key || null }
      return
    }
    chooseModel(key)
  }
  function chooseModel(key: string) {
    const item = props.capabilities.models.find((entry) => entry.id === key)
    if (!item || fixedModel.value) return
    const selected = selectModel(item, options.value.effort)
    options.value = { ...options.value, model: selected.model, effort: selected.effort }
    if (selected.adjusted)
      notices.show({
        kind: 'window',
        tone: 'hint',
        text: selected.effort ? t.value.adjusted : t.value.unset,
        ttl: NOTICE_TTL.success
      })
  }
  return {
    menu,
    choose,
    confirmFull: full.confirm,
    cancelFull: full.cancel,
    pending: full.waiting,
    profileLabel,
    effortLabel,
    hasEffort: computed(() => !!model.value?.efforts.length)
  }
}
