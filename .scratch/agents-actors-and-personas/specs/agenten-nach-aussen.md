# Agenten nach außen

Die Agenten von Minimap sollen auch in Agenten-Werkzeugen außerhalb der App zur Verfügung stehen, so wie Claude Code `.claude/agents/` liest. Gegenstück zu den Workflows als Skills (ADR 0035, Zweig `claude/workflows-als-skills-6e7bc2`). Entschieden ist der Vorschlag in [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md); dieses Papier ist ohne Grilling entstanden, die Fragen unten sind offen.

Grundlage: [Recherche der Agenten-Dateien](../research/agenten-nach-aussen/agenten-dateien.md).

## Ziel

Wer das Repository klont, findet die Agenten des Projekts in seinem Werkzeug (Claude Code, Codex, Gemini CLI, VS Code/Copilot, Cursor), ohne Minimap. In Minimap bleibt das Profil die eine Quelle; was nach außen geht, ist eine erzeugte Kopie mit Zustand als Wort.

## Entscheidungen (Vorschlag)

- **A1 Quelle:** `.minimap/agents/<id>.md` bleibt die einzige Quelle; die Kopien entstehen daraus und werden nie zurückgelesen.
- **A2 Ziele:** `.claude/agents/minimap-<id>.md` (Claude Code, VS Code/Copilot, Cursor), `.codex/agents/minimap-<id>.toml`, `.gemini/agents/minimap-<id>.md`. Der Präfix `minimap-` vermeidet Namensgleichheit mit eigenen Agenten des Nutzers und mit den eingebauten von Codex (`default`, `worker`, `explorer`).
- **A3 Abbildung:**

  | Profil | Claude Code | Codex | Gemini CLI |
  |---|---|---|---|
  | `id` | `name: minimap-<id>` | `name` | `name` |
  | `description` | `description` | `description` | `description` |
  | Text | Text | `developer_instructions` | Text |
  | `model` (nicht `default`, nur beim eigenen Anbieter) | `model` | `model` | `model` |
  | `effort` | `effort` | `model_reasoning_effort` | – |
  | `capability_profile: read-only` | `tools: Read, Grep, Glob` | – (kein Feld, das einschränkt) | `tools` mit Lesewerkzeugen |
  | `edit`, `full` | Feld fehlt | – | Feld fehlt |
  | `name` (Anzeigename) | erste Zeile im Text | Kommentar | erste Zeile im Text |
  | `activation`, `allowed_targets`, `max_concurrent_runs`, `provider: mailbox` | nicht übertragen | | |

  Ein Profil mit `activation: disabled` oder `provider: mailbox` geht nicht nach außen.
- **A4 Marker:** ein Kommentar am Anfang des Texts (`<!-- minimap-agent: <id> · v1 · <prüfsumme> -->`, in TOML `# minimap-agent: …`), nicht in der Frontmatter: Nicht jedes Werkzeug übergeht unbekannte Felder sicher (Gemini unbestätigt).
- **A5 Schreiben:** nur auf Klick mit Diff, gegen den gelesenen Stand; Zustände *nicht eingerichtet*, *aktuell*, *veraltet*, *abweichend*; Entfernen nur mit Marker (ADR 0028, 0035).
- **A6 Rechte:** nie weitere Rechte als im Werkzeug eingestellt (ADR 0041). Die Werkzeuge des MCP-Endpunkts von Minimap stehen nicht in der Kopie; dafür gibt es die Projekteinträge aus ADR 0028.
- **A7 Ort in der Oberfläche:** im Profil eines Agenten ein Abschnitt „Für Agenten-Werkzeuge“ mit je Ziel einer Zeile (Datei, Zustand als Wort, Knopf), und in Einstellungen › Ordner (`ENVIRONMENT.md`, ADR 0038) eine Zeile je Agent, damit alles, was das Projekt nach außen gibt, an einer Stelle steht.

## Was schon da ist

- **Bestand der Anbieter** (`src/main/adapters/node-files/native-inventory.ts`): liest für Claude Code `.claude/rules` und `.claude/skills`, für Codex `.agents/skills`, aber keine Agenten-Ordner. Kommt `.claude/agents` hinzu, erscheinen die Kopien von Minimap dort mit ihrem Marker als eigene, nicht als fremde Agenten.
- **Gemeinsame Identität** ([Ticket 68](../issues/68-gemeinsames-schema-fuer-identitaet.md) auf dem Zweig `claude/agent-harness-freehand-b64312`, zurückgestellt): trennt Agent-ID, Rolle, Anbieterinstanz, Session und Konto. Die Kopie trägt nur die Agent-ID aus dem Profil, nie Session oder Konto; A3 hängt nicht davon ab.
- **Laufzeit** ([agent-runtime.md](agent-runtime.md)): `agentId + profileRevision` beschreibt das Profil; die Prüfsumme im Marker steht für diese Revision.

## Offene Fragen

1. Welche Ziele zuerst? Vorschlag: `.claude/agents/` allein erreicht drei Werkzeuge; Codex und Gemini folgen im selben Ticket, weil das Format nah ist.
2. Präfix `minimap-` im Namen, oder der `id` allein (kürzer beim Aufruf, `@chief-of-staff`)?
3. Soll `read-only` in Codex über `features.*` (Shell aus) abgebildet werden? Die Seite nennt keinen sicheren Schalter für Schreiben.
4. Gehört eine Liste der Agenten in `ENVIRONMENT.md` (Feld `agents`), oder reicht der Ordner?
5. Auch nach `.github/agents/` und `.cursor/agents/` schreiben, oder genügt `.claude/agents/`, das beide lesen?
6. Persona und Akteur (Produktstudio): Gehen sie mit nach außen, oder nur Agenten mit Profil?

## Erster Schnitt

Tickets 69 bis 72 unter `issues/`: Abbildung als reine Funktion, Schreiben mit Diff und Zuständen, Oberfläche nach Clickdummy, Doku und E2E.
