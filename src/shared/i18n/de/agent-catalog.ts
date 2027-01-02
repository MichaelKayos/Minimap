/**
 * Die Wörter der Textfassung von `catalog.list` und `catalog.describe` (agenten-zugriff/39). Die Stufen stehen in
 * `agentAccess.levels`, die Gründe in `agentReasons`; die Beschreibungen der Operationen sind englisch, für das Modell.
 */
export const agentCatalog = {
  kinds: { call: 'Aufruf', stream: 'Strom' },
  effects: { read: 'liest', navigate: 'zeigt', write: 'ändert' },
  traits: {
    humanOnly: 'nur der Mensch',
    mcpTool: 'MCP-Werkzeug',
    stable: 'stabil',
    destructive: 'löscht endgültig'
  },
  fields: { input: 'Eingabe', output: 'Ausgabe', snapshot: 'Stand', change: 'Änderung', reasons: 'Gründe' },
  /** Statt des Schemas der Antwort, das nur auf Verlangen kommt (agent-experience/03). */
  outputOnRequest: 'Das Schema der Antwort kommt mit "output": true, an der CLI mit --output.'
}
