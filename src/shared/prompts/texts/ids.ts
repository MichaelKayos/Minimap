/**
 * Kennungen des Katalogs der Prompttexte (cli-aufrufe/15, ADR 0046): je Text, was beim Überschreiben gesperrt ist.
 * Die Wortlaute stehen je Sprache in `de/` und `en/`; `../catalogue.ts` setzt beides zusammen.
 *
 * - `placeholders`: `{{name}}`, die Minimap beim Zusammensetzen füllt; Pflicht im überschriebenen Text und in beiden
 *   Sprachen gleich.
 * - `templateVariables`: Variablen einer Sitzungsvorlage, die der Text nur weiterträgt (gefüllt erst mit der Vorlage);
 *   erlaubt, aber keine Pflicht. Naht zu cli-aufrufe/34: Das Verzeichnis der Variablen ersetzt später diese Liste.
 * - `locked`: Teile, die Minimap parst oder die das Modell als Schema braucht; wörtlich in jeder Sprache gleich.
 * - `fixed`: der ganze Text ist gesperrt (der Schutzblock, Q14).
 * - `limit`: Grenze in Zeichen (UTF-16), sonst `PROMPT_TEXT_LIMIT`.
 */
interface LockedPart {
  kind: 'schema' | 'marker' | 'block'
  text: string
}

export interface PromptTextSpec {
  placeholders: readonly string[]
  templateVariables?: readonly string[]
  locked?: readonly LockedPart[]
  fixed?: boolean
  limit?: number
}

export const PROMPT_TEXT_LIMIT = 20_000

const schema = (text: string): LockedPart => ({ kind: 'schema', text })
const marker = (text: string): LockedPart => ({ kind: 'marker', text })

