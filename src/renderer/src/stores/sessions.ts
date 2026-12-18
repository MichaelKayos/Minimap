import { defineStore } from 'pinia'
import { useEnvironmentStore } from './environment'
import { computed, ref, shallowRef } from 'vue'
import type { Session, SessionList } from '../../../shared/session'
import { followValue } from '../../../shared/contract/follow-value'
import { rasterRank } from '../sessions/raster-tiles'
import { readableError, type ReadableError } from '../errors/readable-error'
import { m } from '../composables/use-i18n'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import type { SessionId } from '../../../shared/brands'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { useNativeChatStore } from './native-chat'

/** Beendet: Sie läuft nirgends mehr und liegt im Button „Beendet“, nicht im Raster. */
function isEnded({ status, location }: Session): boolean {
  return status === 'ended' && location === 'nowhere'
}

/** Die Sessions der Umgebung dieses Fensters. */
export const useSessionsStore = defineStore('sessions', () => {
  const chat = useNativeChatStore()
  /** `undefined`, solange noch keine Liste da ist. */
  const sessions = shallowRef<Session[]>()
  const failure = ref<ReadableError>()
  /**
   * Die Sessions für das Raster, nach Status. Die Liste kommt nach Startzeit,
   * und diese Folge bleibt innerhalb eines Status erhalten. Archivierte und
   * beendete stehen nicht darin.
   */
  const inRaster = computed(() =>
    sessions.value
      ?.filter((session) => !session.archived && !isEnded(session))
      .sort((a, b) => rasterRank(a.status) - rasterRank(b.status))
  )
  /** Beendete, die nicht archiviert sind. */
  /** Die neueste zuerst (U13). */
  const newestFirst = <T extends { lastActivity: number }>(list: T[]): T[] =>
    list.toSorted((a, b) => b.lastActivity - a.lastActivity)
  const ended = computed(() => sessions.value && newestFirst(sessions.value.filter((s) => !s.archived && isEnded(s))))
  const archived = computed(() => sessions.value && newestFirst(sessions.value.filter(({ archived }) => archived)))

  function source() {
    return {
      rows: [] as Session[],
      pending: true,
      error: undefined as ReadableError | undefined,
      deleted: new Set<SessionId>()
    }
  }
  const native = source(),
    terminal = source()
  const environment = useEnvironmentStore()
  let root: string | undefined
  const loadingLists = ref(false)
  function availability(id: SessionId) {
    const row = sessions.value?.find((item) => item.id === id)
    if (row) {
      const owner = row.kind === 'native' ? native : terminal
      return owner.pending ? 'checking' : owner.error ? 'unavailable' : 'available'
    }
    if (native.deleted.has(id) || terminal.deleted.has(id)) return 'deleted'
    if (loadingLists.value) return 'checking'
    return failure.value ? 'unavailable' : 'missing'
  }
  /** Ein fehlendes Statuswort allein ist kein Nachweis für einen Ausfall. */
  function statusFallback(id: SessionId | '' | undefined): string {
    return id && availability(id) === 'unavailable' ? m().providerSettings.unknown : ''
  }
  function visible(state: ReturnType<typeof source>) {
    if (!state.pending && !state.error) return state.rows
    // Frühere Aktivität ist weder eine Freigabe noch ein belegter aktueller Ort.
    return state.rows.map(
      ({ status: _status, location: _location, hostApp: _host, waitingFor: _waiting, ...row }) => row
    )
  }
  function combine() {
    loadingLists.value = native.pending || terminal.pending
    failure.value = terminal.error ?? native.error
    // Eine Überschneidung erlaubt keine Zuordnung anhand der Reihenfolge.
    const all = [...visible(native), ...visible(terminal)]
    const ids = new Set<SessionId>()
    const ambiguous = new Set<SessionId>()
    for (const { id } of all) {
      if (ids.has(id)) ambiguous.add(id)
      ids.add(id)
    }
    if (ambiguous.size) failure.value ??= readableError(undefined)
    const rows = ambiguous.size ? all.filter((row) => !ambiguous.has(row.id)) : all
    sessions.value = rows.length || (!loadingLists.value && !failure.value) ? rows : undefined
  }
  const nativeFailure = ref<NativeReason>()
  const retrying = ref(false)
  function failed(state: ReturnType<typeof source>, error: unknown) {
    state.pending = false
    state.error = readableError(error)
    combine()
  }
  function accept(state: ReturnType<typeof source>, list: SessionList) {
    if (list.unavailable) return failed(state, undefined)
    state.pending = false
    state.error = undefined
    state.rows = list.sessions
    for (const id of list.deleted ?? []) state.deleted.add(id)
    for (const row of state.rows) state.deleted.delete(row.id)
    combine()
  }
  function applyNative(list: Awaited<ReturnType<typeof api.native.overview>>) {
    nativeFailure.value = list.reason ?? (list.unavailable ? 'unavailable' : undefined)
    if (nativeFailure.value) return failed(native, undefined)
    const current = new Set(list.sessions.map((row) => row.id))
    for (const { id } of native.rows) if (!current.has(id)) chat.discardDraft(id)
    accept(native, list)
  }
  async function retryNative() {
    if (!nativeFailure.value || retrying.value) return
    retrying.value = true
    try {
      const list = await api.native.overview()
      if (nativeFailure.value) applyNative(list)
    } catch {
      if (nativeFailure.value) nativeFailure.value = 'unavailable'
    } finally {
      retrying.value = false
    }
  }
  /** Lädt die Liste und hält sie aktuell, solange das Fenster offen ist. */
  const follow = followOnce(() => {
    const next = environment.environment?.path
    if (!next || root !== next) {
      Object.assign(native, source())
      Object.assign(terminal, source())
    }
    root = next
    nativeFailure.value = undefined
    native.pending = terminal.pending = true
    native.error = terminal.error = undefined
    combine()
    return [
      followValue(api.native.onOverviewChanged, api.native.overview, applyNative, {
        revision: (list) => list.revision,
        onError: (error) => {
          nativeFailure.value = 'unavailable'
          failed(native, error)
        }
      }),
      followValue(api.sessions.onChanged, api.sessions.list, (list) => accept(terminal, list), {
        revision: (list) => list.revision,
        onError: (error) => failed(terminal, error)
      })
    ]
  })

  /** Archiviert eine Session; Fehler und Hinweis behandelt der Aufrufer. */
  function archive(sessionId: SessionId): ReturnType<typeof api.sessions.archive> {
    return api.sessions.archive(sessionId)
  }

  /** Benennt eine Session um; Fehler und Hinweis behandelt der Aufrufer. */
  function rename(request: Parameters<typeof api.sessions.rename>[0]): ReturnType<typeof api.sessions.rename> {
    if (sessions.value?.some((item) => item.id === request.sessionId && item.kind === 'native')) {
      return api.native.rename(request).then((result) =>
        'reason' in result
          ? {
              ok: false as const,
              failure: { kind: 'unexpected' as const, message: m().sessionDialogs.newSession.native.failed }
            }
          : { ok: true as const }
      )
    }
    return api.sessions.rename(request)
  }

  async function manageNative(id: SessionId, action: 'close' | 'deleteHistory') {
    const result = await api.native[action](id)
    if (action === 'deleteHistory' && 'value' in result) chat.discardDraft(id)
    return result
  }
  return {
    sessions,
    loadingLists,
    availability,
    statusFallback,
    inRaster,
    ended,
    archived,
    failure,
    follow,
    archive,
    rename,
    nativeFailure,
    retryNative,
    retrying,
    manageNative
  }
})
