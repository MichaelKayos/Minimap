/** Von der Idee zum Draft-PR: das Gespräch, der mitwachsende Entwurf und die Übergabe an den Autopiloten (nachgespielt). */
import { computed, reactive } from 'vue'
import { sessionStatusWord } from '@src/renderer/src/sessions/status'
import type { HistoryEntry, SessionStatus } from '@src/shared/session'
import type { RemotePr } from './modell'
import { texte } from './texte'

export interface Question {
  subject: string
  choices: string[]
  /** Die Empfehlung des Agenten, immer eine der Antworten. */
  recommended: string
  /** Was der Entwurf festhält, wenn sie beantwortet ist. */
  topic: string
}
export interface Idea {
  id: string
  title: string
  project: string
  repository: string
  isPublic: boolean
  outcome: string
  decisions: { topic: string; answer: string }[]
  open: Question[]
  tickets: string[]
  thinking: boolean
  history: HistoryEntry[]
  version: number
  pr?: number
  /** Was zuletzt nicht geklappt hat. */
  failed?: 'publish'
}

const questions = (): Question[] => [
  {
    subject: 'Woran merkst du, dass es gelungen ist?',
    choices: ['Ich finde jede Rechnung in unter 5 Sekunden', 'Weniger Rückfragen im Support', 'Beides'],
    recommended: 'Ich finde jede Rechnung in unter 5 Sekunden',
    topic: 'Erfolg'
  },
  {
    subject: 'Wonach soll man in der ersten Version suchen können?',
    choices: ['Nummer und Kunde', 'Nummer, Kunde und Betrag', 'Volltext über alle Felder'],
    recommended: 'Nummer, Kunde und Betrag',
    topic: 'Umfang'
  },
  {
    subject: 'Was passiert bei mehr als 100 Treffern?',
    choices: ['Die neuesten 100 zeigen, Rest nachladen', 'Zum Eingrenzen auffordern'],
    recommended: 'Die neuesten 100 zeigen, Rest nachladen',
    topic: 'Viele Treffer'
  }
]
const you = (text: string): HistoryEntry => ({ kind: 'message', role: 'user', text })
const agent = (text: string): HistoryEntry => ({ kind: 'message', role: 'assistant', text })
const tool = (name: string): HistoryEntry => ({ kind: 'tool', name, subagent: false })

const wish = 'Im Kundenportal will ich eine Rechnung sofort finden, ohne durch die Monate zu blättern.'
const found =
  'Heute gibt es nur die Monatsliste. Die Tabelle hat 41.208 Rechnungen, ein Index auf der Nummer ist da, auf dem Kunden nicht.'

/** Jedes Projekt hat sein Repository. */
const repositories: Record<string, Pick<Idea, 'repository' | 'isPublic'>> = {
  Minimap: { repository: 'MichaelKayos/Minimap', isPublic: true }
}
const repositoryOf = (project: string): Pick<Idea, 'repository' | 'isPublic'> =>
  repositories[project] ?? { repository: `jana-b/${project.toLowerCase().replaceAll(' ', '-')}`, isPublic: false }

function sample(id: string, title: string, answered: number, pr?: number): Idea {
  const all = questions()
  const done = all.slice(0, answered)
  return {
    id,
    title,
    project: 'Kundenportal',
    ...repositoryOf('Kundenportal'),
    outcome: 'Eine Rechnung lässt sich direkt suchen, statt die Monate durchzublättern.',
    decisions: done.map((item) => ({ topic: item.topic, answer: item.recommended })),
    open: all.slice(answered),
    tickets: answered === all.length ? tickets : [],
    thinking: false,
    history: [you(wish), tool('Read'), tool('Grep'), agent(found), ...done.flatMap((q) => [agent(q.subject), you(q.recommended)])],
    version: 0,
    ...(pr !== undefined && { pr })
  }
}
const tickets = ['Index auf Kunde und Betrag', 'Suchfeld über der Monatsliste', 'Treffer nachladen']

export const sampleIdeas = (): Idea[] => [
  sample('i-frage', 'Rechnungen direkt suchen', 1),
  { ...sample('i-fertig', 'Export für den Steuerberater', 3), project: 'Minimap', ...repositoryOf('Minimap') }
]

