# Workflows als Skills

Stand 20.12.2026 · Grilling abgeschlossen (S1–S20), nicht gebaut. Entscheidung, die schwer rückgängig zu machen ist: [ADR 0035](../../../docs/adr/0035-eigene-skill-ordner-fuer-workflows.md). Recherche mit Primärquellen: [agent-skills.md](../research/workflows-als-skills/agent-skills.md). Tickets: [29](../issues/29-skill-aus-veroeffentlichter-fassung.md) bis [36](../issues/36-evals-fuer-workflow-skills.md) und [setup-onboarding/07](../../setup-onboarding/issues/07-standard-skill-minimap-tickets.md).

## Worum es geht

Ein veröffentlichter Workflow lässt sich als **Workflow-Skill** speichern: eine Anleitung im offenen Format [Agent Skills](https://agentskills.io/specification), wie ein Agent den Ablauf ausführt. Der Skill liegt im Repository und wirkt auch ohne Minimap. Wer das Projekt nur klont und mit Claude Code, Codex, Gemini CLI oder einem anderen Agenten arbeitet, bekommt dieselben Schritte, Entscheidungen, Rückfragen und Abschlussprüfungen wie ein Lauf in Minimap. Der Referenzfall ist die Einrichtung eines frisch geklonten Projekts.

Minimap ist an keinen Anbieter gebunden (Stand `claude/produktwissen-anbieter`, `bbe0014e8`). Darum ist der Skill anbieterneutral geschrieben und landet in den Ordnern, die die Agenten lesen.

## Entscheidungen

### Gegenstand

- **S1 Ausnahme zu ADR 0028 (Q1, Q1′):** Minimap darf eigene Skill-Ordner in den Projektordnern der Agenten-Werkzeuge schreiben. Das gilt nach denselben Regeln wie für MCP-Einträge: nur auf Klick, mit Diff, die Zustände *nicht eingerichtet*, *eingerichtet* und *abweichend*, wieder entfernbar. Minimap fasst nur Ordner mit seinem Marker an, alles andere bleibt Byte für Byte. Beim Öffnen, beim Start und durch „Projekt einrichten …“ geschieht nichts ohne Klick. Festgehalten in ADR 0035.
- **S2 Ein Skill je Workflow (Q2):** Ein Skill entsteht nur für einen Workflow, den der Nutzer wählt. Eingebettete Teilprozesse stehen im Skill des Workflows. Ein aufgerufener Workflow (`call`) wird ein eigener Skill, den der aufrufende mit Name und Pfad nennt.
- **S3 Nur veröffentlichte Fassungen (Q3):** Ein Entwurf wird nie zum Skill (Q61–62 der Workflows).

### Gleichlauf

- **S4 Verbunden, nie still (Q4):** Der Skill trägt in `metadata` den Marker `minimap-workflow` (ID), `minimap-version` (veröffentlichte Fassung) und `minimap-fingerprint` (Prüfsumme des erzeugten Inhalts). Daraus ergeben sich die Zustände:
  - *aktuell*: Der Skill passt zur neuesten Fassung.
  - *veraltet*: Eine neuere Fassung ist veröffentlicht. „Aktualisieren …“ zeigt den Diff.
  - *abweichend*: Jemand hat den Skill von Hand geändert. Minimap zeigt den Diff, fragt und überschreibt nie.
  - *nicht eingerichtet*: Es gibt keinen Skill.

  Nichts aktualisiert sich von selbst. Hat sich die Datei seit dem gezeigten Diff geändert, schreibt Minimap nicht (`file-changed`, wie ADR 0028).
- **S5 Name bleibt an der ID (Q15):** Der Name wird einmal aus dem Workflow-Namen abgeleitet (`a-z0-9-`, höchstens 64 Zeichen, ohne `-` am Anfang, am Ende oder doppelt, gleich dem Ordnernamen) und bleibt dann für diese Workflow-ID fest. Nach einer Umbenennung ist der Skill *abweichend*, und Minimap bietet an, den Ordner umzubenennen. `skill:`-Verweise in Workflows dürfen weiter `_` und Großbuchstaben enthalten (`portable.ts`). Erzeugte Namen folgen dem Standard.

### Inhalt

- **S6 Eigenständig und anbieterneutral (Q5, Q5′):** Der Skill hängt nicht von der CLI oder dem MCP-Server von Minimap ab und nennt keine Werkzeugnamen nur eines Anbieters (`Task`, `AskUserQuestion`). Ein späteres Ticket ([33](../issues/33-mit-minimap-berichten.md)) ergänzt einen freiwilligen Abschnitt „Wenn Minimap läuft“.
- **S7 Keine Skripte (Q6):** Erzeugt werden nur `SKILL.md` und Markdown-Dateien unter `references/`. Es gibt kein `scripts/`. Befehle aus Dienstaufgaben stehen als Befehle im Text, die der Agent unter seinen eigenen Rechten ausführt. HTTP-Ziele und Geheimnisse nennt der Skill nur beim Namen, nie mit Wert (Q68).
- **S8 Standards werden verlinkt, nicht kopiert (Q7):** Der Skill verweist auf `AGENTS.md`, `GLOSSARY.md`, `docs/agents/*` und die Dateien, die der Workflow nennt („zuerst lesen“). Er kopiert ihren Inhalt nicht.
- **S9 Abbildung (Q9):** Grundlage ist die Projektion `portable()`, die auch Export und Dokumentation verwenden. Sie lässt Freigaben, Feldwerte, Sitzungen und Geheimnisse weg.

  | Element des Workflows | Im Skill |
  |---|---|
  | Name, Beschreibung | `name`, `description` (was er tut und „Use when …“) |
  | Auslöser, Startfelder | im `description` der Anlass; im Text die Eingaben, nach denen der Agent fragt |
  | Prompt- und Agentenaufgaben | nummerierte Schritte |
  | menschliche Aufgabe | „Halte an und frage den Nutzer“, mit den Entscheidungsoptionen |
  | exklusives Gateway | Entscheidungsschritt mit ausgeschriebenen Bedingungen |
  | paralleles Gateway | unabhängige Schritte („dürfen parallel laufen, mit Subagenten, wenn dein Agent welche hat“) |
  | Abschlussregel | Checkliste „Fertig, wenn“: Schritte des Hauptwegs Pflicht, Zweige „falls ausgeführt“, Schritte nur bei Fehler oder Abbruch fehlen |
  | Rechte, Budget, Isolation | genannte Grenzen („arbeite in einem Worktree“, „nur lesen“) |
  | Kompensation | „Wenn du abbrichst“ |
  | Fehler- und Zeitpfade | Abschnitt „Wenn es scheitert“ |
  | `skill:`-Verweise | „Nutze den Skill `x` (`.agents/skills/x/SKILL.md`)“ |
  | Warten (`wait`) | „Warte hier, bis X eintritt, dann weiter; kannst du nicht warten, frage den Nutzer“ |
  | `timeout`, `retries` | Zeile in „Wenn es scheitert“ („bis zu n Versuche, nach t aufgeben“) |
  | `taskList`, `dependsOn` | Schritte in Reihenfolge der Abhängigkeiten, markiert „nach Schritt k“ |
  | `maxParallel` | Hinweis bei den parallelen Schritten („höchstens n gleichzeitig“) |
  | `model`, `effort` | weggelassen, weil anbieterabhängig; ein Hinweis, kein Fehler |
  | Bahn mit `suggestedAgentId`, `agentId` einer Aufgabe | „Rolle: reviewer“ als Text, nie die Adresse `agent:x` |
  | Fluss zurück (Korrekturschleife) | „Geh zurück zu Schritt k“ mit der Bedingung zum Verlassen; ohne Grenze der Hinweis „Grenze setzen“ |

  Lange Prompts kommen nach `references/<aufgabe>.md` (eine Ebene tief), damit `SKILL.md` kurz bleibt. Das Wichtigste steht vorn, denn Claude Code behält nach einer Verdichtung nur die ersten 5.000 Tokens.
- **S10 Sprache (Q10):** Gerüsttexte wie Überschriften und „Halte an und frage“ kommen aus dem Katalog. Die Sprache wählt der Dialog, vorbelegt mit der Sprache der App, wie bei der Einrichtung (setup-onboarding/05). Prompts des Nutzers bleiben, wie sie geschrieben sind.
- **S11 Frontmatter nur portabel (Q13):** Die Frontmatter enthält nur `name`, `description` und `metadata`. Sie enthält nie `allowed-tools`, `hooks` oder `` !`cmd` ``, denn Claude Code wendet solche Felder auch in nicht vertrauten Ordnern an. Allein die Kopie unter `.claude/skills/` eines Workflows mit Wirkung (Git-, Dienst- oder externe Aufgaben) bekommt zusätzlich `disable-model-invocation: true`. So startet der Agent ihn nicht von selbst.

### Ablage

- **S12 Zwei echte Kopien, kein Symlink (Q12):** Kein Ordner erreicht alle Agenten. Claude Code liest nur `.claude/skills/`. Codex liest nur `.agents/skills/`. Gemini CLI, Copilot und Cursor lesen `.agents/skills/`, die beiden letzten auch `.claude/skills/`. Minimap schreibt denselben Skill darum nach `.claude/skills/<name>/` und `.agents/skills/<name>/`, und jede Kopie hat ihren eigenen Zustand. Symlinks scheiden aus, weil Git sie unter Windows ohne `core.symlinks` als Textdateien auscheckt. Der Dialog wählt die Ziele nach den verbundenen Anbietern vor, und jedes lässt sich abwählen. Copilot und Cursor sehen damit zweimal denselben Skill mit gleichem Namen und Inhalt; das nimmt der Nutzer hin (S20, Q21), ohne Hinweis im Dialog. Belegt sind Claude Code (nur `.claude/skills/`) und Gemini CLI (`.agents/skills/` vor `.gemini/skills/`) im Wortlaut; die Angaben zu Codex stammen aus einer Zusammenfassung der Seite und die zu Cursor von einer umgeleiteten Seite, siehe Recherche, „Offene oder unbestätigte Punkte“.
- **S13 Kein Eintrag in `AGENTS.md` (Q14):** Die Agenten finden Skills selbst. Eine Liste in `AGENTS.md` wäre noch eine Datei, die mitlaufen müsste.

### Einrichtung eines geklonten Projekts

- **S14 Vorlage und Standard-Skill (Q8):**
  - (a) Die Bibliothek bekommt die eingebaute Vorlage „Projekt aufsetzen“ (Abhängigkeiten installieren, Umgebung prüfen, erster Build und Test, Ticket-Konventionen lesen, offene Fragen an den Nutzer). Der Nutzer passt sie an, veröffentlicht sie und speichert sie wie jeden Workflow als Skill.
  - (b) „Projekt einrichten …“ bietet den Standard-Skill `minimap-tickets` an. Er erklärt, wie Tickets unter `.scratch/`, Status, Prüfspalte und Abnahme funktionieren, und entsteht aus dem Inhalt der Einrichtung (`src/shared/setup/content/`). Der Haken ist nicht vorbelegt, und geschrieben wird nach denselben Regeln wie in S1.

### Oberfläche

- **S15 Einstieg (Q16):** Das Menü einer Definition in der Bibliothek bekommt „Als Skill speichern …“, „Skill aktualisieren …“ und „Skill entfernen …“. Die Zeile zeigt den Zustand des Skills als Wort (*aktuell*, *veraltet*, *abweichend*), ohne erklärenden Satz.
- **S16 Entfernen (Q17):** „Skill entfernen …“ zeigt, was wegfällt, und löscht nur Ordner mit dem Marker von Minimap, in jedem Ziel.
- **S17 Prüfung vor dem Schreiben (Q18):** Formfehler sperren das Schreiben: Name, Länge des `description` (1–1024), Schlüssel der Frontmatter außerhalb der erlaubten Menge des Ziels (überall `name`, `description`, `metadata`; im Ziel `claude` zusätzlich `disable-model-invocation`), `SKILL.md` über 500 Zeilen. Fehlende verlinkte Dateien oder Skills sind Hinweise; trotz ihnen darf geschrieben werden.

- **S20 Doppelt bei Copilot und Cursor (Q21):** hingenommen, siehe S12.
- **Kein Clickdummy (Q22):** Der Dialog folgt dem Diff-Dialog aus ADR 0028 und der Exportvorschau.
- **Projekt-Skills als Beispieldaten (20.12.2026, Nutzerwunsch):** Der freigegebene [Workflow-Clickdummy](../prototype/workflows/README.md#projekt-skills-als-workflows) zeigt elf Skills aus `.claude/skills/` als Workflows (Abbildung umgekehrt zu S9). Nur Daten, keine neue Oberfläche; „Als Skill speichern“ bleibt ohne Clickdummy.
- **S21 Schleifen ohne Grenzfeld (20.12.2026, Nutzer):** Flüsse haben im Modell kein Grenzfeld. Jeder Fluss zurück wird „Geh zurück zu Schritt k“ mit der Bedingung des Gateways als Ausstieg und bekommt immer den Hinweis „Grenze setzen“. Der Fall „mit Grenze“ entfällt.
- **S22 Optionen einer menschlichen Aufgabe (20.12.2026, Nutzer):** „Halte an und frage“ nennt genau die Antworten des Modells: annehmen, ablehnen, überarbeiten (mit dem Schritt, zu dem es zurückgeht) und die abgefragten Felder. Die Ausgänge eines folgenden exklusiven Gateways stehen als Entscheidung dabei. Kein neues Optionsfeld.
- **S23 Platzhalter in „Projekt aufsetzen“ (20.12.2026, Nutzer):** Die Vorlage nutzt Dienstaufgaben mit Befehl in spitzen Klammern (`<Installationsbefehl>`, `<Build-Befehl>`, `<Testbefehl>`) und Abschluss „Befehlsresultat“. Der Nutzer ersetzt sie vor dem Veröffentlichen. Konventionen lesen ist eine Prompt-Aufgabe, offene Fragen sind eine menschliche Aufgabe. Im Skill stehen die Befehle als Befehle.
- **Prüftiefen:** Die Zeilen `Prüfung:` in den Tickets sind Vorschläge; der Nutzer kann die Tiefe je Kriterium ändern.

### Später

- **S18 Mit Minimap berichten (Q5):** ein freiwilliger Abschnitt, der Fortschritt und Rückfragen über die Agenten-API meldet (ADR 0034), wenn Minimap läuft. Ticket 33, zurückgestellt, bis die Vorlage „Fortschritt eines Laufs“ besteht (agent-driven-interactions/82); Fortschritt und Rückfragen sind seit agenten-zugriff/24 und agenten-zugriff/26 Operationen des Katalogs (ADR 0047). Im Grilling vom 23.12.2026 ausgestaltet in S24 bis S33 (Nutzer).
- **S24 Wann der Abschnitt gilt (23.12.2026, Nutzer):** Minimap läuft, wenn der Agent die Werkzeuge des Servers `minimap` hat. Ohne sie (fremder Client, App zu, Erweiterung aus) überspringt er den Abschnitt; kein Prüfen von Port, CLI oder Prozess. Das folgt ADR 0047, Frage 3: Interaktionen nur für eigene Sessions.
- **S25 Rückfragen als eigene Seite (23.12.2026, Nutzer):** Jede menschliche Aufgabe („Rückfrage“) wird eine eigene Interaktionsseite aus der Vorlage `decision` oder `grilling`, je nach Art der Frage, getrennt von der Fortschrittsseite. Der Agent ruft die wartende Operation (heute `wait_for_response`, je Aufruf höchstens 30 s) wiederholt, bis eine Antwort kommt, ohne Zeitgrenze. Wird die Seite ohne Antwort geschlossen, fragt er im Chat wie ohne Minimap.
- **S26 Eine Fortschrittsseite je Lauf (23.12.2026, Nutzer):** Der Lauf legt eine Seite aus der Vorlage „Fortschritt eines Laufs“ an, aktualisiert sie bei jedem Schritt und schließt sie am Ende mit dem Ergebnis. Ein Schritt mit offener Rückfrage steht dort als *wartet*. Die Zustandswörter sind *offen*, *läuft*, *wartet*, *fertig*, *fehlgeschlagen* und *übersprungen*, aus dem Katalog, auf Deutsch und Englisch, wie in der Laufansicht der Workflows.
- **S27 Ein Abschnitt am Ende (23.12.2026, Nutzer):** Der Skill bekommt einen abschließenden Abschnitt „Wenn Minimap läuft“; jeder Schritt verweist mit einer kurzen Wendung darauf. Ohne Minimap lesen sich die Schritte wie bisher (S6), und der Abschnitt lässt sich ohne Bruch weglassen. Beide Kopien (S12) bekommen denselben Abschnitt, ohne Wendung eines Anbieters.
- **S28 Haken im Dialog (23.12.2026, Nutzer):** Ein Haken „Mit Minimap berichten“, nicht vorbelegt, gemerkt je Workflow-ID wie der Name (S5); „Skill aktualisieren …“ behält ihn.
- **S29 Namen aus dem Katalog (23.12.2026, Nutzer):** Der Erzeuger nimmt Operations- und Werkzeugnamen aus dem Katalog (`AGENT_OPERATIONS`, Ableitung des MCP-Gesichts), nie aus dem Textkatalog. Ein Test scheitert, wenn der Abschnitt eine Operation nennt, die der Katalog nicht hat.
- **S30 Veraltet ohne eigenen Mechanismus (23.12.2026, Nutzer):** Ändert sich der Katalog (Umbenennung, neue `AGENT_API_VERSION`), weicht der erzeugte Skill vom geschriebenen ab, und der Vergleich aus 32 zeigt *veraltet*. Kein Fassungsfeld im Skill.
- **S31 Ausfall unterwegs (23.12.2026, Nutzer):** Scheitert ein Aufruf an Minimap (ein `reason`, etwa `extension-off`), lässt der Agent den Abschnitt für den Rest des Laufs weg und arbeitet weiter wie ohne Minimap; der Workflow hält deswegen nie an.
- **S32 Hinweis vor dem Schreiben (23.12.2026, Nutzer):** Ist der Haken gesetzt, die Erweiterung `interactions` für den Ordner aber aus, zeigt die Prüfung (30) einen Hinweis, keine Sperre; der Skill kann woanders laufen.
- **S33 Kein Clickdummy für S18 (23.12.2026, Nutzer):** Der Haken folgt dem Dialog aus Q22, die Vorlage „Fortschritt eines Laufs“ dem Aussehen der vorhandenen Vorlagen.
- **S19 Evals (Q19):** Testanfragen (`evals/`) für den Auslöser und für das Ergebnis erzeugen. Ticket 36, zurückgestellt.

## Berührungspunkte

- **ADR 0028:** ADR 0035 ergänzt sie um Skill-Ordner. Die Liste „Was unberührt bleibt“ (alles unter `.claude/`) gilt weiter, nur `.claude/skills/<eigener Name>/` mit Marker ist ausgenommen.
- **Minimap-Agenten** (`claude/dazzling-khorana-679877`, Z5, H3, M8): Agenten liegen in `.minimap/agents/`, Skills liegen in den Ordnern der Agenten-Werkzeuge. Beide erzeugen keinen ausführbaren Code aus Projektdateien, und beide schreiben nur als Vorschlag mit Diff. Ein Skill aktiviert keinen Agenten.
- **Export und Dokumentation** (workflows/15): Der Skill nutzt dieselbe Projektion `portable()` und dieselben `requirements()`. Er ist ein dritter Ausgabeweg neben BPMN und Paket.
- **Einrichtung** (setup-onboarding): Nur der Haken für `minimap-tickets` ist neu (setup-onboarding/07).

## Tickets

| Ticket | Inhalt | Abhängig von |
|---|---|---|
| [29](../issues/29-skill-aus-veroeffentlichter-fassung.md) | Skill aus einer veröffentlichten Fassung erzeugen (reine Funktion) | — |
| [30](../issues/30-skill-pruefen-vor-dem-schreiben.md) | Prüfung vor dem Schreiben | 29 |
| [31](../issues/31-skill-ordner-schreiben-und-zustaende.md) | Ordner schreiben, Marker, Zustände, Entfernen | 29, 30 |
| [32](../issues/32-als-skill-speichern-in-der-bibliothek.md) | Dialog und Zustandswort in der Bibliothek | 31 |
| [agent-driven-interactions/82](../../agent-driven-interactions/issues/82-vorlage-fortschritt-eines-laufs.md) | Vorlage „Fortschritt eines Laufs“ (S26) | agenten-zugriff/26 |
| [33](../issues/33-mit-minimap-berichten.md) | Später: Abschnitt „Wenn Minimap läuft“ | 32, agenten-zugriff/14, agenten-zugriff/24, agenten-zugriff/26, agent-driven-interactions/82 |
| [34](../issues/34-vorlage-projekt-aufsetzen.md) | Vorlage „Projekt aufsetzen“ | — |
| [35](../issues/35-doku-und-zusage-fuer-skills.md) | Doku, `PRODUCT.md` und Nachtrag in ADR 0028 | 31 |
| [36](../issues/36-evals-fuer-workflow-skills.md) | Später: Evals | 32 |
| [setup-onboarding/07](../../setup-onboarding/issues/07-standard-skill-minimap-tickets.md) | Standard-Skill `minimap-tickets` in „Projekt einrichten …“ | 30, 31 |

## Quellen

Abgerufen am 20.12.2026, Einzelheiten und unbestätigte Punkte in der [Recherche](../research/workflows-als-skills/agent-skills.md).

- Agent Skills, Spezifikation: https://agentskills.io/specification · Konvention `.agents/skills/`: https://agentskills.io/client-implementation/adding-skills-support · Best Practices: https://agentskills.io/skill-creation/best-practices
- Anthropic, Best Practices: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices · Sicherheit: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Claude Code, Skills: https://code.claude.com/docs/en/skills · Memory und AGENTS.md: https://code.claude.com/docs/en/memory
- Codex, Skills: https://learn.chatgpt.com/docs/build-skills (früher developers.openai.com/codex/skills) · AGENTS.md: https://learn.chatgpt.com/docs/agent-configuration/agents-md
- Gemini CLI, Skills: https://geminicli.com/docs/cli/skills/
- GitHub Copilot, Skills: https://docs.github.com/en/copilot/concepts/agents/about-agent-skills
- AGENTS.md: https://agents.md
