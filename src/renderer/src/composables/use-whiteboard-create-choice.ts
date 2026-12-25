/**
 * Gruppe und Vorlage im Dialog „Neues Whiteboard“ (whiteboard-vorlagen/02, Entscheidungen 3, 4
 * und 8; Clickdummy `create`): Standard ist die leere Canvas, die Auswahl einer Vorlage zeigt die
 * Kopie, wie sie entstünde. Die Bezüge prüft der Hauptprozess dafür am Ort neuer Boards; was dort
 * nicht erreichbar ist, steht als leerer Platzhalter in der Vorschau und als Zahl darunter.
 *
 * Fehlt die Vorlage (beim Wählen oder beim Erstellen), lädt die Bibliothek neu und die Auswahl
 * springt auf die leere Canvas zurück; Name und Gruppe bleiben. Erstellen wartet auf die Vorschau und
 * nennt ihren Stand; ergäbe die Vorlage inzwischen anderes, lädt sie neu (`reload`). Antworten zu einer früheren Auswahl
 * zählen nicht mehr. Die Gruppe steht zu Beginn auf der Gruppe, die die Übersicht zeigt.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { WhiteboardScope, WhiteboardTemplatePreview } from '../../../shared/contract/whiteboard-library'
import type { FileReason } from '../../../shared/file-problem'
import { groupTree, parentChoices } from '../../../shared/whiteboards/group-tree'
import { api } from '../app/api'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../stores/whiteboard-overview'
import { boardPreview, type BoardPreview, type PreviewProblem } from '../whiteboards/board-preview'

/** Was unter der Auswahl steht: lädt, die Kopie mit der Zahl ihrer Platzhalter, oder ein Grund. */
type ChoicePreview =
  | { kind: 'loading' }
  | { kind: 'ready'; preview: BoardPreview; neutral: number; hash: string }
  | { kind: 'problem'; problem: PreviewProblem }

/** Leere Canvas statt einer Vorlage. */
export const BLANK = ''

const PROBLEMS: Partial<Record<FileReason, PreviewProblem>> = {
  'too-large': 'tooLarge',
  'not-text': 'invalid',
  outside: 'outside'
}

function previewOf(answer: WhiteboardTemplatePreview): ChoicePreview | 'gone' {
  if ('refused' in answer) return 'gone'
  if ('reason' in answer) {
    return { kind: 'problem', problem: PROBLEMS[answer.reason] ?? 'unreadable' }
  }
  return {
    kind: 'ready',
    preview: boardPreview({ kind: 'text', text: answer.text, hash: '' }),
    neutral: answer.neutral.length,
    hash: answer.hash
  }
}

export function useWhiteboardCreateChoice(scope: () => WhiteboardScope, initialTemplate?: string) {
  const library = useWhiteboardLibraryStore()
  const overview = useWhiteboardOverviewStore()

  const loaded = computed(() => (library.library?.scope === scope() ? library.library : undefined))
  const templates = computed(() => loaded.value?.templates ?? [])
  const groups = computed(() => {
    const all = loaded.value?.groups ?? []
    return parentChoices(groupTree(all), all)
  })

  const group = ref(groups.value.some((choice) => choice.id === overview.view) ? overview.view : '')
  const template = ref(initialTemplate ?? BLANK)
  const preview = shallowRef<ChoicePreview>()
  /** Was mit der gewählten Vorlage war: Es gab sie nicht mehr, oder sie ergab anderes. Gilt bis zur nächsten Auswahl. */
  const problem = ref<'gone' | 'changed'>()
  let asked = 0

  /** Die Gruppe nur, wenn es sie im Bereich gibt; „Alle“ und „Ohne Gruppe“ sind keine. */
  const chosenGroup = computed(() =>
    groups.value.some((choice) => choice.id === group.value) ? group.value : undefined
  )
  /** Die Vorlage mit dem Stand ihrer Vorschau; ohne Vorlage und solange die Vorschau fehlt, keine. */
  const chosenTemplate = computed(() =>
    template.value !== BLANK && preview.value?.kind === 'ready'
      ? { id: template.value, hash: preview.value.hash }
      : undefined
  )
  /** Eine Vorlage ist gewählt, ihre Vorschau aber nicht da: Erstellen wartet. */
  const waiting = computed(() => template.value !== BLANK && !chosenTemplate.value)

  /** Die Vorlage gibt es nicht mehr: neu laden, zurück zur leeren Canvas. */
  async function forget(): Promise<void> {
    asked++
    template.value = BLANK
    preview.value = undefined
    problem.value = 'gone'
    await library.load(scope())
  }

  async function show(id: string): Promise<void> {
    const run = ++asked
    preview.value = { kind: 'loading' }
    let answer: WhiteboardTemplatePreview
    try {
      answer = await api.whiteboardLibrary.previewFromTemplate({ scope: scope(), id })
    } catch {
      answer = { reason: 'failed', entry: '' }
    }
    if (run !== asked) return
    const next = previewOf(answer)
    if (next === 'gone') return forget()
    preview.value = next
  }

  /** Die Vorlage ergäbe anderes als die Vorschau: neu zeigen, die Auswahl bleibt. */
  async function reload(): Promise<void> {
    problem.value = 'changed'
    await show(template.value)
  }

  function choose(id: string): void {
    problem.value = undefined
    template.value = id
  }

  watch(
    template,
    (id) => {
      if (id === BLANK) {
        asked++
        preview.value = undefined
        return
      }
      void show(id)
    },
    { immediate: true }
  )

  return {
    templates,
    groups,
    group,
    template,
    preview,
    problem,
    waiting,
    chosenGroup,
    chosenTemplate,
    choose,
    forget,
    reload
  }
}

export type WhiteboardCreateChoice = ReturnType<typeof useWhiteboardCreateChoice>