interface Parts {
  ideas: Idea[]
  prs: RemotePr[]
  note: (channel: string, payload: unknown) => void
  /** Beim ersten Versuch scheitern Anlegen und Übergeben. */
  fails: boolean
}
export function createIdeas({ ideas, prs, note, fails }: Parts) {
  let failing = fails
  const list = reactive(ideas)
  const find = (id: string | undefined): Idea | undefined => list.find((idea) => idea.id === id)

  function begin(text: string, project: string): string {
    note('remote.idea.start', { text, project, folder: 'neuer Worktree', access: 'schreibt nur dort' })
    const id = `idee-${list.length}`
    list.unshift({
      ...sample(id, text.split('\n')[0]!.slice(0, 70), 0),
      project,
      ...repositoryOf(project),
      outcome: '',
      open: [],
      history: [you(text)],
      thinking: true
    })
    const idea = find(id)!
    setTimeout(() => {
      if (!idea.thinking) return
      idea.history.push(tool('Read'), tool('Grep'), agent(found))
      idea.outcome = text
      idea.open = questions()
      idea.thinking = false
      idea.version++
    }, 2600)
    return id
  }
  function answer(idea: Idea, text: string): void {
    const [question, ...rest] = idea.open
    if (!question) return
    note('remote.idea.answer', { idea: idea.title, question: question.subject, answer: text })
    idea.history.push(agent(question.subject), you(text))
    idea.decisions.push({ topic: question.topic, answer: text })
    idea.open = []
    idea.thinking = true
    idea.version++
    setTimeout(() => {
      idea.open = rest
      idea.thinking = false
      if (!rest.length) {
        idea.tickets = tickets
        idea.history.push(agent('Der Entwurf ist vollständig: drei Entscheidungen, drei Tickets, keine offene Frage.'))
      }
      idea.version++
    }, 1500)
  }
  /** Eine Nachricht ohne offene Frage: eine Ergänzung zum Entwurf. */
  function tell(idea: Idea, text: string): void {
    note('remote.prompt', { idea: idea.title, prompt: text })
    idea.history.push(you(text))
    idea.thinking = true
    idea.version++
    setTimeout(() => {
      if (!idea.thinking) return
      idea.history.push(agent('Ergänzt. Der Entwurf ist auf dem neuen Stand.'))
      idea.thinking = false
      idea.version++
    }, 1500)
  }
  function stopThinking(idea: Idea): void {
    note('remote.interrupt', { idea: idea.title })
    idea.thinking = false
    idea.version++
  }
  function publish(idea: Idea): void {
    delete idea.failed
    if (failing) {
      failing = false
      idea.failed = 'publish'
      return
    }
    const number = Math.max(...prs.map((pr) => pr.number), 360) + 1
    note('remote.idea.publish', { idea: idea.title, repository: idea.repository, draft: true, number })
    idea.pr = number
    prs.unshift({
      number,
      title: idea.title,
      project: idea.project,
      stage: 'refinement',
      draft: true,
      mine: true,
      assignee: 'Luis85',
      branch: `idea/${idea.id}`,
      base: 'main',
      ago: 0,
      commits: 2,
      description: `${idea.outcome}\n\n${idea.decisions.map((d) => `- **${d.topic}:** ${d.answer}`).join('\n')}`,
      tickets: idea.tickets.map((name) => ({ name, state: 'Offen' })),
      checks: [],
      files: [],
      comments: []
    })
  }
  function handOver(number: number): void {
    const pr = prs.find((item) => item.number === number)
    if (!pr) return
    delete pr.failed
    if (failing) {
      failing = false
      pr.failed = 'handOver'
      return
    }
    note('remote.pr.autopilot', { pr: number, label: 'autopilot' })
    pr.autopilot = 'queued'
    pr.ago = 0
  }
  /** Solange kein Rechner angefangen hat, nimmt man die Übergabe zurück. */
  function handBack(number: number): void {
    const pr = prs.find((item) => item.number === number)
    if (pr?.autopilot !== 'queued') return
    note('remote.pr.autopilot', { pr: number, label: null })
    delete pr.autopilot
  }
  const prOf = (idea: Idea): RemotePr | undefined => prs.find((item) => item.number === idea.pr)
  /** Im Gespräch bleibt eine Idee, bis der Autopilot sie hat. */
  const talking = computed(() => list.filter((idea) => !prOf(idea)?.autopilot))
  function ideaStatus(idea: Idea): { status: SessionStatus; word: string } {
    if (idea.thinking) return { status: 'running', word: sessionStatusWord('running') }
    if (idea.open.length) return { status: 'needs-you', word: sessionStatusWord('needs-you') }
    const pr = prOf(idea)
    return { status: 'free', word: pr?.autopilot ? texte.autopilot[pr.autopilot] : texte.idea.ready }
  }
  return { ideas: list, talking, ideaStatus, findIdea: find, begin, answer, tell, stopThinking, publish, handOver, handBack }
}
