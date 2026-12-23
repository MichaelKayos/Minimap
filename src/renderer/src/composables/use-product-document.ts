import { computed, ref, shallowRef, onScopeDispose, type InjectionKey } from 'vue'
import * as v from 'valibot'
import { useStudioModelStore } from '../stores/studio-model'
import {
  emptyModel,
  productResponseSchema,
  type SourceBaseline,
  type ProductCommand,
  type ProductResponse,
  type ProductModel,
  type ProductView
} from '../../../shared/studio/product-model'

/** Eine Bearbeitung im selben Entwurf wie alle übrigen Änderungen, ohne eigenen Schreibkanal. */
export const sourceBaseline: InjectionKey<{
  readonly saved: SourceBaseline | undefined
  readonly draft: SourceBaseline | undefined
  readonly editable: boolean
  stage(value: SourceBaseline): void
}> = Symbol('sourceBaseline')

type Reason = Extract<ProductResponse, { reason: string }>['reason']
type Origin = Extract<ProductCommand, { action: 'save' }>['origin']
const resultSchema = v.pipe(v.string(), v.parseJson(), productResponseSchema)

export function useProductDocument(environment?: string) {
  const studio = useStudioModelStore()
  const base = shallowRef<ProductView>({ model: emptyModel(), expected: null, active: null })
  const draft = shallowRef(base.value.model)
  const past = shallowRef<ProductModel[]>([])
  const future = shallowRef<ProductModel[]>([])
  const revision = computed(() => base.value.expected?.revision ?? 0)
  const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(base.value.model))
  const busy = ref(false)
  const ready = ref(!environment)
  const reason = ref<Reason>()
  const proposalRevision = ref<number>()
  const undoAllowed = computed(() => proposalRevision.value === revision.value && !dirty.value)
  let live = true
  let origin: Origin = 'manual'
  onScopeDispose(() => {
    live = false
  })

  async function request(command: ProductCommand) {
    if (!environment || busy.value || !live) return false
    busy.value = true
    reason.value = undefined
    try {
      const raw = await studio.model(environment, command)
      if (!live) return false
      const response = v.safeParse(resultSchema, raw)
      if (!response.success) {
        reason.value = 'invalid'
        return false
      }
      const data = response.output
      if ('reason' in data) {
        reason.value = data.reason
        return false
      }
      // Das Zurücksetzen betrifft nur das Profil. Eine inzwischen fremde
      // Projektfassung darf nie zur Schreibgrundlage des offenen Entwurfs werden.
      base.value = command.action === 'reset' ? { ...base.value, active: null } : data
      if (command.action === 'load' || command.action === 'save') draft.value = data.model
      ready.value = true
      return true
    } catch {
      reason.value = 'unavailable'
      return false
    } finally {
      busy.value = false
    }
  }

  async function load() {
    if (await request({ action: 'load' })) {
      proposalRevision.value = undefined
      past.value = []
      future.value = []
      origin = 'manual'
    }
  }
  function edit(model: ProductModel, source: Origin = 'manual') {
    if (busy.value || !ready.value || JSON.stringify(model) === JSON.stringify(draft.value)) return
    past.value = [...past.value.slice(-29), draft.value]
    proposalRevision.value = undefined
    future.value = []
    draft.value = model
    origin = source
  }
  function move(direction: 'undo' | 'redo') {
    const [from, to] = direction === 'undo' ? [past, future] : [future, past]
    const value = from.value.at(-1)
    if (!value || busy.value) return
    proposalRevision.value = undefined
    to.value = [...to.value, draft.value]
    from.value = from.value.slice(0, -1)
    draft.value = value
    origin = 'manual'
  }
  function save() {
    return request({ action: 'save', expected: base.value.expected, model: draft.value, origin })
  }
  async function apply(proposal: { model: ProductModel; revision: number }) {
    if (busy.value) return
    if (proposal.revision !== revision.value) {
      reason.value = 'conflict'
      return
    }
    edit(proposal.model, 'proposal')
    if (environment) {
      if (!(await save())) return
    } else
      base.value = { ...base.value, model: draft.value, expected: { version: 'example', revision: revision.value + 1 } }
    proposalRevision.value = revision.value
  }
  async function undoProposal() {
    if (!undoAllowed.value || !past.value.length || busy.value) return
    move('undo')
    if (environment) await save()
    else
      base.value = { ...base.value, model: draft.value, expected: { version: 'example', revision: revision.value + 1 } }
  }
  async function select(copy: boolean) {
    if (copy && (!base.value.expected || dirty.value)) return false
    return request(
      copy && base.value.expected ? { action: 'activate', expected: base.value.expected } : { action: 'reset' }
    )
  }
  if (environment) void load()
  return {
    base,
    draft,
    revision,
    dirty,
    busy,
    ready,
    reason,
    past,
    future,
    load,
    edit,
    move,
    save,
    apply,
    undoAllowed,
    undoProposal,
    select
  }
}
