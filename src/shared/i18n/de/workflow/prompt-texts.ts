/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Reiter „Prompt-Texte“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/25). */
export const promptTexts = {
  filter: 'Prompttexte filtern',
  noMatch: 'Kein Treffer',
  /** Die Namen der Sprachen stehen in ihrer eigenen Sprache. */
  languages: { de: 'Deutsch', en: 'English' },
  language: 'Sprache des Texts',
  save: 'Speichern',
  discard: 'Verwerfen',
  reset: 'Zurücksetzen',
  locked: 'Gesperrt',
  missing: 'fehlt',
  unknown: 'unbekannt',
  showDefault: 'Vorgabe',
  showNewDefault: 'Neue Vorgabe',
  chars: 'Zeichen',
  states: {
    default: 'Vorgabe',
    overridden: 'geändert',
    'default-changed': 'Vorgabe geändert',
    fixed: 'gesperrt',
    draft: 'Entwurf'
  },
  /** Die Gründe von `prompts.override.set` und `prompts.override.reset` (`OVERRIDE_REASONS` und `unsaved`). */
  reasons: {
    empty: 'leer',
    'too-large': 'zu lang',
    'control-character': 'Steuerzeichen',
    'placeholder-missing': 'Platzhalter fehlt',
    'placeholder-unknown': 'Platzhalter unbekannt',
    'locked-part': 'gesperrter Teil geändert',
    unsaved: 'nicht gespeichert'
  },
  /** Die Gruppen der Liste (`PROMPT_GROUPS` in `renderer/src/workflow/prompt-texts.ts`). */
  groups: {
    block: 'Bausteine',
    turn: 'Agenten-Turn',
    inbox: 'Inbox',
    review: 'Unabhängige Prüfung',
    delivery: 'Umsetzung',
    studio: 'Studio',
    main: 'Chat vom Handy',
    branch: 'Zweig eines Chats',
    idea: 'Idee vom Handy',
    assistant: 'Workflow-Assistent',
    commit: 'Commit-Vorschlag',
    'document-review': 'Dokument-Prüfung',
    workflow: 'Workflow-Auftrag',
    autopilot: 'Autopiloten',
    handover: 'Übernahme aus einer Session',
    agent: 'Minimap-Agent',
    mail: 'Mail',
    ollama: 'Ollama',
    'ollama-result': 'Ollama: Werkzeugergebnisse',
    claude: 'Claude Code'
  }
}
