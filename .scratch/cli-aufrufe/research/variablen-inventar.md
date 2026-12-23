# Inventar: Platzhalter und Variablen in Vorlagen (Stand 2026-12-21)

> **Stand vor der Migration.** Dieses Inventar hält fest, welche Ersetzungen und Platzhalter es vor `cli-aufrufe/34` gab: fünf Mechanismen mit eigenem Muster, keine gemeinsame Liste (Branch `feature/agenten-zugriff`, 21. Dezember 2026). Seitdem gibt es ein Verzeichnis `src/shared/template-variables/` und eine Ersetzung `substitute` (ADR 0046); `docs/breaking-changes.md` nennt die neu belegten Namen.

Erhoben read-only im Branch `feature/agenten-zugriff`. Pfade relativ zu `src/`. „Inf.“ = abgeleitet. Es gibt fünf eigene Ersetzungen mit eigenem Muster und eigener Regel für Unbekanntes; keine gemeinsame Liste der Variablen. Der Katalog der UI-Texte (`shared/i18n/`) nutzt Funktionen statt Platzhalter (etwa `openFile: (name) => …` in `i18n/de/canvas.ts:9`) und gehört nicht dazu.

## Die Ersetzungen

| Mechanismus | Ort | Muster | Unbekannt | Wo eingesetzt |
|---|---|---|---|---|
| Sitzungs- und Einstiegsvorlagen | `shared/workflow/prompt.ts:273-274` (`fill`), aufgerufen über `fillPrompt` (`:416`) | `/\{\{(\w+)\}\}/g` | bleibt stehen | Board, Autopilot, „Neue Session“; Vorschau im Renderer (`renderer/src/stores/workflow-templates.ts:74-81`) |
| Freie Session | `shared/workflow/prompt.ts:388-395` (`freeSessionPrompt`) | nur `{{datei}}`/`{{file}}` | bleibt stehen | Session ohne Feature; fehlt der Platzhalter, steht die Erwähnung `@pfad` vorn |
| Worktree | `shared/git/worktree-agent.ts:72-87` (`fillWorktreePlaceholders`) | `/\{\{(worktree\|branch\|base)\}\}/g` | bleibt stehen; ohne Worktree leer | Vorlage `worktree` („Zusammenführen …“), jeder direkte Start in einem Worktree (`main/sessions/direct-start.ts:20`), Absatz am Ende der ersten Nachricht (`worktree-agent.ts:190`) |
| Setup-Vorlagen | `shared/setup/templates.ts:58-65` (`fillPlaceholders`, `fillSection`), aufgerufen in `shared/setup/decisions.ts:38,49` | `{{project}}`, `{{tickets}}`; `{{section}}` samt Zeilenende | bleibt stehen | Dateien aus `shared/setup/content/{de,en}/*.md` und Benutzervorlagen in `userData/setup-templates/` |
| Workflow-Knoten | `shared/workflows/bindings.ts:5-16` (`templateReferences`), Start `main/workflows/interactive/index.ts:49-56`, Vorschau `renderer/src/workflows/forms.ts:60-75` | `{{quelle.feld}}` mit `referenceSchema` (`/^[\w:-]+\.[a-zA-Z_][\w-]*$/`), Quellen `start.*`, `vars.*` | Start: kein Prompt; Vorschau: `unknown` | Text der Prompt-Knoten; Hinweise im Formular zerlegen `{{…}}` als Code (`renderer/src/workflow/config-form.ts:29-37`) |

Dazu Pflichtplatzhalter: `shared/workflow/config.ts:364-387` (`requiredPlaceholders`, `missingPlaceholders`) verlangt `{{datei}}` und `{{auftrag}}` in `prompt`, `{{ordner}}` in `featurePrompt` und `boardPrompt`, je in einer der beiden Sprachen.

## Variablen der Sitzungsvorlagen

Alle Namen gelten in beiden Sprachen, gleich welche Sprache die Vorlage hat (beide Schlüssel stehen in `values`).