export const PROMPT_TEXT_SPECS = {
  /** Schutz vor eingebetteten Anweisungen, als Baustein `{{block.untrusted}}` (Q14: gesperrt). */
  'block.untrusted': { placeholders: [], fixed: true },
  /**
   * Die Grenzen eines unbeaufsichtigten Auftrags an einem Pull Request (workflows/77), als Baustein: fremder Text
   * erweitert ihn nicht, und kein Merge. Gesperrt, damit eine Abweichung sie nicht verliert.
   */
  'block.pull-request': { placeholders: [], fixed: true },
  /** Entscheidung des Agenten-Turns (`composeTurnPrompt`); das Schema geht als `--json-schema` mit (cli-aufrufe/17). */
  'turn.decision': {
    placeholders: [],
    locked: ['reply', 'no_reply', 'delegate', 'request_human'].map(schema)
  },
  /** Codex wollte `apply_patch` nehmen; schreiben kann der Turn nur mit Minimaps Werkzeugen (agent-inbox/17). */
  'turn.write-tools': { placeholders: ['server'], locked: ['apply_patch', 'edit_file', 'write_file'].map(schema) },
  // Inbox (cli-aufrufe/18, `shared/prompts/inbox.ts`): Rahmen und Abschnittsnamen; Rolle, Vorlage, Auftrag und Verlauf
  // sind Inhalte des Nutzers, die der Code dahinter setzt.
  /** Werkzeugsatz des verwalteten Turns; die Namen der Werkzeuge braucht das Modell wörtlich. */
  'inbox.frame': { placeholders: [], locked: [schema('read_thread'), schema('send_message')] },
  /** Satz zur parallelen Delegation (`continuation`); die Felder liest das Schema der Entscheidung. */
  'inbox.delegation': { placeholders: [], locked: [schema('delegate'), schema('targets')] },
  'inbox.section.role': { placeholders: [] },
  'inbox.section.recipients': { placeholders: [] },
  'inbox.section.assignment': { placeholders: ['from'] },
  'inbox.section.references': { placeholders: [] },
  'inbox.section.history': { placeholders: [] },
  'inbox.section.thread': { placeholders: ['thread', 'message', 'actor'] },
  'inbox.section.requirements': { placeholders: [] },
  'inbox.section.parent': { placeholders: ['id'] },
  'inbox.section.recent-history': { placeholders: [] },
  /** Der Gedanke des mitgelieferten Agenten (agents-actors-and-personas/71); Ansicht, Verlauf und Nachricht setzt der Code dahinter. */
  'agent.frame': { placeholders: [], locked: [schema('view_show')] },
  'agent.section.view': { placeholders: [] },
  'agent.section.history': { placeholders: [] },
  'agent.section.message': { placeholders: [] },
  /** Die Aufträge der Prüfung eines Pull Requests (PrReview): Prüfen, Befunde bearbeiten, Beschreibung entwerfen. */
  'review.pull-request': { placeholders: [] },
  'review.pull-request-fix': { placeholders: [] },
  'review.pull-request-describe': { placeholders: [] },
  /** Auftrag der unabhängigen Prüfung; die Urteilswörter liest `latestReviewVerdict`. */
  'review.independent': {
    placeholders: ['block.untrusted'],
    // Das Material bekommt den Rest von `MAX_PROMPT` (`independentMaterialBudget`).
    limit: 4000,
    locked: [
      ...['revision', 'observations', 'unchecked', 'recommendation'].map(schema),
      marker('Review: abnehmen — …'),
      marker('Review: zurückgeben — …')
    ]
  },
  /** Satz der Umsetzungsvorlagen; `Zusatzänderung` und `Vorschlag` liest `shared/workflow/extra-changes.ts`. */
  'delivery.explain-changes': {
    placeholders: [],
    locked: [marker('`- Zusatzänderung: '), marker('`- Vorschlag: ')]
  },
  /** Vorlage der Nacharbeit; `Korrektur` liest `shared/workflow/recheck.ts`. */
  'delivery.rework': {
    placeholders: ['column'],
    templateVariables: ['datei', 'file'],
    locked: [marker('- Korrektur: <ID>@<')]
  },
  /** Bitte um die Ausgaben eines Workflow-Auftrags; den Block liest `shared/workflows/proposal.ts` (workflows/63). */
  'workflow.outputs': { placeholders: ['fields'], locked: [marker('```minimap-values')] },
  /** Weckt eine angehaltene Session eines Laufs (workflows/84): erst der Stand des Worktrees, dann weiter. */
  'workflow.resume': { placeholders: [] },
  // Mitgelieferte Autopiloten an Pull Requests (workflows/77, `shared/plugins/pull-requests/autopilots.ts`). `start.*`
  // sind Eingaben des Laufs und füllen sich erst beim Start. Gesperrt ist, was Minimap danach selbst prüft.
  'autopilot.implement': { placeholders: ['start.pr', 'start.branch', 'block.pull-request'] },
  'autopilot.review': { placeholders: ['start.pr', 'start.branch', 'block.pull-request'], locked: [marker('done')] },
  'autopilot.retro': {
    placeholders: ['start.pr', 'start.base', 'block.pull-request'],
    locked: [marker('retro/pr-{{start.pr}}')]
  },
  // Aus einer fremden Session in einen neuen Chat (remote-control/07, `shared/prompts/handover.ts`): Rahmen und Namen
  // der Teile; die Teile selbst folgen als Zitat mit `> ` je Zeile.
  'handover.frame': { placeholders: ['block.untrusted'], limit: 2000 },
  'handover.ask': { placeholders: [], limit: 200 },
  'handover.latest': { placeholders: [], limit: 200 },
  'handover.files': { placeholders: [], limit: 200 },
  // Ein Zweig aus einem oder mehreren Chats (remote-control/67, 68): Rahmen und wer spricht; das Gespräch folgt als Zitat.
  'branch.frame': { placeholders: [], limit: 2000 },
  'branch.user': { placeholders: [], limit: 100 },
  'branch.agent': { placeholders: [], limit: 100 },
  /** Hinter der ersten Nachricht eines Chats im Gesprächsbaum (remote-control/29, 67): wer der Agent ist und was hier entsteht. */
  'main.frame': { placeholders: [], limit: 2000 },
  // Eine Idee vom Handy (remote-control/20, `shared/prompts/idea.ts`): der Ablauf hinter den Worten des Nutzers. Den
  // Entwurf liest `shared/remote/draft.ts` aus den genannten Dateien.
  'idea.frame': { placeholders: ['area'], limit: 6000 },
  /** Hinter der Antwort auf eine Frage des Autopiloten am Pull Request (remote-control/25). */
  'idea.answer': { placeholders: ['number', 'branch'], limit: 2000 },
  /** Zusammenfassung der Antworten eines Rats (Mail). */
  'mail.summary': { placeholders: [] },
  // Studio (cli-aufrufe/22): Zeilen der Prompts für Clickdummy, Recherche und Interview; Kopfzeile und Daten setzt der Code.
  /** Rahmen von Clickdummy und Recherche. */
  'studio.frame': { placeholders: ['block.untrusted'] },
  /** Clickdummy; die Prüfung der Antwort (`documentSchema`) liest Anfang und Ende des Dokuments. */
  'studio.clickdummy': {
    placeholders: [],
    locked: [schema('<!doctype html><html>'), schema('</body></html>')]
  },
  'studio.clickdummy.first': { placeholders: [] },
  'studio.clickdummy.revise': { placeholders: [] },
  /** Mit Designsystem; Minimap ersetzt den Block mit `data-design-system` und rechnet ihn aus der Grenze heraus. */
  'studio.design-system': { placeholders: [], locked: [schema('tokenBlock'), schema('data-design-system')] },
  'studio.no-design-system': { placeholders: [], locked: [schema('data-design-system')] },
  /** Recherche; die Antwort liest `insights`. */
  'studio.research': { placeholders: [], locked: [schema('{"insights":["...","...","..."]}')] },
  /** Interview mit einer Persona (`{{persona}}`). */
  'studio.interview': { placeholders: ['block.untrusted', 'persona'] },
  'studio.interview.ask': { placeholders: [] },
  'studio.interview.note': { placeholders: [] },
  'studio.interview.active': { placeholders: [] },
  'studio.interview.critique': { placeholders: [] },
  /** Form der Antwort des Interviews (`interviewReply`). */
  'studio.interview.shape': {
    placeholders: [],
    locked: [
      schema(
        '{"text":"short reflection","question":"next question","key":"direction","choices":["short option"],"notes":[]}'
      ),
      schema('problem, audience, outcome, today, assumptions, questions, flow, extra'),
      schema('{"key":"idea","kind":"conflict","text":"reason","question":"possible follow-up","hidden":false}'),
      ...['conflict', 'blind', 'alternative'].map(schema)
    ]
  },
  'studio.persona.alex': { placeholders: [] },
  'studio.persona.robin': { placeholders: [] },
  'studio.persona.sam': { placeholders: [] },
  // Workflow-Assistent (cli-aufrufe/22); `{{task}}` ist die Form einer Aufgabe aus dem Code.
  'assistant.frame': { placeholders: ['block.untrusted'] },
  'assistant.analysis': { placeholders: [], locked: [schema('{"notes":[string]}')] },
  'assistant.draft': { placeholders: ['task'], locked: [schema('{"changes":[...]}')] },
  'assistant.edit': {
    placeholders: ['task'],
    locked: [
      schema('{"changes":[...]}'),
      schema('"after":node'),
      schema('{"kind":"rename","id":id,"name":string}'),
      schema('{"kind":"instruction","id":id,"prompt":string}'),
      schema('{"kind":"condition","id":flowId,"condition":string}')
    ]
  },
  /** Anweisung des Commit-Vorschlags; der gekürzte Diff folgt im Code. */
  'commit.suggest': { placeholders: [] },
  // Dokument-Prüfprompt (cli-aufrufe/22), Teile in `renderer/src/preview/review-prompt.ts`.
  'document-review.intro': { placeholders: [] },
  'document-review.kind.question': { placeholders: [] },
  'document-review.kind.change': { placeholders: [] },
  'document-review.kind.problem': { placeholders: [] },
  'document-review.kind.suggestion': { placeholders: [] },
  'document-review.kind.comment': { placeholders: [] },
  'document-review.extra': { placeholders: [] },
  'document-review.context': { placeholders: [] },
  'document-review.file': { placeholders: [] },
  'document-review.lines': { placeholders: [] },
  'document-review.missing': { placeholders: [] },
  'document-review.uncertain': { placeholders: [] },
  // Bausteine der Sitzungs- und Setup-Vorlagen (cli-aufrufe/23), dort `{{baustein:<name>}}` (`template-variables/bausteine.ts`).
  // Satzteile ohne Schlusszeichen, ohne Platzhalter: Eine Vorlage setzt Punkt oder Fortsetzung selbst dahinter.
  /** „Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md“. */
  'block.claude-md-zuerst': { placeholders: [] },
  /** „Lies zuerst CLAUDE.md und, falls es sie gibt, docs/agents/“. */
  'block.claude-md-und-agents': { placeholders: [] },
  /** „immer nur eine Frage auf einmal“. */
  'block.eine-frage': { placeholders: [] },
  /** „Warte auf meine nächste Nachricht“. */
  'block.warten': { placeholders: [] },
  /** „Berichte über Ergebnis, Prüfungen und offene Entscheidungen“. */
  'block.bericht': { placeholders: [] },
  /** Der Absatz der Autopilot-Vorlagen zum eigenen Worktree, mit Punkt: ein ganzer Absatz. */
  'block.autopilot-worktree': { placeholders: [] },
  // Systemprompt der eigenen Schleife von Ollama (cli-aufrufe/21, `shared/prompts/encode/ollama.ts`): `{{tools}}` sind
  // die Zeilen `ollama.tools.*` der Session; `{{agents}}` ist `AGENTS.md` des Arbeitsordners, gekürzt, nie nach
  // Platzhaltern gelesen.
  'ollama.system': { placeholders: ['cwd', 'tools'] },
  'ollama.tools.none': { placeholders: [] },
  /** `{{names}}`: die angebotenen Werkzeuge, mit Komma getrennt. */
  'ollama.tools.offered': { placeholders: ['names'] },
  'ollama.tools.approval': { placeholders: [] },
  /** Nur im Agenten-Turn der Inbox (agent-inbox/61). */
  'ollama.tools.workspace': { placeholders: [] },
  'ollama.tools.read-only': { placeholders: [] },
  'ollama.tools.excerpts': { placeholders: [] },
  'ollama.agents': { placeholders: ['agents'] },
  // Werkzeugergebnisse (cli-aufrufe/42): was Minimap einem Modell als Ergebnis eines Werkzeugaufrufs schreibt. Werte
  // (Pfad, Zahlen, Satz eines Grunds) kommen über Platzhalter; Namen von Parametern, die das Modell wörtlich braucht,
  // sind gesperrt. Ollama: die eigene Schleife (`adapters/ollama/run.ts`) und ihre Werkzeuge (`main/local-agent/`).
  'ollama.result.declined': { placeholders: [] },
  'ollama.result.step-limit': { placeholders: [] },
  'ollama.result.interrupted': { placeholders: [] },
  'ollama.result.broken-off': { placeholders: [] },
  'ollama.result.context-full': { placeholders: [] },
  'ollama.result.approval-interrupted': { placeholders: [] },
  'ollama.result.not-approvable': { placeholders: [] },
  /** Rahmen jedes Grunds; `{{message}}` ist der Satz `ollama.result.reason.<grund>` (`toolReasonMessage`). */
  'ollama.result.error': { placeholders: ['message'] },
  'ollama.result.reason.missing': { placeholders: [] },
  'ollama.result.reason.not-a-file': { placeholders: [] },
  'ollama.result.reason.outside': { placeholders: [] },
  'ollama.result.reason.too-large': { placeholders: [] },
  'ollama.result.reason.not-text': { placeholders: [] },
  'ollama.result.reason.locked': { placeholders: [] },
  'ollama.result.reason.changed': { placeholders: [] },
  'ollama.result.reason.exists': { placeholders: [], locked: [schema('edit_file')] },
  'ollama.result.reason.denied': { placeholders: [] },
  'ollama.result.reason.no-space': { placeholders: [] },
  'ollama.result.reason.read-only': { placeholders: [] },
  'ollama.result.reason.failed': { placeholders: [] },
  'ollama.result.reason.unknown-tool': { placeholders: [] },
  'ollama.result.reason.invalid-input': { placeholders: [] },
  'ollama.result.reason.not-a-folder': { placeholders: [] },
  'ollama.result.reason.offset-out-of-range': { placeholders: [], locked: [schema('offset')] },
  'ollama.result.reason.old-not-found': { placeholders: [], locked: [schema('old')] },
  'ollama.result.reason.old-ambiguous': { placeholders: [], locked: [schema('old')] },
  'ollama.result.reason.no-change': { placeholders: [], locked: [schema('old'), schema('new')] },
  'ollama.result.reason.search-unavailable': { placeholders: [] },
  'ollama.result.reason.not-granted': { placeholders: [] },
  'ollama.result.reason.protected': { placeholders: [] },
  'ollama.result.reason.not-an-image': { placeholders: [] },
  'ollama.result.reason.server-unavailable': { placeholders: [] },
  'ollama.result.reason.server-exited': { placeholders: [] },
  'ollama.result.reason.aborted': { placeholders: [] },
  'ollama.result.reason.timeout': { placeholders: [] },
  'ollama.result.reason.invalid-reply': { placeholders: [] },
  'ollama.result.empty-file': { placeholders: [] },
  /** Ausschnitt von `read_file` mit Zahl aller Zeilen; `offset=` nennt den Parameter für das Weiterlesen. */
  'ollama.result.lines-of': { placeholders: ['from', 'to', 'total', 'next'], locked: [schema('offset=')] },
  /** Ausschnitt ohne bekannte Zahl der Zeilen. */
  'ollama.result.lines-more': { placeholders: ['from', 'to', 'next'], locked: [schema('offset=')] },
  'ollama.result.more-entries': { placeholders: ['count'] },
  'ollama.result.empty-folder': { placeholders: [] },
  'ollama.result.no-matches': { placeholders: [] },
  /** Die Antwort eines Werkzeugs der Inbox war länger, als ins Fenster des Modells passt (agent-inbox/61). */
  'ollama.result.cut': { placeholders: ['count'] },
  'ollama.result.stopped': { placeholders: ['count'] },
  'ollama.result.edited': { placeholders: ['path'] },
  'ollama.result.created': { placeholders: ['path'] },
  /** Claude Code: `message` einer abgelehnten Anfrage im `control_response` (`claude-native/decisions.ts`). */
  'claude.result.denied': { placeholders: [] }
} as const satisfies Record<string, PromptTextSpec>

export type PromptTextId = keyof typeof PROMPT_TEXT_SPECS

export const PROMPT_TEXT_IDS = Object.keys(PROMPT_TEXT_SPECS) as PromptTextId[]
