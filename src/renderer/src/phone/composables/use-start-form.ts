/**
 * Was jedes Eingabefeld für eine neue Session braucht: Projekt, Angebot des Rechners, die Auswahl daraus und ob sich
 * absenden lässt. Wohin die Session gehört, weiß die Ansicht (`NewSession.vue`, `SessionStart.vue`).
 */
import { computed, type Ref } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import { draftingWith, startingWith, type StartChoice } from '../start/start-choice'
import { useConnection } from './use-connection'
import { useOffer } from './use-offer'
import { useStartChoice } from './use-start-choice'
import { useStartImages } from './use-start-images'

interface Form {
  /** Nur dieses Projekt; ohne wählt der Nutzer, anfangs steht `named` da. */
  fixed?: string | undefined
  named?: string | undefined
  /** Die Session, die der neue Chat fortsetzt. */
  source?: RemoteRow | undefined
  /** Er beginnt als Idee, wo eine entstehen kann. */
  idea?: boolean | undefined
  starting: () => boolean
  prompt: Readonly<Ref<string>>
  /** Zu welchem Formular die angehängten Bilder gehören (`use-new-session.ts`). */
  form: string
}

export function useStartForm({ fixed, named, source, idea, starting, prompt, form }: Form) {
  const { online } = useConnection()
  const { allowed, projects, project, closed, offer, failed, hint, load, choose } = useOffer({ fixed, named })
  const begin: Partial<StartChoice> = idea ? { folder: 'idea' } : startingWith(source)
  const { choice, pick } = useStartChoice(offer, begin, !!source)
  const drafting = computed(() => offer.value && draftingWith(offer.value, source?.provider))
  /** Was zur Wahl steht: Für eine Idee fehlt, wer nur lesen darf. */
  const shown = computed(() => (choice.value?.folder === 'idea' ? drafting.value : offer.value))
  /** Die Projekte zur Wahl; ist das der fortgesetzten Session geschlossen, keines. */
  const choices = computed(() => (closed.value ? [] : (projects.value ?? [])))
  const { images, attached } = useStartImages(form, offer, choice)
  const ready = computed(() => online.value && !starting() && !!choice.value && !!prompt.value.trim())
  /** Der Auftrag, wie er dasteht; nichts, solange etwas fehlt. */
  const order = () => {
    if (!ready.value || !choice.value) return undefined
    return { ...choice.value, project: project.value, prompt: prompt.value.trim(), ...attached() }
  }
  /** Für `StartPlace.vue`. */
  const place = computed(() => ({
    projects: choices.value,
    project: project.value,
    worktree: !!offer.value?.worktree,
    drafts: !!drafting.value,
    shared: !!offer.value?.shared,
    folder: choice.value?.folder
  }))
  return { online, allowed, offer, failed, hint, load, choose, choice, pick, shown, place, ready, order, images }
}
