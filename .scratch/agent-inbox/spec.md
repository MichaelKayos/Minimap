---
title: "Agent Inbox"
description: "Persistente, dateibasierte Chats für Menschen und Agenten mit gezielter Aktivierung, Delegation und Rückfragen."
epic: "agentic-development"
---

# Agent Inbox

## Nachrichten im Projekt teilen

[Entwurf für die optionale Verteilung über Git](specs/git-messages.md). Nur ausdrücklich markierte Nachrichten gelangen in den Branch **messages**.

## Gemeinsame Navigation mit Agents

Im [gemeinsamen Entwurf](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#inbox) geht die Inbox im Ribbon-Bereich „Agents und Inbox“ auf. [G5 und G6](../agents-actors-and-personas/spec.md) ordnen dort Nachrichten, Aufträge, Actor-Bibliothek und „Akteure & Teams“ ein. Die [Probe zur Navigation](../agents-actors-and-personas/issues/54-agents-leitstelle.md) verändert den bestehenden Inbox-Vertrag nicht.

## V2 · Asynchrone Zusammenarbeit

[Entscheidungen Q35–Q203](specs/agent-inbox-v2.md) · [Architektur und MCP](specs/inbox-v2-vertrag.md) · [Meilensteine, Tickets und Abnahme](specs/inbox-v2-lieferplan.md) · [Clickdummy V2](prototype/agent-inbox-v2/README.md) · [Umsetzung und Prüfnachweise](specs/inbox-v2-uebergabe.md)

## V1 · Bestand und Abnahme

**Konzept nach dem Grilling vom 2026-12-11 · Grundlage für den UI-Clickdummy**

Basis: [PR20](https://github.com/MichaelKayos/Minimap/pull/20), Head `13bea40cf357e1a535f6ec7ba9003cbb80554fce`. Produktentscheidungen stehen unter „Entscheidungen“ (Q1–Q28, Herleitung in [01](issues/01-grilling-agent-inbox.md)); technische Details bleiben Vorschläge bis zum Spike. Quellen und Herleitung: [Researchreport](research/agent-inbox/research-report.md). Bestehende Research-Hinweise vom 10.12. sind unten erhalten. Clickdummy abgenommen ([02](issues/02-clickdummy-agent-inbox.md)); Umsetzung in den Tickets 03–18.

## Entscheidungen (Grilling 2026-12-11)

- **Q1 Laufzeit:** Die Inbox führt eigene, kurze Turns aus (`claude -p --resume`). Das ist ein eigener Weg neben Sessions und Autopilot; Autopilot-Q5 („Minimap ruft selbst kein Modell auf“) gilt nur für den Autopilot.
- **Q2 Begriffe:** *Umgebung* statt „Workspace“ (Oberfläche: *Ordner*), *Grenzen* statt „Budget“; der Zustell-Teil im Hauptprozess heißt *Zusteller*.
- **Q3 Vertrauen:** Die Inbox ist lokal und an den Nutzer gebunden. Nachrichten-Dateien aktivieren Agenten selbständig, ohne Freigabe je Nachricht; Schutz geben Baseline (Q10), Routing (Q18) und Grenzen (Q19).
- **Q4 Ablage:** `.minimap/chats/` im Projektordner. Minimap ändert `.gitignore` nicht; die Einrichtung bietet den Eintrag an.
- **Q5/Q16 Autopilot:** Fragen des Orchestrators landen in P0 in der Inbox (Journey G). Der Orchestrator schreibt eine `question` und beendet den Turn; Minimap stoppt die *freie* Session und setzt sie mit der Antwort per `claude --bg --resume <id>` fort. Bis dahin gilt das Ticket als wartend, nicht als *hängengeblieben*.
- **Q6 Codex:** providerneutraler Vertrag, zuerst nur Claude, Codex nach `release/07`. Geändert am 2026-12-24 (Nutzer): Codex kommt jetzt, vor `release/07`.
- **Q7/Q14 Sichtbarkeit:** Inbox-Turns sind kurzlebig, nicht interaktiv und nicht übernehmbar. Ihre Sessions (aus dem Journal bekannt) fehlen in Raster, Session-Baum, Status-Zähler und „Was dich braucht“; „Verlauf ansehen“ in den Zustelldetails zeigt das Transkript lesend; in *Kosten* stehen sie unter „Inbox“.
- **Q8/Q15 Identität:** Agent = Profil `.minimap/agents/<id>.md` mit stabiler ID. Je Agent und Chat genau eine Claude-Session, ihre ID steht im Journal; jeder Turn setzt sie fort, Neuaufbau aus der Historie nur, wenn das Fortsetzen scheitert. Session-Vorlage optional als Startkontext.
- **Q9 Freigaben:** `capability_profile` → feste CLI-Flags: `read-only` (Standard), `edit` (Dateiänderungen im cwd), `full` (eigene Einstellungen des Nutzers). Fehlt eine Freigabe, endet der Turn mit einer Frage „Freigabe nötig“. Nie `--dangerously-skip-permissions`.
- **Q10 Baseline:** Was beim ersten Öffnen, nach einem Branchwechsel oder nach Verlust des Journals schon da ist, ist Historie und startet nichts.
- **Q11 Schreibweg:** Agenten schreiben Nachrichten in P0 direkt nach der SOP. Die Antwort eines Turns schreibt Minimap aus dessen strukturiertem Ergebnis (`reply`, `no_reply`, `delegate`, `request_human`); genau eine Antwort je Zustellung.
- **Q12 Lebensdauer:** Der Zusteller läuft im Hauptprozess, solange ein Fenster der Umgebung offen ist; Turns sind Kindprozesse. Der Beenden-Dialog fragt nach laufenden Turns; abgebrochene Turns werden *unklar* und nie still wiederholt.
- **Q13 Wörter:** Zustellung *wartet*, *wartet auf Freigabe*, *in Arbeit*, *erledigt*, *gescheitert*, *unklar*, *angehalten*, *abgebrochen* (EN *queued*, *awaiting approval*, *in progress*, *done*, *failed*, *unclear*, *halted*, *canceled*). Oberfläche *Chat* (Code `Thread`), *Agent* (Code `AgentProfile`).
- **Q17 Zählung:** ein Attention-Item je offener Frage oder Entscheidung und Empfänger, gezählt wie *braucht dich* (Fenstertitel, Taskleiste). Ungelesen zählt nicht; *gescheitert* und *unklar* nur, wenn der Nutzer entscheiden muss.
- **Q18 Routing:** nur adressierte Empfänger werden aktiviert; `@all` ist eine ausdrückliche Runde, jeder Agent höchstens einmal, Antworten lösen keine Folgerunde aus; Agenten schreiben nur an `allowed_targets`.
- **Q19 Grenzen:** Startwerte aus §5.4 als Messhypothesen, je Umgebung einstellbar; bei Erreichen *angehalten*, nur eine neue menschliche Nachricht setzt zurück.
- **Q20 Ticket:** Nachrichten verlinken Tickets nur; Status und Spalte ändern sich nur über das Board.
- **Q21 Aufbewahrung:** Nachrichten unveränderlich, Korrektur als neue Nachricht, Archivieren; Löschen nur archivierter Chats nach Bestätigung; kein Export in P0.
- **Q22 Neustart:** bekannte *wartende* Zustellungen laufen nach dem Abgleich weiter; *unklar* und unterbrochene *in Arbeit* nur über „Erneut ausführen“ in „Was dich braucht“.
- **Q23 Journal:** Append-only-Journal mit einem Schreiber je Umgebung, ohne neue native Abhängigkeit. Die gepackte Electron-Laufzeit ist auf beiden Zielsystemen nicht bestätigt. Siehe [Spike 03](research/agent-inbox/spike-03.md).
- **Q24/Q25 Anbieter:** Automatische Turns laufen mit der eigenen Anmeldung des Nutzers, ohne Prüf-Gate und ohne manuellen Ersatzmodus; nie API-Key, Minimap liest und speichert keine Anmeldedaten. Getragenes Risiko siehe §10.1.
- **Q26 Lieferstufen:** siehe §2.1.
- **Q27 Keine Erklärtexte:** leerer Zustand nur mit „Neuer Chat“ und „Agent anlegen“; Einstellungen nur mit beschrifteten Schaltern.
- **Q28 Clickdummy:** siehe §7.5.

### Vor dem Clickdummy (2026-12-11)

- **Q29 Ort:** Die Inbox ist eine dritte Zeile „Inbox“ in der Seitenleiste unter „Alle Sessions“ und „Features“ und öffnet eine Seite im Hauptbereich: Liste links, Verlauf rechts, Details als Leiste.
- **Q30 Zählung:** Offene Fragen stehen als „n brauchen dich“ in Amber an der Zeile „Inbox“, in der Titelzeile und in der Taskleiste; die Zähler über dem Session-Raster zählen weiter nur Sessions.

### Nach den Tickets (2026-12-11)

- **Q33 Ein Vertrag für Agent-Provider:** Minimap spricht mit Claude Code heute auf zwei Wegen und bald mit Codex: *Sessions* (sichtbar, langlebig, übernehmbar: `claude --bg`, `--bg --resume`, `attach`, `agents --json`, `stop`, Transkripte lesen) und *Turns* (kurz, ohne Oberfläche: `-p` mit `--session-id`/`--resume`, Rechteprofil, strukturiertem Ergebnis, Abbruch). Beide werden Fähigkeiten eines providerneutralen Ports in `src/main/ports/`; Typen, Ereignisse eines Turns und Gründe (geschlossene Menge) liegen in `src/shared/`. Ein Provider meldet, welche Fähigkeiten er hat; Claude bringt beide, Codex zuerst Turns. Inbox, Autopilot und Sessions sprechen nur mit dem Port. Ticket [18](issues/18-gemeinsamer-provider-vertrag.md), ADR dazu.
- **Q34 TanStack AI:** Kandidat für die Umsetzung der Fähigkeit *Turns* hinter dem Port (`@tanstack/ai-claude-code`, `@tanstack/ai-codex`), geprüft im Spike [03](issues/03-spike-journal-und-claude-cli.md). Typen von TanStack AI gehen nicht über den Port; das Paket steht nur in seinem Adapter (wie Agent SDK und chokidar). Bedingungen: Anmeldung des Nutzers (`authMode: 'host'`), nie API-Key (Q24); `permissionMode` immer gesetzt, nie `bypassPermissions` (die Vorgabe des Adapters, Q9); das mit der Login-Shell aufgelöste `claude` des Nutzers (ADR 0007), keine zweite Kopie; Lauf im Ordner der Umgebung ohne entfernte Sandbox; Fortsetzen per Session-ID, strukturiertes Ergebnis, Abbruch. Fällt eine Bedingung, setzt ein eigener Adapter die CLI direkt ein; der Port bleibt gleich.

**Ergebnis aus Spike 03:** Eigener CLI-Adapter hinter dem Port. Die veröffentlichten TanStack-Adapter setzen eine Sandbox voraus, schreiben Laufdateien in den Zielordner und der Claude-Adapter hat einen permissiven Freigabe-Fallback. Die [Fähigkeitsmatrix](research/agent-inbox/spike-03.md) dokumentiert Claude Code 2.1.345 einschließlich der offenen Probe zur Hintergrund-Fortsetzung.

### Nach Clickdummy Runde 1 (2026-12-11)

- **Q32 Referenzen:** Eine Nachricht verweist auf Epics, Features und Tickets (`references[].kind`: `epic` mit `id`, `feature` und `ticket` mit `path`). Gewählt wird in einer Auswahl mit Suche, im Dialog „Neuer Chat“ zugeklappt.
- **Q31 Name:** Der Bereich heißt „Agent Inbox“ (Ordner `agent-inbox`), vorher „Message Inbox“. In der App bleibt die Zeile „Inbox“.

Clickdummy: [`prototype/agent-inbox/`](prototype/agent-inbox/README.md), Ticket [02](issues/02-clickdummy-agent-inbox.md).

## 1. Vision und Problem

Minimap erhält einen lokalen, persistenten Kommunikationsraum für menschliche und agentische Mitarbeitende. Ein Agent kann einem anderen Agenten eine Frage stellen, einen Auftrag erteilen, eine Übergabe hinterlassen, eine Entscheidung anfragen oder einen Menschen informieren. Der Mensch kann Chats eröffnen, mit einzelnen oder mehreren Agenten sprechen und jederzeit eingreifen. Nachrichten bleiben lesbare Markdown-Dateien mit Frontmatter; ein Thread ist ein Ordner unter `.minimap/chats/`. Agenten können unabhängig vom UI neue Threads und Nachrichten als Dateien veröffentlichen. Ein lokaler Zusteller erkennt Nachrichten, prüft Adressierung und Regeln, stellt sie zu und aktiviert gegebenenfalls die zugeordneten LLM-Ausführungen. Der UI-Zugriff ist chatartig, die technische Grundlage asynchron.

**North Star:** Ein Nutzer kann mehrere Agenten koordinieren, ohne als manueller Nachrichten-Bote zwischen Terminals zu arbeiten, ohne den Überblick über offene Entscheidungen zu verlieren und ohne unkontrollierte Agentenschleifen.

### 1.1 Jobs to be done

| Rolle | Situation | Gewünschtes Ergebnis |
|---|---|---|
| Nutzer / Product Owner | Mehrere Sessions arbeiten am selben Feature | Eine Frage stellen und die richtige Antwort nachvollziehbar erhalten. |
| Nutzer / Reviewer | Agent ist blockiert | Grund, Alternativen, Ticket und Auswirkung erkennen, entscheiden oder vertagen. |
| Implementierungsagent | Fachliche oder technische Frage | Einen zuständigen Agenten kontaktieren, ohne den Menschen als Relay zu benötigen. |
| Review-Agent | Umsetzung ist zur Prüfung bereit | Strukturierte Übergabe mit Scope, Artefakten und Prüfauftrag erhalten. |
| Agenten-Orchestrator | Arbeit aufteilen | Delegieren, Annahme und Ergebnis sehen, Fehler gezielt behandeln. |
| Projektverantwortlicher | Projekt erneut öffnen | Verlauf, offene Rückfragen und unverarbeitete Nachrichten wiederfinden. |

### 1.2 Abgrenzung

- **Inbox** = Aufmerksamkeit und Kommunikation; **Thread** = dauerhaftes Gespräch; **Session** = LLM-Ausführung; **Agent** = konfigurierbare Identität und Fähigkeiten; **Ticket** = fachlich verbindlicher Arbeitsgegenstand. Keine 1:1-Gleichsetzung.
- Minimap bleibt eine lokale Entwicklungsumgebung. Die Inbox ist weder ein allgemeiner Chatdienst noch ein autonomer Cloud-Worker, kein Ersatz für das Board und kein zweiter Session-Manager.
- Kein implizites Ausführen von Kommandos, kein automatisches Zusammenführen von PRs, keine stillen Änderungen von Ticketstatus durch eine Nachricht. Ein Agent kann bestehende Werkzeuge nutzen, wenn ihm diese separat gestattet sind.
- Lokale Files bedeuten nicht lokale Inferenz: Bei einem externen LLM wird freigegebener Kontext an dessen Dienst gesendet.

## 2. Produktprinzipien und Scope

1. File-first: Markdown ist die maßgebliche Quelle für Inhalt, Teilnehmerkonfiguration und Chat-Metadaten. Laufzeitstatus ist getrennt und rekonstruierbar, soweit möglich.
2. Local-first: keine zentralen Server, kein Konto bei Minimap, keine Zugangsdaten in Projektdateien. Laufzeit und lokale Daten bleiben auf dem Rechner.
3. Agent-native: Schreibvorgänge durch CLI/Agenten sind ein regulärer Pfad, kein Sonderfall. Die UI verwendet dieselben Domänenregeln.
4. Ruhige Oberfläche: Unread ist nicht gleich Handlungsbedarf. Offene Entscheidungen stehen vor bloßer Aktivität; Hintergrundmeldungen bleiben leise.
5. Autonomie ist eine ausdrückliche Einstellung. Alle Teilnehmer können Nachrichten sehen; nur nach Regeln adressierte und berechtigte Agenten werden aktiviert.
6. Provider-neutraler Vertrag, Claude-first-Auslieferung entsprechend der bestehenden Session-Spec. Codex als zweiter Adapter nach Freigabe und Nutzerprobe; keine stillschweigende Erweiterung des Release-Scopes.
7. Eine Nachricht ist Dateninhalt, keine Autorisierung. Rollen, Empfänger, Toolrechte, Grenzen und Freigaben werden durch Minimap außerhalb des Modellprompts kontrolliert.

### 2.1 Vorgeschlagene Lieferstufen

| Stufe | Inhalt | Nicht enthalten |
|---|---|---|
| P0 | Dateivertrag, Chats und Nachrichten, Agentenprofile, Journal mit Baseline, automatische Claude-Turns (`-p --resume`), Routing mit `@all`-Runde, Grenzen, Pause/Stopp, Fragen und Entscheidungen in „Was dich braucht“, Fragen des Orchestrators (Journey G), Ausblenden der Inbox-Turns, Ticket-Links | Codex, Suche, Snooze, OS-Benachrichtigungen |
| P1 | Suche, Snooze, Minimap-CLI als Schreibweg, OS-Benachrichtigungen nach Nutzerprobe | mehrere Rechner |
| P2 | MCP für Agenten, dynamische Sprecherwahl, mehrere Rechner, Dateireservierung als eigenes Konzept | automatische Zugriffe auf fremde Umgebungen |
| nach `release/07` | Codex-Adapter mit denselben Vertragstests | |

Der volle vom Nutzer beschriebene Zielumfang umfasst Claude und Codex. Die Staffelung ist eine Empfehlung zur Minimierung des Risikos, keine Änderung der Zielvision. Ein reines Chat-UI ohne Agent-zu-Agent-Kommunikation wäre kein fertiges Inbox-MVP.

## 3. Informationsarchitektur und Domänenmodell

| Objekt | Identität und Beziehungen |
|---|---|
| Umgebung | Stabile lokale Umgebungs-ID und kanonischer Chat-Root; eine Inbox je Umgebung |
| Principal | `human:<id>` oder `agent:<id>`; Systemereignisse haben reservierten Systemautor |
| AgentProfile | Stabile Agent-ID, Rolle, Beschreibung, Runtime-Anbindung, erlaubte Empfänger, Aktivierungsmodus, Permissions, Limits |
| Thread | UUID, Titel, Teilnehmer, Ersteller, Kontextlinks, Gesprächsmodus, Lebenszyklus |
| Message | UUID, Thread-ID, Autor, Empfänger, Typ, UTC-Zeit, Markdown, Bezug auf Vorgängernachricht, Kausalitäts-ID |
| Delivery | Eindeutig pro Umgebung + Message + Empfänger; Zustellstatus unabhängig vom Unread-Status |
| Run | Ausführung eines Agenten für eine Zustellung; stabile Run-ID, Provider-Session-ID, Attempt, Ergebnis/Fehler |
| AttentionItem | Menschliche offene Frage, Entscheidung, Auftrag oder Fehler mit eindeutigem Ursprung, Status und optionaler Frist |
| Delegation | Nachricht mit Auftrag, Ziel, erwarteter Ausgabe; Ticket bleibt Quelle des Arbeitsstatus; Ergebnis/Annahme sind referenzierte Nachrichten |

Ein Profil kann in mehreren Threads teilnehmen. Pro Profil+Thread kann eine dedizierte Inbox-Session gebunden werden. Derselbe Agent kann mehrere Threads haben; P0 maximal ein aktiver Turn pro Profil und pro Thread, um Kontexte und Ressourcen nicht zu vermischen. Eine ad hoc aus einer vorhandenen Session kommende Nachricht kann deren Session-ID als Provenienz referenzieren; beliebige laufende Sessions werden nicht blind übernommen.

```mermaid
erDiagram
    THREAD ||--o{ MESSAGE : contains
    THREAD }o--o{ PRINCIPAL : participants
    AGENT_PROFILE ||--|| PRINCIPAL : identifies
    MESSAGE ||--o{ DELIVERY : addressed_to
    DELIVERY ||--o{ RUN : attempts
    MESSAGE ||--o{ ATTENTION_ITEM : requests
    THREAD }o--o{ TICKET : references
    RUN }o--o| SESSION : executes_in
```

## 4. File-first-Vertrag

### 4.1 Ordner und Verantwortlichkeiten

```text
<umgebung>/
  .minimap/
    agents/
      architect.md
      implementer.md
      reviewer.md
    chats/
      <thread-uuid>/
        thread.md
        <message-uuid>.md
        <message-uuid>.md
        attachments/          # optional später; nie als Nachrichten dispatchen
  .scratch/
    agent-inbox/
      spec.md
      research/agent-inbox/research-report.md
      issues/
```

- Ein Thread = genau ein Ordner. Nachrichten liegen direkt darin; kein Transcript-Monolith und keine duplizierten Inbox/Outbox-Kopien. `thread.md` ist die Metadatei, keine Nachricht.
- UUID v4 oder v7 (Entscheidung im technischen Spike; Beispiele v4); Verzeichnis und `id` müssen übereinstimmen. UTC ISO-8601 für Erstellzeit. Reihenfolge nach validierter Erstellzeit + UUID als Tie-Breaker; Kausalität wird separat über `reply_to`/`correlation_id` ausgedrückt. Eine spät importierte Nachricht wird korrekt einsortiert, nicht umdatiert.
- UTF-8, YAML-Frontmatter und Markdown; typisierte Validierung mit bereits vorhandenem Valibot, vorhandene Frontmatter-Parser zunächst auf Eignung prüfen. Unbekannte Schema-Version: read-only/diagnostizieren statt ausführen. Unbekannte optional erweiterbare Felder ignorieren, nicht interpretieren.
- Im Benutzerdatenordner je Umgebung: dauerhaftes Zustelljournal, Session-ID je Agent und Chat, Baseline, Lesestatus, Snooze, Laufzeit-Limits, Run-Verweise, Drafts, Pause-/Aktivierungszustand. Index separat und wiederaufbaubar. **Zustelljournal nicht wegwerfen**: bei Verlust niemals historische Nachrichten automatisch erneut dispatchen.
- Entschieden (Q4): `.minimap/chats/` liegt im Projektordner. Minimap ändert `.gitignore` nicht; die Einrichtung bietet einen Eintrag für `.minimap/chats/` an, weil Chatverläufe Quelltext, interne Entscheidungen und sensible Daten enthalten können. Geteilte Profilvorlagen bewusst versionierbar, ohne Credentials. Kein automatischer Commit. Export/Teilen ausdrücklich.
- Worktrees: Der Nutzer wählt einen Inbox-Root je Projekt; Root und Worktree-CWD sind verschieden. Verknüpfte Worktrees kommunizieren über genau diesen Root, nicht durch Symlinks oder automatisch in jeden Worktree kopierte Chats. Zwei Umgebungsfenster zum gleichen kanonischen Root teilen einen Worker und ein Journal. Keine unbeabsichtigte projektübergreifende Zustellung. Ein Worktree-Wechsel ändert nicht die Inbox-Identität.

### 4.2 Thread-Beispiel (`thread.md`)

```yaml
---
schema_version: 1
id: "ce5e6404-bd3a-49fd-ae35-140fc9919d6c"
title: "Review der Session-Integration"
created_at: "2026-12-11T10:00:00Z"
created_by: "agent:implementer"
participants: ["human:owner", "agent:implementer", "agent:reviewer"]
mode: "addressed"
lifecycle: "open"
references:
  - kind: "ticket"
    path: ".scratch/sessions/issues/EXAMPLE.md"
---

Review der Änderungen an der Session-Integration.
```

`mode`: `addressed` (Standard), `round` (begrenzte, explizite Runde). `lifecycle`: `open`, `archived`. Pause ist ein lokaler Runtime-Zustand, nicht der Archivstatus. Teilnehmeränderungen betreffen künftige Nachrichten, niemals rückwirkende Zustellungen. Eine neue Teilnehmerin kann die vorhandene Historie im UI sehen; vor LLM-Kontextübergabe zeigt Minimap Umfang und Folgen an. Profile, Rollen und IDs werden durch validierte Einstellungen verwaltet. Die Beispielpfade sind Platzhalter, nicht als existierende Tickets zu verstehen.

### 4.3 Nachricht-Beispiel (`<message-uuid>.md`)

```markdown
---
schema_version: 1
id: "5c4eedad-4d24-42b7-a205-d609c7c24b78"
thread_id: "ce5e6404-bd3a-49fd-ae35-140fc9919d6c"
created_at: "2026-12-11T10:01:00Z"
from: "agent:implementer"
to: ["agent:reviewer"]
kind: "handoff"
reply_to: null
correlation_id: "5c4eedad-4d24-42b7-a205-d609c7c24b78"
expects_response: true
references:
  - kind: "ticket"
    path: ".scratch/sessions/issues/EXAMPLE.md"
  - kind: "artifact"
    path: "src/main/example.ts"
---

## Ziel
Bitte prüfe, ob die Session-Zustände korrekt behandelt werden.

## Kontext und getroffene Entscheidungen
Der Status wird aus dem bestehenden Session-Adapter übernommen.

## Geänderte Artefakte
- `src/main/example.ts`

## Offene Fragen
Ist der Fehlerpfad bei unterbrochenen Sessions abgedeckt?

## Nächster Schritt
Review mit Befunden und Testhinweisen zurückgeben.
```

Pflichtfelder: Schema, ID, Thread-ID, Zeit, `from`, `to`, `kind`, `correlation_id`, `expects_response`, nicht leerer Markdown-Body. `reply_to` optional; bei Antwort/Entscheidung/Handoff-Ergebnis muss die ursächliche Nachricht existieren. IDs sind referenzstabil. `to` ist eine explizite Liste eindeutiger Teilnehmer-IDs; `@all` ist UI-Kürzel, das beim Schreiben in eine konkrete Liste ohne Autor aufgelöst wird. Keine Zustellung anhand freier `@mentions` im Body. `references` optional, typisiert; nur erlaubte, kanonisch geprüfte Pfade, keine automatische Inhaltsübertragung. Session-Referenz optional; Provider-Kosten, Runtime-Status und Zustellinformationen gehören nicht in die Nachricht. Agenten können diese Felder nicht durch eigenen Text zur Laufzeit manipulieren.

### 4.4 Nachrichtentypen und Wirkung

| Typ | Semantik | Standardverhalten |
|---|---|---|
| `message` | Freier Text | Nur bei `expects_response: true` und adressiertem Agenten aktivierbar. |
| `question` | Antwort erforderlich | Mensch: offene Aktion. Agent: Zustellung mit Erwartung einer Antwort. |
| `decision_request` | Entscheidung/Freigabe anfordern | Mensch: offene Aktion; keine implizite Freigabe von Tools. |
| `assignment` | Auftrag an Empfänger | Aktive Zustellung nach Delegationsregel; Annahme/Ablehnung und Ergebnis referenzieren Auftrag. |
| `handoff` | Strukturierte Übergabe | Ziel, Quelle, Entscheidungen, geänderte Artefakte, offene Fragen, nächste Aktion. |
| `response` | Antwort auf Nachricht | Beendet nur nach fachlicher Zuordnung die betreffende Antwortanforderung; keine implizite Folgeaktivierung. |
| `decision` | Menschliche Entscheidung | Verknüpft mit Anforderung; Fortsetzung nur nach lokal autorisierter Aktion. |
| `status` | Information, Fortschritt, Ergebnis | Kein Auto-Wakeup. |

Keine Datei darf sich als `system` authentifizieren. Systemereignisse (z. B. Limit erreicht) werden aus dem Journal als UI-Einträge dargestellt; ein späterer Export ist gekennzeichnet. Nachrichtentypen sind keine Berechtigungen. P0 enthält Freitext, Frage, Entscheidung, Auftrag, Übergabe und zugehörige Antworten mit minimalen Formularfeldern; spätere Stufen können strukturierte Schemata verfeinern.

### 4.5 Agentenprofil (`.minimap/agents/reviewer.md`)

```markdown
---
schema_version: 1
id: "reviewer"
name: "Code Reviewer"
description: "Prüft Änderungen auf Risiken und Tests."
provider: "claude-code"
model: "default"
effort: "default"
activation: "addressed"
allowed_targets: ["human:owner", "agent:implementer"]
capability_profile: "read-only"
max_concurrent_runs: 1
---

Du prüfst die angeforderten Änderungen. Unterscheide Befunde,
Annahmen und getestete Ergebnisse. Fordere eine Entscheidung nur
mit Begründung an. Ändere keine Projektdateien.
```

`activation`: `manual`, `addressed`, `disabled`. Effektiv ist immer die restriktivste Kombination aus Umgebung, Thread, Agent und Runtime. Profile sind deklarativ; kein Shell-Kommando, kein CLI-Pfad, keine freien Argumente, keine Secrets. Modell und Effort nur aus ermittelten Provider-Capabilities. Optionale Bindung an bestehende Session-Vorlage; Profil beschreibt Zuständigkeit/Kommunikationsregeln, Vorlage den Startkontext. Rollenprompt ist keine Sicherheitsgrenze. Aktive Runs verwenden einen Snapshot der genehmigten Einstellungen; Profiländerungen gelten erst für spätere Runs, widerrufene Rechte stoppen/pausieren sofort nach Policy.

### 4.6 Veröffentlichung durch externe Agenten

Das Projekt stellt eine kurze Inbox-SOP (z. B. in `docs/agents/` referenziert aus der Agenten-Datei; Minimap selbst hat nur `CLAUDE.md`, eingerichtete Projekte `AGENTS.md` über die Einrichtung in `src/shared/setup/content/`) und Beispiele bereit: Teilnehmer ermitteln, Thread anlegen, Nachricht vorbereiten, in temporärer Datei neben dem Ziel schreiben, nach vollständigem Schreiben atomar und ohne Überschreiben veröffentlichen. Für neue Threads erst `thread.md` valide publizieren. Temporäre Dateien werden ignoriert. Bevorzugt stellt Minimap einen kleinen lokal autorisierten Schreibweg bereit, später optional MCP. UI und kontrollierte Runner verwenden denselben Service. Direkte Datei-Schreiber bleiben unterstützt, aber eine YAML-Autor-ID beweist keine Identität.

Vertrauen (Q3, Q10, Q11): Die Inbox ist lokal und an den Nutzer gebunden. Gültige Nachrichten-Dateien, die nach der Baseline entstehen, aktivieren adressierte Agenten selbständig, egal ob Minimap, ein Agent oder ein anderes lokales Programm sie geschrieben hat; eine YAML-Autor-ID beweist dabei keine Identität. Grenze des Vertrauens ist der Rechner und der Nutzer, nicht die Datei. Was beim ersten Öffnen, nach einem Branchwechsel oder nach Verlust des Journals schon da ist, ist Historie und startet nichts. Die Antwort eines Turns schreibt Minimap aus dessen strukturiertem Ergebnis, nicht der Agent selbst. Kein Signaturschlüssel in Markdown. Später Minimap-CLI (P1) und MCP mit identitätsgebundenem Zugang (P2), nicht bloß einem `from`-Parameter.

## 5. Agentenkommunikation und Orchestrierung

### 5.1 Routing-Varianten

| Modus | Ablauf | Einsatz |
|---|---|---|
| Direkt | Genau die im `to`-Feld adressierten und freigegebenen Agenten | Frage, Delegation, Review |
| Gruppe, adressiert | Alle Teilnehmer sehen den Verlauf, nur ausgewählte Empfänger erhalten Aktivierung | Teamchat, explizite Übergaben |
| Gruppe, Runde | Nutzer oder freigegebener Agent startet `@all`-Runde; Snapshot aller Teilnehmer und Kontext; jeder berechtigte Agent höchstens einmal pro Runde | Unabhängige Reviews, Brainstorming |
| Manuell | Nachricht wird gespeichert und wartet; Nutzer startet Agenten explizit | Sensible oder teure Arbeit |
| Dynamisch (später) | Sprecherwahl nach Rollen und aktuellem Bedarf, harte Limits bleiben deterministisch | Komplexe moderierte Diskussionen |

Die ursprüngliche Idee, alle verbundenen Agenten bei jeder Nachricht zu prompten, wird als **explizite Gruppenrunde** umgesetzt, nicht als Standard für jede Folgeantwort. Sonst könnten drei Agenten bei gegenseitiger Antwort bereits nach fünf Wellen 62 Folgeaktivierungen erzeugen. Gruppenantworten werden nicht erneut als Broadcast interpretiert. P0 verarbeitet Gruppenrunden sequenziell, aber mit fixiertem Kontext-Snapshot, damit Antworten unabhängig bleiben; eine spätere Parallelisierung muss deterministische Zustellung und UI-Reihenfolge bewahren. Ein Nutzer oder berechtigter Agent kann eine weitere Runde explizit anfordern; diese behält dieselbe Kausalitäts-ID und dieselben Grenzen. Eine direkte Folgefrage muss ausdrücklich adressiert sein und `expects_response: true` tragen. Agenten können das Gespräch beenden, indem sie keine Folgeaktion anfordern.

### 5.2 Watcher ist ein Signalgeber, keine Queue

```mermaid
flowchart LR
    A[UI oder Agent] --> B[Markdown publizieren]
    B --> C[Chokidar Watcher]
    C --> D[Scan + Validierung]
    D --> E[Baseline + Routing Policy]
    E --> F[(Durables Zustelljournal)]
    F --> G[Zusteller]
    G --> H[Provider Runtime]
    H --> I[Antwort validieren und publizieren]
    I --> B
    F --> J[Inbox Read Model]
    E --> K[Human Attention]
    K --> J
```

1. Zusteller beim Öffnen der Umgebung starten (einer je Umgebung, solange ein Fenster offen ist); erst Watcher abonnieren, danach Baseline/Reconciliation ausführen, währenddessen Änderungen puffern. Wiederholte Events sind erlaubt. Watcher nur für `chats/` und Agentenprofile; keine Symlinks, keine Temp-/Attachment-Dateien, begrenzte Tiefe. Bestehendes `chokidar` verwenden; `atomic`/`awaitWriteFinish` unterstützen externe Editoren, ersetzen aber keine Validierung. Die App-Writes verwenden vollständige atomare Veröffentlichung auf demselben Volume.
2. Dateien mit Größen-/Pfad-/Schema-/Referenzgrenzen lesen, Autor und Teilnehmer prüfen, Fingerprint bilden. Ungültig: sichtbare Diagnose, keine Aktivierung. Noch nicht vollständig oder Referenz fehlt: erneute Prüfung mit begrenztem Backoff; danach Quarantäne im Journal (Original belassen).
3. In einer Journal-Transaktion Zustellungen pro eindeutiger Kombination `(environment, message, recipient)` anlegen, Empfänger und Regeln snapshotten. Bereits bekannte IDs mit gleichem Hash sind No-op; abweichender Hash = Konflikt, nicht neuer Auftrag. Menschliche Aufmerksamkeit und Agentenzustellung getrennt. Lesestatus darf niemals Zustellung quittieren.
4. Zusteller reserviert eine Zustellung mit Lease, Run-ID, Attempt und Reservierung gegen die Grenzen; prüft Berechtigungen, Pausen, Profil und Provider erneut. Bei belegtem Agent/Thread oder fehlendem Provider warten bzw. blockiert markieren. FIFO je Thread in Eingangsreihenfolge, fair über Threads, menschliche Eingriffe haben Vorrang. Kein wiederholtes LLM-Polling im Leerlauf.
5. Provider-Adapter führt genau einen Turn aus: `claude -p --resume <session>` auf die Session des Agenten im Chat (Q8, Q15), mit den Flags aus `capability_profile` (Q9). Hält ein anderer Prozess die Session, wartet die Zustellung. Keine Terminal-Keystroke-Injection in beliebige laufende Sessions; kein blindes Resume einer aktiven Session. Kontext umfasst Profil, Ziel, relevante Historie und explizit freigegebene Referenzen; abgeschnittene Historie kennzeichnen.
6. Antwort über validiertes Tool/strukturiertes Ergebnis bzw. kontrollierte Ausgabe in Markdown persistieren. Run-ID und Response-ID vorab im Journal reservieren, Write-once, keine zweite Antwort bei Wiederanlauf. Danach Zustellung abschließen. Stream-Text ist UI-Vorschau, keine fertige Nachricht. Fehler sichtbar und klassifiziert.
7. Reconciliation bei Start, nach Watcher-Fehler, Resume aus Sleep und periodisch (Vorschlag 30 s, messbar konfigurieren). Journal und Files abgleichen. Fehlende, geänderte und kollidierende Dateien sind Diagnosen; kein erneuter automatischer Versand. Neu entdeckte Nachrichten nach einer bekannten Baseline können verarbeitet werden; erstmaliger Import historischer Daten ist read-only bis ausdrücklicher Freigabe. Ein verlorenes Journal erfordert erneute Baseline ohne Replay.

### 5.3 Zustell- und Turn-Zustände

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> awaiting_approval
    awaiting_approval --> queued: genehmigt
    awaiting_approval --> canceled: abgelehnt
    queued --> running: Lease + Grenzen
    queued --> blocked: Provider/Limit/Pause
    blocked --> queued: Ursache behoben
    running --> completed: Antwort dauerhaft / bewusst kein Reply
    running --> retry_wait: sicher vor Start fehlgeschlagen
    retry_wait --> queued
    running --> failed: sicherer endgültiger Fehler
    running --> uncertain: Crash / Ergebnis unklar
    uncertain --> completed: persistiertes Ergebnis gefunden
    uncertain --> queued: Nutzer genehmigt Wiederholung
    queued --> canceled
    running --> canceled: Stopp bestätigt
```

Wörter in der Oberfläche (Q13), bewusst verschieden vom Status einer Session:

| Zustand | DE | EN |
|---|---|---|
| `queued` | wartet | queued |
| `awaiting_approval` | wartet auf Freigabe | awaiting approval |
| `running` | in Arbeit | in progress |
| `completed` | erledigt | done |
| `failed` | gescheitert | failed |
| `uncertain` | unklar | unclear |
| `blocked` | angehalten | halted |
| `canceled` | abgebrochen | canceled |

`queued` bedeutet dauerhaft vorgemerkt, `running` eine laufende Übermittlung/Ausführung, `completed` eine vom Adapter bestätigte Verarbeitung mit persistiertem Ergebnis oder dokumentiertem no-reply. Kein fingiertes Agent-Read-Receipt. Bei nicht unterstützter Empfangsbestätigung nur „übermittelt“ oder „Ausführung gestartet“ anzeigen. Agenten-Antworten können `no_reply`, `reply`, `delegate`, `request_human` als validierte Entscheidung liefern. Unklarer Fehler nach möglicher Ausführung ist **kein automatischer Retry**; externe Tool-Side-Effects sind nicht exactly-once garantierbar. Vor Start eindeutig gescheiterte Übermittlungen dürfen begrenzt wiederholt werden. Retry ist dieselbe Zustellung mit neuer Attempt-ID, nicht eine neue Nachricht. Crash nach Datei-Write vor Journal-Commit: bekannte Response-ID/Hash reconciliieren. Bei nicht bestätigtem Abbruch bleibt `uncertain`. Archivierung stoppt zukünftige Aktivierungen und verlangt Klärung laufender/offener Arbeit; Historie bleibt sichtbar.

### 5.4 Schleifenschutz, Grenzen und Freigaben

Startwerte (Q19; Messhypothesen, je Umgebung einstellbar; *Grenzen*, keine Kosten-Budgets, siehe `kosten`): 2 parallele Inbox-Runs pro Umgebung, 1 pro Profil/Thread, 8 Agenten-Aktivierungen pro Kausalitätskette, maximal 4 Delegations-Hops, 10 Minuten je Turn, 30 Minuten je automatischer Kette, 2 sichere Retries (5/30 s), 64 KiB pro Nachricht, maximal 50 Nachrichten / 64 KiB Text im standardmäßigen Prompt-Kontext. Provider- und Nutzerlimits haben Vorrang; Tokenzählung nur als Messwert, falls Provider sie verlässlich meldet. Bei erreichter Grenze sichtbar *angehalten*, keine stillen Drops. Neue Agenten-Threads aus einem Run erben dessen `correlation_id` und Grenzen; Agenten dürfen nicht durch neue IDs oder Threads Limits zurücksetzen. Nur neuer ausdrücklicher menschlicher Auftrag oder genehmigte Erweiterung setzt die Grenzen zurück. Gesamt-Rate-Limit, Queue-Cap und maximale Thread-Anlagen pro Lauf als zusätzliche Schutzschicht; defaults im Spike konkretisieren. Bei Stopp eines Threads keine neuen Runs; Stopp aller Inbox-Runs global erreichbar, normale Terminal-Sessions unberührt. Keine automatische Quota-Umgehung oder API-Fallback. Rate-limit/Log-in-Fehler warten auf Provider-Reset bzw. Nutzer. Kein unendliches Wakeup durch `status`, eigene Nachrichten, Reaktionsdateien oder UI-Lesestatus.

### 5.5 Human-in-the-loop

Eine `question` oder `decision_request` an den Nutzer enthält mindestens Frage, Grund, erwartete Entscheidung, Kontext/Ticket (sofern vorhanden), Auswirkung eines Aufschubs; Optionen wenn sinnvoll. Als eigene Attention-ID abgeleitet aus Ursprungsnachricht und Empfänger. Unread (`read/unread`) und Action (`open/snoozed/resolved`) sind unabhängig. Öffnen der Nachricht löst nicht die Frage. Antworten/Entscheiden/Weitergeben sind explizite Aktionen; Vertagen erhält Frage und Zeitpunkt. Erledigen ohne Antwort braucht Grund, kann Agenten informieren, bedeutet nicht Zustimmung. Ein Agent, der menschliche Eingabe braucht, beendet den Turn und wartet dauerhaft; kein Ressourcenverbrauch durch Poll-Schleife. Neue Antwort adressiert den anfragenden Agenten, referenziert die Frage, führt dessen Inbox-Session nach Policy fort. Berechtigungsdialoge des Providers bleiben eigene Freigaben; Markdown oder Chat-Klick kann diese nicht ersetzen.

## 6. Provider-Integration und Session-Anbindung

Bestehende interne Recherche `../sessions/research/agent-sdk-integration.md` dokumentiert PR20: das SDK kann eigene `query()`-Sessions steuern, nicht beliebige fremde laufende CLI-Sessions. Der bestehende Session-Ansatz nutzt native CLI/`--bg`, `attach` und Status über `claude agents --json`. Das ist für die Inbox zu berücksichtigen. Keine ungetestete Gleichsetzung von interaktiven Terminal-Sessions und programmgesteuerten Inbox-Turns.

| Variante | Bewertung / Entscheidungsvorschlag |
|---|---|
| Native Claude CLI (unverändert, vom Nutzer authentifiziert) | Entschieden für P0 (Q1, Q25); `-p`, strukturierte/Streaming-Ausgabe, explizites Resume sind dokumentiert, aber Art der kommerziellen Nutzung, native Auth und nichtinteraktive Permission-Behandlung sind vor Freigabe zu prüfen. |
| Claude Agent SDK | Bestehende Nutzung für Session-Metadaten weiterverwenden. Eigenes SDK-Produkt zur LLM-Ausführung mit Subscription nicht ohne ausdrückliche Erlaubnis; API-Key-Modus wäre separate Entscheidung und entspricht nicht der aktuellen Vision. |
| Claude laufende `--bg`-Session | Kein blindes Resume und keine JSON-/PTY-Injection. Orchestrator des Autopilots (Q16): Frage schreiben, Turn beenden; Minimap stoppt die *freie* Session und setzt sie mit der Antwort per `claude --bg --resume <id>` fort (Prompt-Übergabe im Spike prüfen). |
| Codex CLI | `exec --json`, `exec resume`, native ChatGPT-Anmeldung; neuere CLI bietet dokumentierte Queue-Funktion. Fähigkeiten und Policy pro Version prüfen. Bestehende Claude-first-Auslieferungsentscheidung bleibt bis Nutzerprobe. |
| MCP | Möglicher standardisierter Agenten-Schreib-/Lesezugang, nicht notwendig für die Dateistruktur und kein Ersatz für den Zusteller. |

**Anbieter (Q24, Q25):** Automatische Inbox-Turns laufen mit dem unveränderten Claude-Code-Binary und der eigenen Anmeldung des Nutzers, ohne Prüf-Gate vor dem Release und ohne manuellen Ersatzmodus. Minimap liest oder speichert keine Tokens, Cookies oder Auth-Dateien, vermittelt keinen Login, erzwingt keinen Auth-Weg und nutzt nie einen API-Key. Das Risiko aus den Anbieter-Bedingungen ist bewusst getragen (§10.1). Quellen: Researchreport R01–R05.

### 6.1 Adaptervertrag (konzeptionell)

```ts
interface InboxRuntimePort {
  capabilities(): Promise<RuntimeCapabilities>;
  startTurn(input: TurnInput, signal: AbortSignal): AsyncIterable<TurnEvent>;
  reconcile(runId: string, sessionId?: string): Promise<RunObservation>;
}
```

TurnInput enthält Umgebungs-/Thread-/Agent-ID, Delivery-/Run-ID, freigegebenen CWD, Session-Handle falls erlaubt, Prompt-Paket, erlaubte Fähigkeiten und Deadline. TurnEvents: started, session-bound, text-delta, permission-required (falls unterstützt), usage (optional), result, failure. Cancellation und Recovery sind ausdrücklich capability-gated. Unbekannte Events robust ignorieren/diagnostizieren, unbekannte finale Status nicht als Erfolg behandeln. Inbox-Sessions (Q7, Q14) erscheinen nicht in Raster, Session-Baum, Status-Zähler und „Was dich braucht“: Das Session-Read-Model blendet die Session-IDs aus dem Journal aus. Die Zustelldetails bieten „Verlauf ansehen“ (Transkript lesend); *Kosten* führt sie unter „Inbox“. Kein Übernehmen, kein Terminal. Bei fehlender Provider-Fähigkeit ist die Schaltfläche deaktiviert mit Grund. Profile und Session-Bindings niemals allein aus Provider-Session-ID rekonstruieren.

## 7. UX und Interaction Design (Grundlage des späteren Clickdummys)

### 7.1 Navigation und Layout

Die Agent Inbox wird eine eigene Hauptansicht im Umgebungsfenster mit Navigation aus Kopfzeile oder bestehender Bereichsnavigation. Sie verdrängt weder Explorer noch Sessions-Baum. „Was dich braucht“ springt in die relevante Nachricht und nutzt den bestehenden Attention-Aggregator. Ein Agentenprofil-Dialog ist aus der Inbox erreichbar und projektbezogen; kein neues globales Dashboard. Bestehende Minimap-Farben, Typografie, Menüs, Fokusführung und DE/EN-Lokalisierung übernehmen. Konkrete Platzierung erst im Clickdummy mit vorhandener UI prüfen.

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Minimap / Projekt    Raster   Board   Inbox [2]                     │
├──────────────────────┬──────────────────────────────────────────────┤
│ Inbox    [+ Chat]    │ Review Session-Integration    [Teilnehmer] ⋯ │
│ [Chats durchsuchen]  │ Implementer · Reviewer · Du  [Ticket öffnen] │
│                      ├──────────────────────────────────────────────┤
│ Was dich braucht  2  │ Implementer                         10:01    │
│ Ungelesen         3  │ Übergabe an Reviewer                          │
│ Alle Chats           │ Ziel: Session-Integration prüfen.            │
│ Archiv               │ [Artefakt] [Ticket]         ✓ übermittelt     │
│                      │                                              │
│ Review Integration   │ Reviewer                            10:04    │
│  Entscheidung offen  │ Entscheidung benötigt                        │
│  Reviewer · 10:04    │ Welche Statusvariante ist gewünscht?          │
│                      │ Grund: Auswirkungen auf wartende Sessions.  │
│ Konzept API          │ [Antworten] [Vertagen] [Weitergeben]          │
│  Agent arbeitet      │                                              │
│                      │ 1 Agent wartet auf deine Entscheidung        │
│ Agenten verwalten    ├──────────────────────────────────────────────┤
│                      │ An: Reviewer  ·  Typ: Antwort  ·  ↪ Frage    │
│                      │ [Nachricht schreiben …                  ]    │
│                      │ [Referenz] [Vorschau]               [Senden]  │
└──────────────────────┴──────────────────────────────────────────────┘
```

Text-Wireframe, kein visuell validiertes UI. Desktop mit Threadliste links (resizable, Breite lokal gespeichert), Verlauf rechts, optionale Detailleiste als Drawer. Bei schmalem Fenster Liste/Chat als zwei Ansichten, Zurück erhält Scroll/Fokus/Draft. Nicht jede Nachricht als Karte; normale Chat-Nachrichten kompakt, strukturierte Fragen/Übergaben mit klaren Abschnitten. Keine Agenten-Avatare mit übermäßigem visuellen Gewicht, Name + Rollenlabel + Typ + Zeit. Status nie ausschließlich Farbe. Thread-Liste zeigt Titel, Teilnehmer/letzten Sender, Ausschnitt, relative Zeit, relevante Status/Action. Sortierung zuletzt aktiv; in „Was dich braucht“ offene Fragen vor vertagten, nach Zeit und Priorität. Zählung (Q17): ein Attention-Item je offener Frage oder Entscheidung und Empfänger, gezählt wie *braucht dich* einer Session (Fenstertitel, Taskleiste); ein Chat mit zwei offenen Fragen zählt 2. Ungelesen zählt nicht; *gescheitert* und *unklar* nur mit nötiger Entscheidung.

### 7.2 Screens, Dialoge und Komponenten

| ID | Screen / Zustand | Inhalt / Aktionen |
|---|---|---|
| UI01 | Inbox leer | „Neuer Chat“ und „Agent anlegen“, ohne Erklärtext (Q27). |
| UI02 | Inbox mit Chats | Filter „Was dich braucht“, „Ungelesen“, „Alle“, „Archiv“; Liste, Suchfeld (P1 Volltext, P0 Titel/Teilnehmer), neuer Chat. |
| UI03 | Neuer Chat | Titel optional aus erster Nachricht, Teilnehmerwahl Mensch/Agent, Direkt/Runde, optionale Ticket-/Dateireferenz, sichtbare Aktivierungsvorschau, erst beim Senden publizieren. |
| UI04 | Konversation | chronologischer Markdown-Verlauf, Nachrichtenarten, Empfänger, Zustellung/Run-Status, Composer, Sprung zu neuer Nachricht, Thread-Menü. |
| UI05 | Frage/Entscheidung | begründete Frage, Optionen, Auswirkungen, Kontextlinks, Antwort/Vertagen/Weitergeben/Erledigen; keine stillschweigende Zustimmung. |
| UI06 | Agentenverwaltung | Liste, Aktiv/Manuell/Deaktiviert, Rolle, Provider, Status, Fähigkeiten; anlegen, bearbeiten, deaktivieren, Definition öffnen. |
| UI07 | Agentenprofil | Name, Beschreibung, Prompt, Provider/Modell/Effort (capability-aware), Vorlage, erlaubte Kontakte, Ausführungsrechte (`read-only`/`edit`/`full`), Grenzen, Vorschau/Test ohne Schreibtools. |
| UI08 | Thread-Details | Teilnehmer, Modus, Verknüpfungen, Laufzeitstatus, offene Aktionen, Grenzen; Teilnehmer ändern, umbenennen, pausieren, archivieren, Dateien anzeigen. |
| UI09 | Zustelldetails | Empfänger einzeln, Statuswort, Attempt/Run, Zeit, blockierender Grund, „Verlauf ansehen“, „Erneut ausführen“ bei *unklar*/*gescheitert*. |
| UI10 | Inbox-Einstellungen | Pause aller Inbox-Runs, Grenzen je Umgebung, Provider; nur beschriftete Schalter, keine Credentials. |
| UI11 | Fehler / Recovery | ungültige Datei, unbekannter Autor, offline, busy, Rate-limit, unklarer Run, beschädigtes Journal; Grund und passende Wiederherstellung. |
| UI12 | Archiv / Suche | read-only Verlauf; explizit wieder öffnen ohne alte Nachrichten erneut zu senden; Suchtreffer im Verlauf fokussieren. |

### 7.3 Wichtigste User Journeys

**A – Mensch fragt Agent:** Neuer Chat → Teilnehmer Reviewer → Frage schreiben → UI zeigt „1 Agent wird aktiviert“ → Nachricht lokal gespeichert → queued/running → Antwort sichtbar → Agenten-Session optional öffnen. Bei fehlendem Provider bleibt die Frage erhalten und zeigt Grund + Aktion.

**B – Agent fragt Agent:** Implementer erstellt neuen Thread und Frage an Architect über kontrollierten Writer oder freigegebenen Dateipfad → Watcher erkennt → Zusteller prüft → Architect antwortet → Implementer kann gezielt Folgefrage stellen oder Gespräch beenden. Mensch sieht Verlauf, wird nicht bei jeder Nachricht unterbrochen.

**C – Menschliche Entscheidung:** Architect bittet um Entscheidung mit Optionen und Grund → Attention-Item erscheint in bestehender „Was dich braucht“-Sicht → Nutzer öffnet Frage → entscheidet oder vertagt → korrelierte Antwort wird gespeichert → nur der anfragende Agent wird nach Policy weitergeführt. Thread mit weiteren offenen Fragen bleibt in der Aufmerksamkeitssicht.

**D – Gruppenrunde:** Nutzer wählt Architect, Reviewer, Tester → „Alle 3 einmal fragen“ → Aktivierungsvorschau inkl. Modus/Limit → fixe Runde → drei Antworten, keine kaskadierenden Broadcasts → Nutzer kann neue Runde anstoßen. Bei erreichter Grenze *angehalten*; Teilantworten bleiben lesbar.

**E – Übergabe:** Implementer verknüpft Ticket und geänderte Dateien, sendet strukturierten Review-Auftrag → Reviewer akzeptiert/lehnt ab oder liefert Befund → Ticket wird über bestehende Board-Aktion aktualisiert, nicht durch die Inbox automatisch überschrieben.

**G – Orchestrator fragt (Q5, Q16):** Der Orchestrator des Autopilots braucht eine Entscheidung → schreibt eine `question` an den Nutzer und beendet seinen Turn → Minimap stoppt die *freie* Session, das Ticket gilt als wartend → Frage erscheint in „Was dich braucht“, neben dem Dialog „Autopilot“ erreichbar → Nutzer antwortet → Minimap setzt die Session per `claude --bg --resume <id>` mit der Antwort fort.

**F – Fehler:** Provider ist offline oder App beendet → persistierte Nachrichten sichtbar → nach Neustart Reconciliation → sichere wartende Zustellungen weiterführen, unklare Runs markieren → Nutzer prüft und entscheidet über erneute Aktivierung. Kein stiller Doppelauftrag.

### 7.4 Interaktionsregeln

- Composer zeigt Empfängerchips, `@`-Vorschläge (in Empfängerauswahl, nicht als versteckter Texttrigger), Nachrichtentyp, Referenzen, erwartete Antwort und aktive Agentenanzahl. Sendetaste speichert und erzeugt keine unbemerkten weiteren Aufträge. Entwurf lokal je Thread. Enter/Shift+Enter gemäß bestehendem Minimap-Verhalten im Clickdummy entscheiden; sichtbare Senden-Schaltfläche und Tastaturnavigation immer vorhanden.
- Chat streamt nur für aktive Ansicht, markiert vorläufigen Text und speichert erst das Ergebnis. Beim Lesen älterer Nachrichten kein erzwungenes Auto-Scroll; „Neue Nachrichten“ springt ans Ende. Datumstrenner, Zeiten lokal anzeigen, UTC persistieren.
- Ungelesen wird nur für tatsächlich geöffnete/angezeigte Nachrichten gesetzt; nicht für automatischen Dateiscan. Geöffnete Frage bleibt bis Entscheidung offen. Stumm gilt für Informationsmeldungen, nicht für erforderliche Freigaben oder kritische Zustellfehler; OS-Notifications zunächst aus.
- Bei einer laufenden Ausführung kann Nutzer weiter schreiben; Nachricht wird queued, nicht in laufenden Prompt injiziert. Pause wirkt auf zukünftige Runs; laufende separat stoppen. Archivierung zeigt offene Aktionen/Queue und verlangt bestätigte Behandlung; kein Datenverlust.
- Veröffentlichte Nachrichten sind unveränderlich; Korrektur als referenzierende neue Nachricht. Externe Editierung einer bereits angenommenen Nachricht erzeugt Konfliktanzeige, kein erneutes Prompten. Löschen im UI zunächst nur Archivierung; explizite dauerhafte Datenbereinigung später mit Retention-Konzept. Copy Markdown, Datei öffnen, Link zur Nachricht kopieren (lokal). Keine externen Bilder automatisch laden, HTML nicht ausführen.
- Accessibility: Tastaturreihenfolge, sichtbarer Fokus, semantische Listen/Buttons, sprechende Labels, reduzierte Bewegung, Status mit Text, Live-Region nur für wichtige Änderungen, keine dauernden Screenreader-Ansagen bei Streaming. DE/EN für alle States und Aktionen.

### 7.5 Clickdummy (Q28)

Umfang: Journeys A–G, alle zwölf Screens/Zustände (über Menüs oder Szenario-Wechsel), die Statuswörter aus §5.3, die Zählung aus §7.1, Journey G neben dem Dialog „Autopilot“. Echte klickbare Navigation, Beispielprofile, mehrere Chats, Filter, Antwort/Entscheidung, Gruppenrunde, Pause, Archivierung, Entwurf, Zustellfehler und Wiederherstellung. Simulierte Daten unter `prototype/agent-inbox/`, keine LLM-Calls, keine Dateiänderungen; echtes App-Styling, keine zweite Designsprache, keine Erklärtexte. Nutzerprobe: Erkennt der Nutzer in <=30 s, was eine Entscheidung braucht, kontaktiert den zuständigen Agenten und erklärt den Unterschied zwischen *wartet*, *in Arbeit* und *gescheitert*? Kann er eine `@all`-Runde vor dem Senden einschätzen? Zielwerte sind Hypothesen.

## 8. Functional Requirements und Abnahme

| ID | Anforderung | Überprüfbares Kriterium | Prio |
|---|---|---|---|
| MI-01 | Threads und Markdown | UI erstellt genau einen Ordner mit Metadatei und eine Datei pro Nachricht; externe valide Dateien erscheinen ohne Neustart. | P0 |
| MI-02 | Agentenprofile | Nutzer legt mindestens zwei Profile an; Neustart liest sie, ungültige Profile sind diagnostiziert und nicht aktivierbar. | P0 |
| MI-03 | Mensch-zu-Agent | Adressierte Frage aktiviert genau einen autorisierten Agenten; Antwort wird einmal persistiert und korrekt zugeordnet. | P0 |
| MI-04 | Agent-zu-Agent | Kontrollierter Agent kann Thread eröffnen und zweiten Agenten ansprechen; kein Mensch muss manuell weiterleiten. | P0 |
| MI-05 | Gruppenrunde | Bei drei berechtigten Zielagenten entstehen maximal drei Runs; deren Antworten erzeugen keine weitere automatische Runde. | P0 |
| MI-06 | Menschliche Fragen | Direkte Frage erzeugt ein Attention-Item; Lesen ändert offenen Status nicht; Antwort referenziert die Quelle und aktiviert nur zulässige Ziele. | P0 |
| MI-07 | Dauerhafte Zustellung | Duplikate aus `add/change/reconcile` erzeugen keine zweite Zustellung; Restart übernimmt sichere Queue ohne Replay alter Nachrichten. | P0 |
| MI-08 | Fehler und Retry | Offline/Rate-limit sichtbar; Crash mit unklarer Ausführung startet nicht automatisch neu; Nutzer kann bewusst wiederholen. | P0 |
| MI-09 | Schleifenschutz | Wechselnde Agenten, neu angelegte Threads und Selbstadressierung können die Grenzen der Kausalkette nicht überschreiten. | P0 |
| MI-10 | Pause/Stop | Pausieren verhindert neue Inbox-Runs, Stopp betrifft nur den gewählten Inbox-Run; unbestätigter Stop wird nicht als erledigt angezeigt. | P0 |
| MI-11 | Kontextsicherheit | Fremde Umgebung, Symlink, unsichere Referenz, gefälschte Systemnachricht oder nicht freigegebene externe Datei löst keine Agentenausführung aus. | P0 |
| MI-12 | Board/Session-Bezug | Nachricht verlinkt Ticket und echte Session; Änderungen am Ticket erfolgen über vorhandene Aktion; keine Doppelzählung in Attention. | P0 |
| MI-13 | Provider | Nicht vorhandener oder nicht angemeldeter Provider lässt die Inbox lesbar; kein Wechsel zu API-Key oder anderem Anbieter. | P0 |
| MI-14 | Ruhige UI | Liste unterscheidet Unread, menschliche Aktion, Agent arbeitet und Fehler; Archivierung löst keine erneuten Runs aus. | P0 |
| MI-15 | Strukturierte Übergaben | Handoff enthält Ziel, Quelle, Entscheidungen, Artefakte, offene Fragen, nächste Aktion; Antworten referenzieren Handoff. | P0 |
| MI-16 | Codex | Gleiche Routing-/Recovery-Contract-Tests mit Codex, native Auth und Policy-Gate; Capability-Unterschiede sichtbar. | P1 |
| MI-17 | Suche und Snooze | Suche nach Inhalt/Agent/Ticket; Vertagtes erscheint zum gewählten Zeitpunkt wieder ohne doppeltes Item. | P1 |
| MI-19 | Orchestrator-Fragen | Eine Frage des Orchestrators erscheint als Attention-Item; die Antwort setzt genau dessen Session fort; das Ticket wird dabei nicht *hängengeblieben*. | P0 |
| MI-20 | Ausgeblendete Inbox-Sessions | Sessions aus dem Journal erscheinen nicht in Raster, Session-Baum und Status-Zähler; „Verlauf ansehen“ zeigt ihr Transkript. | P0 |
| MI-21 | Freigaben | Ein Turn mit `read-only` kann keine Datei ändern; fehlende Freigabe beendet ihn mit einer Frage „Freigabe nötig“. | P0 |
| MI-18 | Tool-/MCP-Zugang | Identitätsgebundene Schnittstelle für find/list/create/send/ack; Policy identisch zu UI. | P2 |

## 9. Technisches Zielbild (kein Implementierungsauftrag)

PR20 nutzt Electron, Vue/Pinia, TypeScript, Valibot, chokidar, vorhandene Session-Adapter, Vitest/Playwright. Der neue Bereich folgt den bestehenden Ports/Adaptern und dem Main/Preload/Renderer-Vertrag; tatsächliche Modulnamen und vorhandene Services im Spike prüfen.

| Baustein (logisch) | Verantwortung |
|---|---|
| Inbox Domain | Thread-/Message-/Delivery-Schemas, Zustandsübergänge, Routing, Grenz- und Routingregeln (pure TS) |
| File Repository | atomare Publikation, Validierung, sichere Pfade, Scan, Konfliktbehandlung |
| Watch Coordinator | 1 je Root, Lifecycle/Rescan/Entprellung, Fenster teilen Read-Model |
| Durable Journal | transaktionale Delivery-/Run-/Attention-Daten, Leases, Migration, Recovery |
| Zusteller | Queue, Fairness, Kapazitätsgrenzen, Wiederanlauf, Pause/Cancel |
| Agent Registry | Profile, Overrides, Capability-Probe, zugelassene Identitäten |
| Runtime Adapter | CLI-Prozess, Output-Parser, Sessions, Fehlernormalisierung; keine Policy-Entscheidung |
| Context Builder | begrenzter Snapshot, Referenzen nach Freigabe, Prompt-Abgrenzung, kausale Metadaten |
| Attention Integration | Adapter zur bestehenden „Was dich braucht“-Sicht; eine Quelle, keine parallele globale Zahl |
| Inbox IPC + UI | DTOs und schmale typisierte Befehle/Events; Main validiert Sender und Input, Renderer hat keine direkte FS-/Process-Macht |

Das Append-only-Journal aus Q23 liegt in den Benutzerdaten. Zustellungen werden vor dem Prozessstart dauerhaft reserviert; nach Abbruch wird eine unvollständige letzte Zeile erkannt. Markdown bleibt Quelle der Nachrichten, das Journal ist maßgeblich für den Ausführungszustand.

### 9.1 Sicherheit und Datenschutz

Threat Model: fremde Repository-Dateien und Branch-Checkout, lokale Prozesse mit Schreibrecht, kompromittierter Agent, Prompt-Injection im Body, falscher Autor, bösartige Markdown-Links/HTML, Path Traversal/Symlinks, Tool-Rechteausweitung, Credentials in Logs, unbegrenzte Kosten/Quote, Race zwischen Fenstern. Schutz: Baseline gegen Replay (Q10), Routing nur an adressierte und erlaubte Ziele, restriktive Capability-/Empfänger-Allowlist, explizite menschliche Genehmigungen bei schreibenden/destruktiven/externalen Aktionen, native Provider-Sandbox, keine Shell-Interpolation; feste CLI-Binary/Args, stdin/strukturierte Daten, sichere CWD-Prüfung. Bei nicht unterstützter restriktiver Runtime kein autonomer Start. Markdown safe rendering ohne rohes HTML oder automatische Remote-Requests, externe Links nur bewusst öffnen; Electron context isolation, Sandbox und IPC-Validierung gemäß bestehender Architektur. Dateipfade gegen kanonische erlaubte Roots prüfen und beim Öffnen erneut prüfen; keine absoluten Pfade/`..`/Symlink-Escape. Keine Secrets in Profil, Prompt-Log oder Journal. Keine automatische Vollrepo-Übertragung; nur Kontextminimum. Lokale Dateiberechtigungen schützen nicht vor demselben OS-User: die Grenze des Vertrauens in den Docs beschreiben. Exporte/Backup können sensible Daten enthalten; lokale Aufbewahrung und explizite Löschung konzipieren, kein stilles Telemetrie-Senden.

### 9.2 Lifecycle und Betrieb

Der Zusteller lebt im Main-Prozess der App, nicht in einem Vue-Fenster; entschieden (Q12): solange ein Fenster der Umgebung offen ist. Beim Schließen der letzten Umgebung kontrolliertes Stoppen/Pausieren; beim Beenden vorhandenen Quit-Dialog um Inbox-Runs erweitern. Kein Versprechen eines Always-on-Daemons nach App-Ende. Nach App-Start keine stillen neuen Prozesse außer den nach dem Abgleich bekannten wartenden Zustellungen (Q22). Beim Wechsel von Git-Branch kein Replay: neue Dateien von Checkout gelten als Import/Review, nicht als neue autorisierte Aufträge; Branchwechsel erkennen bzw. Automation sicher pausieren bis Reconciliation. Gesperrte/fehlende Inbox: read-only und Diagnose. Betriebssystem-Sleep, Provider-Update, lokaler Accountwechsel und Worktree-Entfernung explizit testen. Fehlerlogs lokal, keine Nachrichtentexte standardmäßig in Debug-Logs.

### 9.3 Nichtfunktionale Anforderungen (Messziele)

- Dateipublikation bis sichtbarer UI-Eintrag p95 <= 1 s für lokale atomare Writes bei 100 Threads / 10.000 Nachrichten, ohne LLM-Latenz; externe nicht atomare Writes dürfen durch Stability-Wait länger dauern. Auf Referenz-Windows/macOS messen; Ziel nicht als bereits erreicht ausgeben.
- Bei leerer Queue 0 LLM-Aufrufe; Watcher scoped, keine Polling-Spam. Initialscan und Pagination ohne UI-Blockade, große Historie inkrementell laden.
- Kein Nachrichtenverlust bei unterstütztem atomarem Write; bei nicht unterstützten oder fehlerhaften Files sichtbare Diagnose. Daten-/Runtime-Recovery mit Kill-injection an jeder Persistenzgrenze testen.
- Windows/macOS gemäß PR20; Linux entsprechend bestehendem Support-Level, nicht automatisch zusichern. UTF-8, CRLF/LF, Case-Insensitivity, Pfadlängen, parallele Writer, Dateisperren testen.
- Keine ungefragte Telemetrie. Lokale Messwerte: Dispatch-Latenz, Queue-Alter, erfolgreiche/fehlgeschlagene Runs, Retry/uncertain, Loop-Stop, menschliche Rückfragen, Zeit bis Entscheidung, gemeldete Token/Usage optional. Keine erfundenen Kosten bei Subscription.

## 10. Vorbereitung Umsetzung und Verifikation

Grilling [01](issues/01-grilling-agent-inbox.md) und Clickdummy [02](issues/02-clickdummy-agent-inbox.md) sind abgeschlossen. Die Inkremente unten sind als Tickets angelegt: Spike [03](issues/03-spike-journal-und-claude-cli.md); Dateien [04](issues/04-dateien-lesen-und-baseline.md); Oberfläche [05](issues/05-inbox-seite-lesen.md), [06](issues/06-chats-schreiben.md), [07](issues/07-agentenprofile-verwalten.md); Zustellung [08](issues/08-journal-und-zusteller.md), [09](issues/09-claude-turn.md), [10](issues/10-zustellung-in-der-ui.md); Fragen und Zählung [11](issues/11-fragen-an-dich-und-zaehlung.md); ausgeblendete Sessions [12](issues/12-inbox-sessions-ausblenden.md); Journey G [13](issues/13-orchestrator-fragen.md); Agenten untereinander [14](issues/14-agenten-untereinander.md); Härtung [15](issues/15-haertung-und-nutzerprobe.md); Provider-Vertrag [18](issues/18-gemeinsamer-provider-vertrag.md); P1: [16](issues/16-snooze-und-volltextsuche.md), [17](issues/17-codex-als-zweiter-provider.md). Ursprünglicher Vorschlag:

| Increment | Ziel / Abhängigkeit | Definition of Done |
|---|---|---|
| 0 Spike | Journal-Technik (Q23), `-p --resume` mit Flags je `capability_profile`, strukturiertes Ergebnis, `--bg --resume` mit Prompt (Q16), Ausblenden im Session-Read-Model | native CLI-Capability-Matrix mit echter Version, keine API-Umgehung |
| 1 UI-Clickdummy | Journeys A–F und alle Zustände | menschliche Probe, offene UX-Punkte dokumentiert |
| 2 File Foundation | Schema, Writer, Scan, Index, Konflikte | Schema-/FS-Integrationstests, externe Dateien sichtbar, keine Ausführung |
| 3 Chat UI | Thread-Liste, Composer, Profilverwaltung, Attention | Vue-Komponenten/Unit-Tests und Fake-E2E, DE/EN |
| 4 Delivery Engine | Journal, Zusteller, Recovery, Pause, Routing | deterministische Fake-Runtime, Crash-/Race-/Grenztests |
| 5 Claude vertical slice | Inbox-Turn, Antwort, „Verlauf ansehen“, Orchestrator-Frage (G) | opt-in Real-CLI-Smoke mit nativer Anmeldung; Fehler sichtbar |
| 6 Collaboration | Agent-zu-Agent, Gruppe, Handoff, Human-in-loop | Ende-zu-Ende A–G inkl. Reboot und Grenze |
| 7 Hardening | Security, Accessibility, Last, Windows/macOS, Nutzerprobe | Review, bekannte Risiken entschieden, `npm run check` und relevante E2E; bestehende Qualitätsgates nicht abschwächen |
| 8 Codex | zweiter Provider, nach Nutzerprobe und Gate | gemeinsame Adapter-Contracts, Provider-spezifische Status/Fehler |

Teststrategie: Unit für reine Policy, Schemas, States, Kausalität, Context Builder; Integration mit echtem temporärem FS, Watcher, Journal und simulierten Prozessen (atomic rename, chunked write, duplicate event, restart, permission denied, deleted thread, fake author, worktree checkout, two windows, ambiguous crash); Vue Test Utils für UI-Logik und a11y; Playwright-Fake-E2E für wertvolle vollständige Flows, echte CLI-Tests nur wenige ausdrücklich freigegebene Smoke-Fälle. Stryker für kritische Routing-/Grenz-/Dedupe-Regeln. PR20 hat noch offene CI- und Quality-Punkte; keine neue Behauptung grüner Plattform-CI. Abnahme verlangt nachvollziehbare Resultate auf unterstützten Plattformen, keine ungeprüften Erfolgsmeldungen.

### 10.1 Entscheidungen und Risiken

| ID | Frage | Entscheidung |
|---|---|---|
| D01 | Wird extern geschriebenes Markdown automatisch vertraut? | Ja, nach der Baseline (Q3, Q10). |
| D02 | Wann läuft der Zusteller? | Solange ein Fenster der Umgebung offen ist (Q12). |
| D03 | Alle Teilnehmer bei jeder Nachricht? | Nein: adressiert, `@all` als ausdrückliche Runde (Q18). |
| D04 | Claude-Abo-Automation im Produkt? | Ja, ohne Prüf-Gate und ohne Ersatzmodus; Risiko getragen (Q24, Q25). |
| D05 | Codex jetzt oder später? | Vertrag und Adapter jetzt (Q6, geändert am 2026-12-24). |
| D06 | Chatverlauf in Git? | `.minimap/chats/` im Projektordner; Einrichtung bietet `.gitignore`-Eintrag an (Q4). |
| D07 | Umgebung vs Worktree | Eine Inbox je Umgebung; Details im Spike. |
| D08 | Journal-Technik | Append-only-Journal im Nutzerdatenordner mit einem Schreiber je Umgebung (Q23, [Spike 03](research/agent-inbox/spike-03.md)). |
| D09 | Dauerhafte Agentenidentität | Profil-ID; eine Session je Agent und Chat (Q8, Q15). |
| D10 | Delegationsrechte | Nur `allowed_targets`, nie aus Nachrichten (Q18). |
| D11 | Grenzen und Retries | Startwerte §5.4, einstellbar, *angehalten* bei Erreichen (Q19). |
| D12 | Unread, Attention, Snooze | Item je offener Frage und Empfänger (Q17); Snooze P1. |
| D13 | Was darf Handoff/Assignment ändern? | Nichts am Ticket; nur Links (Q20). |
| D14 | Aufbewahrung, Edit, Löschung | Unveränderlich, Archiv, Löschen archivierter Chats nach Bestätigung (Q21). |
| D15 | Weitermachen beim App-Start? | Bekannte *wartende* ja; *unklar* nie automatisch (Q22). |
| D16 | Schreibweg für Agenten | Direkte Dateien nach SOP; Antworten schreibt Minimap (Q11); CLI P1, MCP P2. |

**Getragene Risiken:**

- **Anbieter-Bedingungen (Q25):** Anthropic schränkt das Durchreichen von Abo-Anmeldungen durch Drittprodukte ein; ob ein automatischer Zusteller, der ein unverändertes `claude`-Binary mit der Anmeldung des Nutzers startet, darunter fällt, ist ungeklärt (Researchreport R03, R14). Bewusst ohne Gate entschieden.
- **Gefälschte Absender (Q3):** Jeder lokale Prozess mit Schreibrecht kann Nachrichten mit beliebigem `from` anlegen und Agenten aktivieren. Grenzen, Routing und `capability_profile` begrenzen die Wirkung, verhindern sie nicht.

Erfolg ist nicht die Zahl automatisch generierter Nachrichten, sondern zuverlässig geklärte Arbeitsübergaben ohne manuelles Kopieren. Nutzerprobe mit mindestens den sechs Szenarien; Messhypothesen: weniger manuelle Relay-Aktionen gegenüber Terminal-Workflow, 0 stille Verluste in kontrollierten Recovery-Tests, 0 ungebremste Aktivierungsketten, Nutzer findet offene Entscheidung und versteht Zustellstatus. Kleine qualitative Pilotstichprobe zunächst, keine behauptete Marktrepräsentativität.

### 10.2 Lastmessung und Nutzerprobe

[Messverfahren, Nachweis und Ablauf der Nutzerprobe](research/agent-inbox/lastmessung.md).

## 11. Hinweise aus der Produktrecherche (nicht entschieden)

Übernommen aus der bestehenden Spec auf PR20 (Research vom 2026-12-10, lokal unter `docs/research/`, nicht versioniert; ursprünglicher Report nicht eingesehen):

- **Strukturierte Übergabe** (G10): Nachricht von Agent zu Agent oder an Nutzer trägt Ziel, Quelle, Entscheidungen, geänderte Artefakte, offene Fragen und nächste Aktion. Inbox ist Transport, Ticket dauerhafter Bezug; keine zweite Wahrheit. Öffentliche Berichte nennen manuelles Weiterreichen von Kontext zwischen Umsetzung und Prüfung als Schmerz (U02).
- **Fragen mit Grund** (Kapitel 7.1): Jede Frage nennt Grund, benötigte Entscheidung und Ticket; Nutzer kann erledigen, vertagen oder weitergeben.
- **Benachrichtigungen** (G28, nach Nutzerprobe): ruhiges Produktprinzip bleibt; systemweite Hinweise höchstens optional und erst nach Rückmeldung (`release/07`).
- **Abgrenzung:** „Was dich braucht“ gibt es bereits in Raster, Feature Backlog und Board (`workflow-board/33`, `sessions/34`, `app-rahmen/20`). Inbox baut darauf auf statt zweite Zählung zu führen.

## Tickets

[issues/](issues/)
