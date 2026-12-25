# Agenten nach außen

Die Agenten von Minimap sollen auch in Agenten-Werkzeugen außerhalb der App zur Verfügung stehen, so wie Claude Code `.claude/agents/` liest. Gegenstück zu den Workflows als Skills (ADR 0035, Zweig `claude/workflows-als-skills-6e7bc2`). Gegrillt am 20. Dezember 2026 (G1 bis G15); festgehalten in [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md).

Grundlage: [Recherche der Agenten-Dateien](../research/agenten-nach-aussen/agenten-dateien.md).

## Ziel

Wer das Repository klont, findet die Agenten des Projekts in seinem Werkzeug (Claude Code, Codex, Gemini CLI, VS Code/Copilot, Cursor), ohne Minimap. In Minimap bleibt das Profil die eine Quelle; was nach außen geht, ist eine erzeugte Kopie mit Zustand als Wort.

## Entscheidungen

- **G1 Eine Quelle, eine Richtung:** `.minimap/agents/<id>.md` ist die einzige Quelle. Die Kopien entstehen daraus und werden nie zurückgelesen; eine Änderung von Hand zeigt *abweichend* mit Diff.
- **G2 Schreiben nur auf Klick:** „Für Agenten-Werkzeuge speichern …“ zeigt den Diff, geschrieben wird nach Bestätigung. Speichern eines Profils macht seine Kopien nur *veraltet*.
- **G3 Ziele:** zuerst `.claude/agents/` (Claude Code, VS Code/Copilot, Cursor), im selben Feature danach `.codex/agents/` (TOML) und `.gemini/agents/`. Keine Ordner für Copilot oder Cursor.
- **G4 Name:** `minimap-<id>` (Aufruf `@minimap-chief-of-staff`). Liegt dort eine Datei ohne Marker, ist sie *fremd*: Minimap schreibt nicht.
- **G5 Rechte:** nie `permissionMode`, `hooks`, `mcpServers`, `skills` oder Befehle. `read-only` schränkt die Werkzeuge ein, wo das Format es kann; `edit` und `full` lassen das Feld weg.
- **G6 Was nach außen geht:** nur Agentenprofile mit `activation` nicht `disabled` und `provider` nicht `mailbox`, je Profil auf Klick; „Alle speichern …“ mit einem gemeinsamen Diff ist erlaubt. Keine Personas, keine Akteure.
- **G7 Marker:** ein Kommentar am Anfang des Texts, `<!-- minimap-agent: <id> · v1 · <prüfsumme> -->`, in TOML `# minimap-agent: …`. Die Prüfsumme steht für die Profilrevision.
- **G8 Im Repository:** Die Kopien sind gewöhnliche Projektdateien und gehören ins Repository; Minimap ändert keine `.gitignore`.
- **G9 Verwaist:** Ist das Profil gelöscht oder umbenannt, bleibt die Kopie mit dem Zustand *verwaist* und bietet „Entfernen …“ mit Diff. Nie Löschen mit dem Profil ohne Frage.
- **G10 Text der Kopie:** die Anweisungen des Profils und ein fester Absatz aus dem Katalog mit der Herkunft („Agent aus Minimap, Profil `.minimap/agents/<id>.md`; Änderungen dort“). Keine Werkzeuge von Minimap; der Verweis auf die Agenten-API folgt in [73](../issues/73-agenten-kopie-verweist-auf-die-agenten-api.md).
- **G11 Oberfläche:** im Profil der Abschnitt „Für Agenten-Werkzeuge“ mit je Ziel Datei, Zustand als Wort und Knopf; in Einstellungen › Ordner die Zeile „Agenten für Werkzeuge“ mit der Zahl je Zustand und „Alle speichern …“.
- **G12 `ENVIRONMENT.md`:** nennt die Agenten nicht; `.minimap/agents/` ist die Liste.
- **G13 Nur im Projekt:** nie in `~/.claude/agents/`, `~/.codex/agents/` oder `~/.gemini/agents/`.
- **G14 Modell und Aufwand:** `model: default` schreibt kein Modell. Ein bestimmtes Modell und `effort` stehen nur in der Kopie für den Anbieter des Profils (Claude Code `model`, `effort`; Codex `model`, `model_reasoning_effort`; Gemini `model`).
- **G15 Lesewerkzeuge bei `read-only`:** Claude Code `tools: Read, Grep, Glob, WebFetch, WebSearch`; Gemini CLI die Lese- und Webwerkzeuge (Namen in 69 gegen die Dokumentation geprüft). Wo das Format nichts einschränkt (Codex), steht im Text „Nur lesen, nichts ändern.“, und Minimap zeigt „Rechte nicht übertragbar“.

Zustände je Ziel: *nicht eingerichtet*, *aktuell*, *veraltet*, *abweichend*, *verwaist*, *fremd*.

### Abbildung

| Profil | Claude Code | Codex | Gemini CLI |
|---|---|---|---|
| `id` | `name: minimap-<id>` | `name` | `name` |
| `description` | `description` | `description` | `description` |
| Text | Text | `developer_instructions` | Text |
| `model`, `effort` | nach G14 | nach G14 | nach G14 |
| `capability_profile` | nach G15 | Textzeile | nach G15 |
| `name` (Anzeigename) | im Absatz der Herkunft | Kommentar | im Absatz der Herkunft |
| `activation`, `allowed_targets`, `max_concurrent_runs` | nicht übertragen | | |

## Was schon da ist

- **Bestand der Anbieter** (`src/main/adapters/node-files/native-inventory.ts`): liest für Claude Code `.claude/rules` und `.claude/skills`, für Codex `.agents/skills`, aber keine Agenten-Ordner. Kommt `.claude/agents` hinzu, erscheinen die Kopien von Minimap dort mit ihrem Marker als eigene, nicht als fremde Agenten.
- **Gemeinsame Identität** ([Ticket 68](../issues/68-gemeinsames-schema-fuer-identitaet.md) auf dem Zweig `claude/agent-harness-freehand-b64312`, zurückgestellt): trennt Agent-ID, Rolle, Anbieterinstanz, Session und Konto. Die Kopie trägt nur die Agent-ID aus dem Profil, nie Session oder Konto; die Abbildung hängt nicht davon ab.
- **Laufzeit** ([agent-runtime.md](agent-runtime.md)): `agentId + profileRevision` beschreibt das Profil; die Prüfsumme im Marker steht für diese Revision.

## Erster Schnitt

Tickets 69 bis 73 unter `issues/`: Abbildung als reine Funktion (69), Schreiben mit Diff und Zuständen (70), Oberfläche nach Clickdummy (71), Doku und E2E (72), Verweis auf die Agenten-API (73, nach agent-control).
