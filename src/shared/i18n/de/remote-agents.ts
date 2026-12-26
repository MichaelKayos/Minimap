/** Die Agenten eines Projekts auf der Handyseite (Teil von `remote.ts`). */
export const remoteAgents = {
  title: 'Agenten',
  create: 'Agent anlegen',
  empty: 'Noch keine Agenten',
  unread: 'Agenten nicht lesbar',
  gone: 'Dieser Agent ist nicht mehr verfügbar.',
  broken: 'Profil ungültig',
  template: 'Vorlage',
  noTemplate: 'Keine Vorlage',
  name: 'Name',
  description: 'Beschreibung',
  prompt: 'Rollenprompt',
  run: 'Ausführung',
  provider: 'Anbieter',
  providers: {
    'claude-code': 'Claude Code',
    codex: 'Codex',
    gemini: 'Gemini',
    ollama: 'Ollama',
    mailbox: 'Nur Postfach'
  },
  model: 'Modell',
  standard: 'Standard',
  effort: 'Aufwand',
  efforts: { default: 'Standard', low: 'Niedrig', medium: 'Mittel', high: 'Hoch', xhigh: 'Sehr hoch', max: 'Maximal' },
  rights: 'Rechte',
  right: { 'read-only': 'Nur lesen', workspace: 'Bearbeiten', full: 'Eigene Einstellungen' },
  activation: 'Aktivierung',
  activations: { addressed: 'Bei Adressierung', manual: 'Manuell', disabled: 'Deaktiviert' },
  targets: 'Darf schreiben an',
  /** Der Nutzer als Ziel. */
  you: 'Dich',
  abilities: 'Fähigkeiten',
  save: 'Speichern',
  saved: 'Gespeichert',
  /** Vor dem Speichern, wenn die Rechte weiter werden. */
  widens: (right: string): string => `Rechte „${right}“ freigeben?`,
  widen: 'Freigeben und speichern',
  /** Diese Fassung hat noch niemand freigegeben (`AgentReview`). */
  unapproved: 'Nicht freigegeben',
  approve: 'Freigeben',
  confirmApprove: 'Diese Rolle freigeben, auch für offene Aufträge?',
  changed: 'Geändert',
  part: {
    name: 'Name',
    description: 'Beschreibung',
    prompt: 'Rollenprompt',
    provider: 'Anbieter',
    model: 'Modell',
    effort: 'Aufwand',
    activation: 'Aktivierung',
    rights: 'Rechte',
    targets: 'Ziele',
    abilities: 'Fähigkeiten',
    template: 'Vorlage'
  },
  reload: 'Neu laden',
  /** Ändern braucht beide Rechte des Geräts. */
  problem: {
    missing: 'Agent nicht mehr verfügbar.',
    changed: 'Inzwischen geändert.',
    exists: 'Diesen Namen gibt es schon.',
    invalid: 'Angaben ungültig.',
    'too-large': 'Rollenprompt zu lang.',
    uncertain: 'Unbestätigt.',
    unavailable: 'Agenten gerade nicht erreichbar.',
    right: 'Gerät nicht freigeschaltet.'
  }
}