| de | en | Wert | Kontext | Ort |
|---|---|---|---|---|
| `datei` | `file` | Pfad des Tickets; in der freien Session die Erwähnung `@pfad` | Ticket, freie Session | `prompt.ts:300-302`, `:388` |
| `ticket` | – | Pfad des Tickets; im Feature das erste Ticket oder die Spec | Ticket, Feature | `prompt.ts:303`, `:333` |
| `spezifikation` | `spec` | `<ordner>/spec.md` oder ein Text „Doku des Features“ | Ticket, Feature, Board | `prompt.ts:304-305`, `:329-330`, `:198-204` |
| `referenzen` | `references` | Überschrift + Liste, mit Leerzeile; leer ohne Verweise | Ticket | `prompt.ts:296-306` |
| `auftrag` | `task` | Auftrag nach Phase und Typ (Triage, Umsetzen, Bug nachstellen, Abhaken) | Ticket | `prompt.ts:299,307-308` |
| `name` | – | Titel des Features, im Epic Titel des Epics | Feature, Board, Epic | `prompt.ts:326`, `:199`, `:361` |
| `ordner` | `folder` | Ordner des Features | Feature, Board | `prompt.ts:327-328`, `:201-202` |
| `beschreibung` | `description` | „Beschreibung: …“ mit Leerzeile; leer ohne | Feature, Epic | `prompt.ts:322-332`, `:354-364` |
| `epic` | – | ID aus `epic:` | Epic | `prompt.ts:362` |
| `features` | – | je Feature eine Zeile Titel + Spec oder Ordner | Epic | `prompt.ts:355-365` |
| `worktree` | – | Name des Worktrees | Worktree | `worktree-agent.ts:85` |
| `branch` | – | Branch des Worktrees; leer ohne | Worktree | `worktree-agent.ts:85` |
| `base` | – | Basis des Worktrees; leer ohne | Worktree | `worktree-agent.ts:85` |

Welche Variable in welcher Vorlage gilt, steht nur im Kommentar `shared/workflow/builtin-templates.ts:14-36`.

## Variablen der Setup-Vorlagen

| Name | Wert | Ort |
|---|---|---|
| `project` | Name des Ordners | `setup/templates.ts:7`, in 5 Dateien |
| `tickets` | gewählter Ticket-Ordner | `setup/templates.ts:7-8`, in 18 Stellen |
| `section` | Minimap-Abschnitt für `AGENTS.md` | `setup/templates.ts:63-65`, nur `agents` |

`{{worktree}}`, `{{branch}}`, `{{base}}` stehen in `setup/content/{de,en}/issue-tracker.md:121` nur als Doku der Sitzungsvorlagen.

## Umgebungsvariablen für Kindprozesse

Katalog `shared/env-catalog.ts:60-90` (`ENV_HANDOFFS`, je Name `secret`). Für Vorlagen nahe:

| Name | Wert | Ort |
|---|---|---|
| `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE` | wie `{{worktree}}`, `{{branch}}`, `{{base}}` | `shared/git/worktree-agent.ts:60-67`; `main/git/prepare-worktree.ts:209` |
| `MINIMAP_PORT_BASE` | erster Port des Blocks von 10 je Worktree; fehlt ohne Block | `worktree-agent.ts:60` |
| `MINIMAP_INPUTS` | Eingaben eines Workflow-Skripts als JSON | `main/workflows/services/local.ts:115` |

Die übrigen (`MINIMAP_AGENT_TOKEN`, `_DOOR`, `MINIMAP_INBOX_*`, `MINIMAP_STUDIO_*`, `MINIMAP_EXTENSION_*`, `MINIMAP_CLIENT_TOKEN`) sind Protokoll der Agenten-API und der MCP-Server, keine Vorlagenwerte.

## Feste Platzhalter in Prompttexten

Der Prompt-Katalog (zweites Teil, [prompt-inventar.md](prompt-inventar.md)) setzt heute Werte mit Code ein, nicht mit `{{…}}`: Inbox (`agent-inbox/delivery-policy.ts:138`), Commit-Vorschlag, Studio, unabhängige Prüfung, Mail (`nativeMail.summaryPrompt` als Funktion im UI-Katalog).

## Auffälligkeiten

1. Fünf Muster: `\w+`, eine feste Liste, `quelle.feld` mit eigenem Schema; drei Regeln für Unbekanntes (stehen lassen, leer, ablehnen).
2. `name` heißt je Vorlage Feature-Titel oder Epic-Titel; `ticket` heißt je Vorlage Ticketpfad oder erstes Ticket des Features.
3. Werte tragen Formatierung mit (`referenzen` mit Überschrift, `beschreibung` mit Wort und Leerzeile, `datei` als `@pfad` in der freien Session).
4. `branch` und `base` gibt es nur im Worktree, nicht im normalen Repo; Feature, Epic, Projekt, Datum, Sprache, Anbieter und Modell fehlen als Variablen.
5. Welche Variable wo gilt, steht nur in Kommentaren (`builtin-templates.ts:14-36`, `setup/templates.ts:7-8`); die Oberfläche zeigt keine Liste, nur das Formular der Workflow-Knoten hebt `{{…}}` hervor.
6. Setup-Vorlagen nutzen englische Namen auch in deutschen Dateien (`{{project}}`), Sitzungsvorlagen de/en-Paare.
