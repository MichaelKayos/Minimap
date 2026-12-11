---
title: "Message Inbox"
description: "Persistente, dateibasierte Chats für Menschen und Agenten mit gezielter Aktivierung, Delegation und Rückfragen."
epic: "agentic-development"
---

# Message Inbox

**Konzeptentwurf für Grilling und UI-Clickdummy · 2026-12-11**

Basis: [PR20](https://github.com/MichaelKayos/Minimap/pull/20), Head `13bea40cf357e1a535f6ec7ba9003cbb80554fce`. Dieses Papier beschreibt Vorschläge, keine bereits beschlossenen Implementierungsdetails. Quellen und Herleitung: [Researchreport](research/message-inbox/research-report.md). Bestehende Research-Hinweise vom 10.12. sind unten erhalten. Noch keine Umsetzungstickets und kein Clickdummy; das Grilling läuft über [01](issues/01-grilling-message-inbox.md).

## 1. Vision und Problem

Minimap erhält einen lokalen, persistenten Kommunikationsraum für menschliche und agentische Mitarbeitende. Ein Agent kann einem anderen Agenten eine Frage stellen, einen Auftrag erteilen, eine Übergabe hinterlassen, eine Entscheidung anfragen oder einen Menschen informieren. Der Mensch kann Chats eröffnen, mit einzelnen oder mehreren Agenten sprechen und jederzeit eingreifen. Nachrichten bleiben lesbare Markdown-Dateien mit Frontmatter; ein Thread ist ein Ordner unter `.minimap/chats/`. Agenten können unabhängig vom UI neue Threads und Nachrichten als Dateien veröffentlichen. Ein lokaler Worker erkennt Nachrichten, prüft Adressierung und Regeln, stellt sie zu und aktiviert gegebenenfalls die zugeordneten LLM-Ausführungen. Der UI-Zugriff ist chatartig, die technische Grundlage asynchron.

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
7. Eine Nachricht ist Dateninhalt, keine Autorisierung. Rollen, Empfänger, Toolrechte, Budgets und Freigaben werden durch Minimap außerhalb des Modellprompts kontrolliert.

### 2.1 Vorgeschlagene Lieferstufen

| Stufe | Inhalt | Nicht enthalten |
|---|---|---|
| P0 / Foundation | Dateivertrag, Thread-Liste, Chat, Schreiben/Lesen, Agentenprofile, Watcher + dauerhaftes Zustelljournal, direkte Adressierung, menschliche Fragen, manuelle Aktivierung, Fehlerbehandlung | autonome Gruppenrunden, Codex-Adapter |
| P0 / Inbox MVP | Claude-Adapter nach Provider-Gate, Agent-zu-Agent-Chat, automatisch begrenzte Aktivierung, sichere Gruppen-Broadcast-Runde, Pause/Stop, Wiederanlauf, Ticket-/Session-Links, Integration „Was dich braucht“ | Provider-Wechsel im laufenden Turn, organisationsübergreifende Chats |
| P1 | Codex-Adapter nach Gate, strukturierte Übergaben/Delegationen vertiefen, Suche, Snooze, Gruppen-Vorlagen, optional lokale OS-Benachrichtigungen nach Nutzerprobe | beliebige Multi-Machine-Ausführung |
| P2 | Optionales MCP-Gateway für Agenten, kontrollierte dynamische Sprecherwahl, genehmigte Remote-Ausführung/Sync, Dateireservierung als eigenes Konzept | automatische Zugriffe auf fremde Workspaces |

Der volle vom Nutzer beschriebene Zielumfang umfasst Claude und Codex. Die Staffelung ist eine Empfehlung zur Minimierung des Risikos, keine Änderung der Zielvision. Ein reines Chat-UI ohne Agent-zu-Agent-Kommunikation wäre kein fertiges Inbox-MVP.

## 3. Informationsarchitektur und Domänenmodell

| Objekt | Identität und Beziehungen |
|---|---|
| Workspace | Stabile lokale Workspace-ID und kanonischer Chat-Root; eine Inbox pro bewusst gewähltem Projektkontext |
| Principal | `human:<id>` oder `agent:<id>`; Systemereignisse haben reservierten Systemautor |
| AgentProfile | Stabile Agent-ID, Rolle, Beschreibung, Runtime-Anbindung, erlaubte Empfänger, Aktivierungsmodus, Permissions, Limits |
| Thread | UUID, Titel, Teilnehmer, Ersteller, Kontextlinks, Gesprächsmodus, Lebenszyklus |
| Message | UUID, Thread-ID, Autor, Empfänger, Typ, UTC-Zeit, Markdown, Bezug auf Vorgängernachricht, Kausalitäts-ID |
| Delivery | Eindeutig pro Workspace + Message + Empfänger; Zustellstatus unabhängig vom Unread-Status |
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
<workspace>/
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
    message-inbox/
      spec.md
      research/message-inbox/research-report.md
      issues/
```

- Ein Thread = genau ein Ordner. Nachrichten liegen direkt darin; kein Transcript-Monolith und keine duplizierten Inbox/Outbox-Kopien. `thread.md` ist die Metadatei, keine Nachricht.
- UUID v4 oder v7 (Entscheidung im technischen Spike; Beispiele v4); Verzeichnis und `id` müssen übereinstimmen. UTC ISO-8601 für Erstellzeit. Reihenfolge nach validierter Erstellzeit + UUID als Tie-Breaker; Kausalität wird separat über `reply_to`/`correlation_id` ausgedrückt. Eine spät importierte Nachricht wird korrekt einsortiert, nicht umdatiert.
- UTF-8, YAML-Frontmatter und Markdown; typisierte Validierung mit bereits vorhandenem Valibot, vorhandene Frontmatter-Parser zunächst auf Eignung prüfen. Unbekannte Schema-Version: read-only/diagnostizieren statt ausführen. Unbekannte optional erweiterbare Felder ignorieren, nicht interpretieren.
- In Electron userData je Workspace: dauerhaftes Zustelljournal, Lesestatus, Snooze, Laufzeit-Limits, Run-Verweise, Drafts, Trust-/Aktivierungszustand. Index separat und wiederaufbaubar. **Zustelljournal nicht wegwerfen**: bei Verlust niemals historische Nachrichten automatisch erneut dispatchen.
- Standardvorschlag: `.minimap/chats/` und lokale Profil-Overrides nicht versionieren, weil Chatverläufe Quelltext, interne Entscheidungen und sensible Daten enthalten können. Vor Freigabe Gitignore und bestehende Repo-Konfiguration prüfen. Geteilte Profilvorlagen bewusst versionierbar, ohne Credentials. Kein automatischer Commit. Export/Teilen ausdrücklich.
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

`activation`: `manual`, `addressed`, `disabled`. Effektiv ist immer die restriktivste Kombination aus Workspace, Thread, Agent und Runtime. Profile sind deklarativ; kein Shell-Kommando, kein CLI-Pfad, keine freien Argumente, keine Secrets. Modell und Effort nur aus ermittelten Provider-Capabilities. Optionale Bindung an bestehende Session-Vorlage; Profil beschreibt Zuständigkeit/Kommunikationsregeln, Vorlage den Startkontext. Rollenprompt ist keine Sicherheitsgrenze. Aktive Runs verwenden einen Snapshot der genehmigten Einstellungen; Profiländerungen gelten erst für spätere Runs, widerrufene Rechte stoppen/pausieren sofort nach Policy.

### 4.6 Veröffentlichung durch externe Agenten

Das Projekt stellt eine kurze Inbox-SOP (z. B. in `docs/agents/` referenziert aus der Agenten-Datei; Minimap selbst hat nur `CLAUDE.md`, eingerichtete Projekte `AGENTS.md` über die Einrichtung in `src/shared/setup/content/`) und Beispiele bereit: Teilnehmer ermitteln, Thread anlegen, Nachricht vorbereiten, in temporärer Datei neben dem Ziel schreiben, nach vollständigem Schreiben atomar und ohne Überschreiben veröffentlichen. Für neue Threads erst `thread.md` valide publizieren. Temporäre Dateien werden ignoriert. Bevorzugt stellt Minimap einen kleinen lokal autorisierten Schreibweg bereit, später optional MCP. UI und kontrollierte Runner verwenden denselben Service. Direkte Datei-Schreiber bleiben unterstützt, aber eine YAML-Autor-ID beweist keine Identität.

P0-Trust-Modell: vom Minimap-Service geschriebene Nachrichten sind lokal dem Schreibvorgang/Runner zugeordnet; externe Dateien werden zunächst als `extern/unverifiziert` angezeigt und erst durch Nutzerfreigabe zur Aktivierung zugelassen. Optional kann der Nutzer für einen bewusst vertrauten lokalen Workspace externe automatische Dispatches mit eingeschränkten Rechten erlauben (klarer Warnhinweis: alle lokalen Prozesse mit Schreibzugriff können Autor und Inhalt fälschen; kein Sicherheits-Sandbox-Ersatz). Für gesicherte autonome Agent-zu-Agent-Aktivierung erhält ein Minimap-Runner eine lokal gebundene, auf Agent/Thread/Capability beschränkte Sendefunktion oder erzeugt strukturierte Antwortdaten, die Minimap selbst schreibt. Kein Signaturschlüssel in Markdown. Später MCP mit identitätsgebundenen Credentials, nicht bloß einem `from`-Parameter. Importierte Historie und Checkout-Dateien werden niemals automatisch zu aktiven Aufträgen.

## 5. Agentenkommunikation und Orchestrierung

### 5.1 Routing-Varianten

| Modus | Ablauf | Einsatz |
|---|---|---|
| Direkt | Genau die im `to`-Feld adressierten und freigegebenen Agenten | Frage, Delegation, Review |
| Gruppe, adressiert | Alle Teilnehmer sehen den Verlauf, nur ausgewählte Empfänger erhalten Aktivierung | Teamchat, explizite Übergaben |
| Gruppe, Runde | Nutzer oder freigegebener Agent startet `@all`-Runde; Snapshot aller Teilnehmer und Kontext; jeder berechtigte Agent höchstens einmal pro Runde | Unabhängige Reviews, Brainstorming |
| Manuell | Nachricht wird gespeichert und wartet; Nutzer startet Agenten explizit | Sensible oder teure Arbeit |
| Dynamisch (später) | Sprecherwahl nach Rollen und aktuellem Bedarf, harte Limits bleiben deterministisch | Komplexe moderierte Diskussionen |

Die ursprüngliche Idee, alle verbundenen Agenten bei jeder Nachricht zu prompten, wird als **explizite Gruppenrunde** umgesetzt, nicht als Standard für jede Folgeantwort. Sonst könnten drei Agenten bei gegenseitiger Antwort bereits nach fünf Wellen 62 Folgeaktivierungen erzeugen. Gruppenantworten werden nicht erneut als Broadcast interpretiert. P0 verarbeitet Gruppenrunden sequenziell, aber mit fixiertem Kontext-Snapshot, damit Antworten unabhängig bleiben; eine spätere Parallelisierung muss deterministische Zustellung und UI-Reihenfolge bewahren. Ein Nutzer oder berechtigter Agent kann eine weitere Runde explizit anfordern; diese behält dieselbe Kausalitäts-ID und Budgetgrenze. Eine direkte Folgefrage muss ausdrücklich adressiert sein und `expects_response: true` tragen. Agenten können das Gespräch beenden, indem sie keine Folgeaktion anfordern.

### 5.2 Watcher ist ein Signalgeber, keine Queue

```mermaid
flowchart LR
    A[UI oder Agent] --> B[Markdown publizieren]
    B --> C[Chokidar Watcher]
    C --> D[Scan + Validierung]
    D --> E[Trust + Routing Policy]
    E --> F[(Durables Zustelljournal)]
    F --> G[Scheduler]
    G --> H[Provider Runtime]
    H --> I[Antwort validieren und publizieren]
    I --> B
    F --> J[Inbox Read Model]
    E --> K[Human Attention]
    K --> J
```

1. Worker beim Öffnen einer vertrauenswürdigen Umgebung registrieren; erst Watcher abonnieren, danach Baseline/Reconciliation ausführen, währenddessen Änderungen puffern. Wiederholte Events sind erlaubt. Watcher nur für `chats/` und Agentenprofile; keine Symlinks, keine Temp-/Attachment-Dateien, begrenzte Tiefe. Bestehendes `chokidar` verwenden; `atomic`/`awaitWriteFinish` unterstützen externe Editoren, ersetzen aber keine Validierung. Die App-Writes verwenden vollständige atomare Veröffentlichung auf demselben Volume.
2. Dateien mit Größen-/Pfad-/Schema-/Referenzgrenzen lesen, Autor und Teilnehmer prüfen, Fingerprint bilden. Ungültig: sichtbare Diagnose, keine Aktivierung. Noch nicht vollständig oder Referenz fehlt: erneute Prüfung mit begrenztem Backoff; danach Quarantäne im Journal (Original belassen).
3. In einer Journal-Transaktion Zustellungen pro eindeutiger Kombination `(workspace, message, recipient)` anlegen, Empfänger und Regeln snapshotten. Bereits bekannte IDs mit gleichem Hash sind No-op; abweichender Hash = Konflikt, nicht neuer Auftrag. Menschliche Aufmerksamkeit und Agentenzustellung getrennt. Lesestatus darf niemals Zustellung quittieren.
4. Scheduler reserviert eine Zustellung mit Lease, Run-ID, Attempt und Budgetreservierung; prüft aktuellen Trust, Berechtigungen, Pausen, Profil und Provider erneut. Bei belegtem Agent/Thread oder fehlendem Provider warten bzw. blockiert markieren. FIFO je Thread in Eingangsreihenfolge, fair über Threads, menschliche Eingriffe haben Vorrang. Kein wiederholtes LLM-Polling im Leerlauf.
5. Provider-Adapter startet/übermittelt genau einen Turn in einer von der Inbox kontrollierten Session. Keine Terminal-Keystroke-Injection in beliebige laufende Sessions; kein blindes Resume einer aktiven Session. Kontext umfasst Profil, Ziel, relevante Historie und explizit freigegebene Referenzen; abgeschnittene Historie kennzeichnen.
6. Antwort über validiertes Tool/strukturiertes Ergebnis bzw. kontrollierte Ausgabe in Markdown persistieren. Run-ID und Response-ID vorab im Journal reservieren, Write-once, keine zweite Antwort bei Wiederanlauf. Danach Zustellung abschließen. Stream-Text ist UI-Vorschau, keine fertige Nachricht. Fehler sichtbar und klassifiziert.
7. Reconciliation bei Start, nach Watcher-Fehler, Resume aus Sleep und periodisch (Vorschlag 30 s, messbar konfigurieren). Journal und Files abgleichen. Fehlende, geänderte und kollidierende Dateien sind Diagnosen; kein erneuter automatischer Versand. Neu entdeckte Nachrichten nach einer bekannten Baseline können bei bestehendem Trust verarbeitet werden; erstmaliger Import historischer Daten ist read-only bis ausdrücklicher Freigabe. Ein verlorenes Journal erfordert erneute Baseline ohne Replay.

### 5.3 Zustell- und Turn-Zustände

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> awaiting_approval
    awaiting_approval --> queued: genehmigt
    awaiting_approval --> canceled: abgelehnt
    queued --> running: Lease + Budget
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

`queued` bedeutet dauerhaft vorgemerkt, `running` eine laufende Übermittlung/Ausführung, `completed` eine vom Adapter bestätigte Verarbeitung mit persistiertem Ergebnis oder dokumentiertem no-reply. Kein fingiertes Agent-Read-Receipt. Bei nicht unterstützter Empfangsbestätigung nur „übermittelt“ oder „Ausführung gestartet“ anzeigen. Agenten-Antworten können `no_reply`, `reply`, `delegate`, `request_human` als validierte Entscheidung liefern. Unklarer Fehler nach möglicher Ausführung ist **kein automatischer Retry**; externe Tool-Side-Effects sind nicht exactly-once garantierbar. Vor Start eindeutig gescheiterte Übermittlungen dürfen begrenzt wiederholt werden. Retry ist dieselbe Zustellung mit neuer Attempt-ID, nicht eine neue Nachricht. Crash nach Datei-Write vor Journal-Commit: bekannte Response-ID/Hash reconciliieren. Bei nicht bestätigtem Abbruch bleibt `uncertain`. Archivierung stoppt zukünftige Aktivierungen und verlangt Klärung laufender/offener Arbeit; Historie bleibt sichtbar.

### 5.4 Schleifenschutz, Budgets und Freigaben

Empfohlene Anfangswerte (Messhypothesen, Grilling offen): 2 parallele Inbox-Runs pro Workspace, 1 pro Profil/Thread, 8 Agenten-Aktivierungen pro Kausalitätskette, maximal 4 Delegations-Hops, 10 Minuten je Turn, 30 Minuten je automatischer Kette, 2 sichere Retries (5/30 s), 64 KiB pro Nachricht, maximal 50 Nachrichten / 64 KiB Text im standardmäßigen Prompt-Kontext. Provider- und Nutzerlimits haben Vorrang; Tokenzählung nur als Messwert, falls Provider sie verlässlich meldet. Bei Budgetende sichtbar pausieren, keine stillen Drops. Neue Agenten-Threads aus einem Run erben dessen `correlation_id` und Budget; Agenten dürfen nicht durch neue IDs oder Threads Limits zurücksetzen. Nur neuer ausdrücklicher menschlicher Auftrag oder genehmigte Erweiterung setzt ein Budget. Gesamt-Rate-Limit, Queue-Cap und maximale Thread-Anlagen pro Lauf als zusätzliche Schutzschicht; defaults im Spike konkretisieren. Bei Stopp eines Threads keine neuen Runs; Stopp aller Inbox-Runs global erreichbar, normale Terminal-Sessions unberührt. Keine automatische Quota-Umgehung oder API-Fallback. Rate-limit/Log-in-Fehler warten auf Provider-Reset bzw. Nutzer. Kein unendliches Wakeup durch `status`, eigene Nachrichten, Reaktionsdateien oder UI-Lesestatus.

### 5.5 Human-in-the-loop

Eine `question` oder `decision_request` an den Nutzer enthält mindestens Frage, Grund, erwartete Entscheidung, Kontext/Ticket (sofern vorhanden), Auswirkung eines Aufschubs; Optionen wenn sinnvoll. Als eigene Attention-ID abgeleitet aus Ursprungsnachricht und Empfänger. Unread (`read/unread`) und Action (`open/snoozed/resolved`) sind unabhängig. Öffnen der Nachricht löst nicht die Frage. Antworten/Entscheiden/Weitergeben sind explizite Aktionen; Vertagen erhält Frage und Zeitpunkt. Erledigen ohne Antwort braucht Grund, kann Agenten informieren, bedeutet nicht Zustimmung. Ein Agent, der menschliche Eingabe braucht, beendet den Turn und wartet dauerhaft; kein Ressourcenverbrauch durch Poll-Schleife. Neue Antwort adressiert den anfragenden Agenten, referenziert die Frage, führt dessen Inbox-Session nach Policy fort. Berechtigungsdialoge des Providers bleiben eigene Freigaben; Markdown oder Chat-Klick kann diese nicht ersetzen.

## 6. Provider-Integration und Session-Anbindung

Bestehende interne Recherche `../sessions/research/agent-sdk-integration.md` dokumentiert PR20: das SDK kann eigene `query()`-Sessions steuern, nicht beliebige fremde laufende CLI-Sessions. Der bestehende Session-Ansatz nutzt native CLI/`--bg`, `attach` und Status über `claude agents --json`. Das ist für die Inbox zu berücksichtigen. Keine ungetestete Gleichsetzung von interaktiven Terminal-Sessions und programmgesteuerten Inbox-Turns.

| Variante | Bewertung / Entscheidungsvorschlag |
|---|---|
| Native Claude CLI (unverändert, vom Nutzer authentifiziert) | Kandidat für P0; `-p`, strukturierte/Streaming-Ausgabe, explizites Resume sind dokumentiert, aber Art der kommerziellen Nutzung, native Auth und nichtinteraktive Permission-Behandlung sind vor Freigabe zu prüfen. |
| Claude Agent SDK | Bestehende Nutzung für Session-Metadaten weiterverwenden. Eigenes SDK-Produkt zur LLM-Ausführung mit Subscription nicht ohne ausdrückliche Erlaubnis; API-Key-Modus wäre separate Entscheidung und entspricht nicht der aktuellen Vision. |
| Claude laufende `--bg`-Session | Kein blindes Resume und kein undokumentiertes JSON-/PTY-Injection. Nur unterstützte Eingabe-/Queue-Fähigkeit nach Spike oder Nutzer manuell zur Session navigieren. |
| Codex CLI | `exec --json`, `exec resume`, native ChatGPT-Anmeldung; neuere CLI bietet dokumentierte Queue-Funktion. Fähigkeiten und Policy pro Version prüfen. Bestehende Claude-first-Auslieferungsentscheidung bleibt bis Nutzerprobe. |
| MCP | Möglicher standardisierter Agenten-Schreib-/Lesezugang, nicht notwendig für die Dateistruktur und kein Ersatz für Scheduler. |

**Provider-Gate:** Anthropic erlaubt unter Bedingungen die Nutzung eines unveränderten Claude-Code-Binaries mit eigener nativer Anmeldung, untersagt aber Drittanbieter-Login/Intermediation von Claude-Abonnement-Credentials sowie entsprechendes Routing in eigenen Produkten. Die genaue Zulässigkeit des automatischen Inbox-Workers ist vor Freigabe mit den dann geltenden Bedingungen bzw. Anbieterklärung zu verifizieren. Codex empfiehlt API-Key-Auth für programmgesteuerte CI/CD-Nutzung; daraus folgt keine pauschale Freigabe aller Subscription-Automationsfälle. Minimap liest oder speichert keine Tokens, keine Cookies, keine Auth-Dateien, vermittelt keinen Login und erzwingt nicht einen bestimmten Auth-Weg in der nativen CLI. Kein direkter API-Key in der Inbox. Falls native Automation für einen Use Case nicht zulässig oder nicht zuverlässig möglich ist: manueller Inbox-/Session-Modus, kein Umgehungsweg. Quellen: Researchreport R01–R05.

### 6.1 Adaptervertrag (konzeptionell)

```ts
interface InboxRuntimePort {
  capabilities(): Promise<RuntimeCapabilities>;
  startTurn(input: TurnInput, signal: AbortSignal): AsyncIterable<TurnEvent>;
  reconcile(runId: string, sessionId?: string): Promise<RunObservation>;
}
```

TurnInput enthält Workspace-/Thread-/Agent-ID, Delivery-/Run-ID, freigegebenen CWD, Session-Handle falls erlaubt, Prompt-Paket, erlaubte Fähigkeiten und Deadline. TurnEvents: started, session-bound, text-delta, permission-required (falls unterstützt), usage (optional), result, failure. Cancellation und Recovery sind ausdrücklich capability-gated. Unbekannte Events robust ignorieren/diagnostizieren, unbekannte finale Status nicht als Erfolg behandeln. Provider-Run wird als Inbox-Session mit Herkunft `inbox` im bestehenden Session-Read-Model sichtbar gemacht, soweit der Provider dies unterstützt; alternativ Link auf Inbox-Run statt ein interaktives Terminal vorzutäuschen. Session-Baum zeigt tatsächliche Startbeziehungen, Inbox zeigt Kommunikationsbeziehungen; beide dürfen verlinkt, nicht verwechselt werden. Bei fehlender Provider-Fähigkeit ist die Schaltfläche deaktiviert mit Grund. Profile und Session-Bindings niemals allein aus Provider-Session-ID rekonstruieren.

## 7. UX und Interaction Design (Grundlage des späteren Clickdummys)

### 7.1 Navigation und Layout

Die Message Inbox wird eine eigene Hauptansicht im Umgebungsfenster mit Navigation aus Kopfzeile oder bestehender Bereichsnavigation. Sie verdrängt weder Explorer noch Sessions-Baum. „Was dich braucht“ springt in die relevante Nachricht und nutzt den bestehenden Attention-Aggregator. Ein Agentenprofil-Dialog ist aus der Inbox erreichbar und projektbezogen; kein neues globales Dashboard. Bestehende Minimap-Farben, Typografie, Menüs, Fokusführung und DE/EN-Lokalisierung übernehmen. Konkrete Platzierung erst im Clickdummy mit vorhandener UI prüfen.

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Minimap / Projekt    Raster   Board   Inbox [2]       Automatik: an │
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

Text-Wireframe, kein visuell validiertes UI. Desktop mit Threadliste links (resizable, Breite lokal gespeichert), Verlauf rechts, optionale Detailleiste als Drawer. Bei schmalem Fenster Liste/Chat als zwei Ansichten, Zurück erhält Scroll/Fokus/Draft. Nicht jede Nachricht als Karte; normale Chat-Nachrichten kompakt, strukturierte Fragen/Übergaben mit klaren Abschnitten. Keine Agenten-Avatare mit übermäßigem visuellen Gewicht, Name + Rollenlabel + Typ + Zeit. Status nie ausschließlich Farbe. Thread-Liste zeigt Titel, Teilnehmer/letzten Sender, Ausschnitt, relative Zeit, relevante Status/Action. Sortierung zuletzt aktiv; in „Was dich braucht“ offene Fragen vor vertagten, nach Zeit und Priorität. Ein Thread mit zwei offenen Fragen zählt nach eindeutigem Attention-Item, nicht nach zusätzlichen Toasts oder Zustellungen; UI erklärt Zahl und verwendet bestehende Aggregationsregeln. Konkrete Zählgranularität gegen bestehende Board-/Session-Logik im Grilling bestätigen.

### 7.2 Screens, Dialoge und Komponenten

| ID | Screen / Zustand | Inhalt / Aktionen |
|---|---|---|
| UI01 | Inbox leer | Zweck erklären, ersten Chat anlegen, Agent konfigurieren; Automatik zunächst aus. |
| UI02 | Inbox mit Chats | Filter „Was dich braucht“, „Ungelesen“, „Alle“, „Archiv“; Liste, Suchfeld (P1 Volltext, P0 Titel/Teilnehmer), neuer Chat. |
| UI03 | Neuer Chat | Titel optional aus erster Nachricht, Teilnehmerwahl Mensch/Agent, Direkt/Runde, optionale Ticket-/Dateireferenz, sichtbare Aktivierungsvorschau, erst beim Senden publizieren. |
| UI04 | Konversation | chronologischer Markdown-Verlauf, Nachrichtenarten, Empfänger, Zustellung/Run-Status, Composer, Sprung zu neuer Nachricht, Thread-Menü. |
| UI05 | Frage/Entscheidung | begründete Frage, Optionen, Auswirkungen, Kontextlinks, Antwort/Vertagen/Weitergeben/Erledigen; keine stillschweigende Zustimmung. |
| UI06 | Agentenverwaltung | Liste, Aktiv/Manuell/Deaktiviert, Rolle, Provider, Status, Fähigkeiten; anlegen, bearbeiten, deaktivieren, Definition öffnen. |
| UI07 | Agentenprofil | Name, Beschreibung, Prompt, Provider/Modell/Effort (capability-aware), Vorlage, erlaubte Kontakte, Ausführungsrechte, Budget, Vorschau/Test ohne Schreibtools. |
| UI08 | Thread-Details | Teilnehmer, Modus, Verknüpfungen, Laufzeitstatus, offene Aktionen, Budget; Teilnehmer ändern, umbenennen, pausieren, archivieren, Dateien anzeigen. |
| UI09 | Zustelldetails | Empfänger einzeln, Attempt/Run, Zeit, blockierender Grund, Session-Link, sicherer Retry / manuelle Freigabe. |
| UI10 | Workspace-Automatik | lokale Trust-/Provider-Einstellung, externe Dateien, Pause aller Inbox-Runs, Limitwerte, klare Folgen; keine Credentials. |
| UI11 | Fehler / Recovery | ungültige Datei, unbekannter Autor, offline, busy, Rate-limit, unklarer Run, beschädigtes Journal; Grund und passende Wiederherstellung. |
| UI12 | Archiv / Suche | read-only Verlauf; explizit wieder öffnen ohne alte Nachrichten erneut zu senden; Suchtreffer im Verlauf fokussieren. |

### 7.3 Wichtigste User Journeys

**A – Mensch fragt Agent:** Neuer Chat → Teilnehmer Reviewer → Frage schreiben → UI zeigt „1 Agent wird aktiviert“ → Nachricht lokal gespeichert → queued/running → Antwort sichtbar → Agenten-Session optional öffnen. Bei fehlendem Provider bleibt die Frage erhalten und zeigt Grund + Aktion.

**B – Agent fragt Agent:** Implementer erstellt neuen Thread und Frage an Architect über kontrollierten Writer oder freigegebenen Dateipfad → Watcher erkennt → Scheduler prüft → Architect antwortet → Implementer kann gezielt Folgefrage stellen oder Gespräch beenden. Mensch sieht Verlauf, wird nicht bei jeder Nachricht unterbrochen.

**C – Menschliche Entscheidung:** Architect bittet um Entscheidung mit Optionen und Grund → Attention-Item erscheint in bestehender „Was dich braucht“-Sicht → Nutzer öffnet Frage → entscheidet oder vertagt → korrelierte Antwort wird gespeichert → nur der anfragende Agent wird nach Policy weitergeführt. Thread mit weiteren offenen Fragen bleibt in der Aufmerksamkeitssicht.

**D – Gruppenrunde:** Nutzer wählt Architect, Reviewer, Tester → „Alle 3 einmal fragen“ → Aktivierungsvorschau inkl. Modus/Limit → fixe Runde → drei Antworten, keine kaskadierenden Broadcasts → Nutzer kann neue Runde anstoßen. Bei Budgetende pausieren; Teilantworten bleiben lesbar.

**E – Übergabe:** Implementer verknüpft Ticket und geänderte Dateien, sendet strukturierten Review-Auftrag → Reviewer akzeptiert/lehnt ab oder liefert Befund → Ticket wird über bestehende Board-Aktion aktualisiert, nicht durch die Inbox automatisch überschrieben.

**F – Fehler:** Provider ist offline oder App beendet → persistierte Nachrichten sichtbar → nach Neustart Reconciliation → sichere wartende Zustellungen weiterführen, unklare Runs markieren → Nutzer prüft und entscheidet über erneute Aktivierung. Kein stiller Doppelauftrag.

### 7.4 Interaktionsregeln

- Composer zeigt Empfängerchips, `@`-Vorschläge (in Empfängerauswahl, nicht als versteckter Texttrigger), Nachrichtentyp, Referenzen, erwartete Antwort und aktive Agentenanzahl. Sendetaste speichert und erzeugt keine unbemerkten weiteren Aufträge. Entwurf lokal je Thread. Enter/Shift+Enter gemäß bestehendem Minimap-Verhalten im Clickdummy entscheiden; sichtbare Senden-Schaltfläche und Tastaturnavigation immer vorhanden.
- Chat streamt nur für aktive Ansicht, markiert vorläufigen Text und speichert erst das Ergebnis. Beim Lesen älterer Nachrichten kein erzwungenes Auto-Scroll; „Neue Nachrichten“ springt ans Ende. Datumstrenner, Zeiten lokal anzeigen, UTC persistieren.
- Ungelesen wird nur für tatsächlich geöffnete/angezeigte Nachrichten gesetzt; nicht für automatischen Dateiscan. Geöffnete Frage bleibt bis Entscheidung offen. Stumm gilt für Informationsmeldungen, nicht für erforderliche Freigaben oder kritische Zustellfehler; OS-Notifications zunächst aus.
- Bei einer laufenden Ausführung kann Nutzer weiter schreiben; Nachricht wird queued, nicht in laufenden Prompt injiziert. Pause wirkt auf zukünftige Runs; laufende separat stoppen. Archivierung zeigt offene Aktionen/Queue und verlangt bestätigte Behandlung; kein Datenverlust.
- Veröffentlichte Nachrichten sind unveränderlich; Korrektur als referenzierende neue Nachricht. Externe Editierung einer bereits angenommenen Nachricht erzeugt Konfliktanzeige, kein erneutes Prompten. Löschen im UI zunächst nur Archivierung; explizite dauerhafte Datenbereinigung später mit Retention-Konzept. Copy Markdown, Datei öffnen, Link zur Nachricht kopieren (lokal). Keine externen Bilder automatisch laden, HTML nicht ausführen.
- Accessibility: Tastaturreihenfolge, sichtbarer Fokus, semantische Listen/Buttons, sprechende Labels, reduzierte Bewegung, Status mit Text, Live-Region nur für wichtige Änderungen, keine dauernden Screenreader-Ansagen bei Streaming. DE/EN für alle States und Aktionen.

### 7.5 Clickdummy-Abnahme (noch nicht erstellen)

Der spätere Dummy enthält mindestens die Journeys A–F, alle zwölf Screens/Zustände (über Menüs oder Szenario-Wechsel), echte klickbare Navigation, Beispielprofile, mehrere Threads, Filter, Reply/Decision, Gruppenrunde, Pause, Archivierung, Draft, Zustellfehler und Recovery. Daten sind simuliert, keine LLM-Calls, keine Filesystem-Mutation. Nutzerprobe: Kann der Nutzer in <=30 s erkennen, was eine Entscheidung braucht, den zuständigen Agenten kontaktieren und den Unterschied zwischen wartend, ausgeführt und fehlgeschlagen erklären? Kann er einen Broadcast vor Versand einschätzen? Zielwerte sind Hypothesen. Auf reale Minimap-Screens und vorhandene Komponenten abstimmen, keine zweite visuelle Designsprache.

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
| MI-09 | Loop-/Budget-Schutz | Wechselnde Agenten, neu angelegte Threads und Selbstadressierung können Kausalbudget nicht überschreiten. | P0 |
| MI-10 | Pause/Stop | Pausieren verhindert neue Inbox-Runs, Stopp betrifft nur den gewählten Inbox-Run; unbestätigter Stop wird nicht als erledigt angezeigt. | P0 |
| MI-11 | Kontextsicherheit | Fremder Workspace, Symlink, unsichere Referenz, gefälschte Systemnachricht oder nicht freigegebene externe Datei löst keine Agentenausführung aus. | P0 |
| MI-12 | Board/Session-Bezug | Nachricht verlinkt Ticket und echte Session; Änderungen am Ticket erfolgen über vorhandene Aktion; keine Doppelzählung in Attention. | P0 |
| MI-13 | Provider-Gates | Nicht vorhandener oder nicht freigegebener Provider lässt Inbox lesbar; kein stiller Wechsel zu API-Key oder anderem Anbieter. | P0 |
| MI-14 | Ruhige UI | Liste unterscheidet Unread, menschliche Aktion, Agent arbeitet und Fehler; Archivierung löst keine erneuten Runs aus. | P0 |
| MI-15 | Strukturierte Übergaben | Handoff enthält Ziel, Quelle, Entscheidungen, Artefakte, offene Fragen, nächste Aktion; Antworten referenzieren Handoff. | P0 |
| MI-16 | Codex | Gleiche Routing-/Recovery-Contract-Tests mit Codex, native Auth und Policy-Gate; Capability-Unterschiede sichtbar. | P1 |
| MI-17 | Suche und Snooze | Suche nach Inhalt/Agent/Ticket; Vertagtes erscheint zum gewählten Zeitpunkt wieder ohne doppeltes Item. | P1 (Snooze-Basis P0) |
| MI-18 | Tool-/MCP-Zugang | Identitätsgebundene Schnittstelle für find/list/create/send/ack; Policy identisch zu UI. | P2 |

## 9. Technisches Zielbild (kein Implementierungsauftrag)

PR20 nutzt Electron, Vue/Pinia, TypeScript, Valibot, chokidar, vorhandene Session-Adapter, Vitest/Playwright. Der neue Bereich folgt den bestehenden Ports/Adaptern und dem Main/Preload/Renderer-Vertrag; tatsächliche Modulnamen und vorhandene Services im Spike prüfen.

| Baustein (logisch) | Verantwortung |
|---|---|
| Inbox Domain | Thread-/Message-/Delivery-Schemas, Zustandsübergänge, Routing, Trust- und Budgetregeln (pure TS) |
| File Repository | atomare Publikation, Validierung, sichere Pfade, Scan, Konfliktbehandlung |
| Watch Coordinator | 1 je Root, Lifecycle/Rescan/Entprellung, Fenster teilen Read-Model |
| Durable Journal | transaktionale Delivery-/Run-/Attention-Daten, Leases, Migration, Recovery |
| Inbox Scheduler | Queue, Fairness, Kapazitätsgrenzen, Wiederanlauf, Pause/Cancel |
| Agent Registry | Profile, Overrides, Capability-Probe, zugelassene Identitäten |
| Runtime Adapter | CLI-Prozess, Output-Parser, Sessions, Fehlernormalisierung; keine Policy-Entscheidung |
| Context Builder | begrenzter Snapshot, Referenzen nach Freigabe, Prompt-Abgrenzung, kausale Metadaten |
| Attention Integration | Adapter zur bestehenden „Was dich braucht“-Sicht; eine Quelle, keine parallele globale Zahl |
| Inbox IPC + UI | DTOs und schmale typisierte Befehle/Events; Main validiert Sender und Input, Renderer hat keine direkte FS-/Process-Macht |

Persistenzoption: SQLite im userData für Transaktionen, unique keys, Suchindex und Leases ist sinnvoll; vorhandene Storage-Infrastruktur zuerst prüfen. Node 24/26 und Electron-Version können andere SQLite-Fähigkeiten haben; keine neue native Dependency ohne Packaging-Spike. Alternative ist ein zuverlässig synchronisiertes Write-ahead-Journal mit Recovery und genau einem Writer, nicht eine ungeschützte JSON-Datei je Fenster. Entscheidung über Storage vor Umsetzung. Markdown bleibt Quelle der Nachrichten, nicht SQLite; Journal ist jedoch maßgeblich für Ausführungszustand.

### 9.1 Sicherheit und Datenschutz

Threat Model: fremde Repository-Dateien und Branch-Checkout, lokale Prozesse mit Schreibrecht, kompromittierter Agent, Prompt-Injection im Body, falscher Autor, bösartige Markdown-Links/HTML, Path Traversal/Symlinks, Tool-Rechteausweitung, Credentials in Logs, unbegrenzte Kosten/Quote, Race zwischen Fenstern. Schutz: Workspace-Trust opt-in, Import-Quarantäne, restriktive Capability-/Empfänger-Allowlist, explizite menschliche Genehmigungen bei schreibenden/destruktiven/externalen Aktionen, native Provider-Sandbox, keine Shell-Interpolation; feste CLI-Binary/Args, stdin/strukturierte Daten, sichere CWD-Prüfung. Bei nicht unterstützter restriktiver Runtime kein autonomer Start. Markdown safe rendering ohne rohes HTML oder automatische Remote-Requests, externe Links nur bewusst öffnen; Electron context isolation, Sandbox und IPC-Validierung gemäß bestehender Architektur. Dateipfade gegen kanonische erlaubte Roots prüfen und beim Öffnen erneut prüfen; keine absoluten Pfade/`..`/Symlink-Escape. Keine Secrets in Profil, Prompt-Log oder Journal. Keine automatische Vollrepo-Übertragung; nur Kontextminimum. Lokale Dateiberechtigungen schützen nicht vor demselben OS-User: Trust-Grenze im UI und in Docs erklären. Exporte/Backup können sensible Daten enthalten; lokale Aufbewahrung und explizite Löschung konzipieren, kein stilles Telemetrie-Senden.

### 9.2 Lifecycle und Betrieb

Worker lebt im Main-Prozess der App, nicht in einem Vue-Fenster. Vorgeschlagen P0: solange Umgebung offen/aktiviert und Minimap läuft. Beim Schließen der letzten Umgebung kontrolliertes Stoppen/Pausieren; beim Beenden vorhandenen Quit-Dialog um Inbox-Runs erweitern. Kein Versprechen eines Always-on-Daemons nach App-Ende. Nach App-Start keine stillen neuen Prozesse ohne zuvor freigegebene Persistenz-/Trust-Policy. Beim Wechsel von Git-Branch kein Replay: neue Dateien von Checkout gelten als Import/Review, nicht als neue autorisierte Aufträge; Branchwechsel erkennen bzw. Automation sicher pausieren bis Reconciliation. Gesperrte/fehlende Inbox: read-only und Diagnose. Betriebssystem-Sleep, Provider-Update, lokaler Accountwechsel und Worktree-Entfernung explizit testen. Fehlerlogs lokal, keine Nachrichtentexte standardmäßig in Debug-Logs.

### 9.3 Nichtfunktionale Anforderungen (Messziele)

- Dateipublikation bis sichtbarer UI-Eintrag p95 <= 1 s für lokale atomare Writes bei 100 Threads / 10.000 Nachrichten, ohne LLM-Latenz; externe nicht atomare Writes dürfen durch Stability-Wait länger dauern. Auf Referenz-Windows/macOS messen; Ziel nicht als bereits erreicht ausgeben.
- Bei leerer Queue 0 LLM-Aufrufe; Watcher scoped, keine Polling-Spam. Initialscan und Pagination ohne UI-Blockade, große Historie inkrementell laden.
- Kein Nachrichtenverlust bei unterstütztem atomarem Write; bei nicht unterstützten oder fehlerhaften Files sichtbare Diagnose. Daten-/Runtime-Recovery mit Kill-injection an jeder Persistenzgrenze testen.
- Windows/macOS gemäß PR20; Linux entsprechend bestehendem Support-Level, nicht automatisch zusichern. UTF-8, CRLF/LF, Case-Insensitivity, Pfadlängen, parallele Writer, Dateisperren testen.
- Keine ungefragte Telemetrie. Lokale Messwerte: Dispatch-Latenz, Queue-Alter, erfolgreiche/fehlgeschlagene Runs, Retry/uncertain, Loop-Stop, menschliche Rückfragen, Zeit bis Entscheidung, gemeldete Token/Usage optional. Keine erfundenen Kosten bei Subscription.

## 10. Vorbereitung Umsetzung und Verifikation

Bisher nur das Grilling-Ticket [01](issues/01-grilling-message-inbox.md); Umsetzungstickets erst nach Grilling und Clickdummy. Nach `docs/agents/issue-tracker.md` neue Tickets je Datei mit realer Nummer und Status `needs-triage`; größere Pläne unter `specs/`, Research und Clickdummy unter `research/` bzw. `prototype/`. Vorschlag für vertikale Inkremente:

| Increment | Ziel / Abhängigkeit | Definition of Done |
|---|---|---|
| 0 Grilling + Spike | Daten-/Trust-/Provider-Gates, Worktree, Journal, Attention-Anbindung klären | dokumentierte Entscheidung, native CLI-Capability-Matrix mit echter Version, keine API-Umgehung |
| 1 UI-Clickdummy | Journeys A–F und alle Zustände | menschliche Probe, offene UX-Punkte dokumentiert |
| 2 File Foundation | Schema, Writer, Scan, Index, Konflikte | Schema-/FS-Integrationstests, externe Dateien sichtbar, keine Ausführung |
| 3 Chat UI | Thread-Liste, Composer, Profilverwaltung, Attention | Vue-Komponenten/Unit-Tests und Fake-E2E, DE/EN |
| 4 Delivery Engine | Journal, Scheduler, Recovery, Pause, Routing | deterministische Fake-Runtime, Crash-/Race-/Budgettests |
| 5 Claude vertical slice | kontrollierter Inbox-Turn, Antwort, Session-Link | opt-in Real-CLI-Smoke, native Auth-/Policy-Gate erfüllt; Fehler sichtbar |
| 6 Collaboration | Agent-zu-Agent, Gruppe, Handoff, Human-in-loop | Ende-zu-Ende A–F inkl. Reboot und Limit |
| 7 Hardening | Security, Accessibility, Last, Windows/macOS, Nutzerprobe | Review, bekannte Risiken entschieden, `npm run check` und relevante E2E; bestehende Qualitätsgates nicht abschwächen |
| 8 Codex | zweiter Provider, nach Nutzerprobe und Gate | gemeinsame Adapter-Contracts, Provider-spezifische Status/Fehler |

Teststrategie: Unit für reine Policy, Schemas, States, Kausalität, Context Builder; Integration mit echtem temporärem FS, Watcher, Journal und simulierten Prozessen (atomic rename, chunked write, duplicate event, restart, permission denied, deleted thread, fake author, worktree checkout, two windows, ambiguous crash); Vue Test Utils für UI-Logik und a11y; Playwright-Fake-E2E für wertvolle vollständige Flows, echte CLI-Tests nur wenige ausdrücklich freigegebene Smoke-Fälle. Stryker für kritische Routing-/Budget-/Dedupe-Regeln. PR20 hat noch offene CI- und Quality-Punkte; keine neue Behauptung grüner Plattform-CI. Abnahme verlangt nachvollziehbare Resultate auf unterstützten Plattformen, keine ungeprüften Erfolgsmeldungen.

### 10.1 Risiken und offene Grilling-Entscheidungen

| ID | Frage / Risiko | Empfehlung / Blocker |
|---|---|---|
| D01 | Wird extern geschriebenes Markdown automatisch vertraut? | Standard Review/Freigabe; Trusted-Workspace opt-in mit sichtbarer schwacher Autoridentität. Vor Automation entscheiden. |
| D02 | Wann soll Worker laufen? | Nur in aktiver Umgebung/Minimap; Always-on-Daemon ausdrücklich später. |
| D03 | Prompt alle Teilnehmer bei jeder Nachricht? | Adressierung standardmäßig, begrenzte `@all`-Runde als expliziter Modus. |
| D04 | Claude Subscription-Automation im Produkt erlaubt? | Anbieter-/Policy-Gate vor Real-CLI-Automatik; sonst manueller Modus. |
| D05 | Codex jetzt oder später? | Adaptervertrag jetzt, Real-Integration nach Claude-first-Nutzerprobe; Nutzer kann Priorität ändern. |
| D06 | Thread-Verlauf in Git? | Lokal ignoriert, bewusstes Export-/Teilen-Konzept; geteilte Profile ohne Secrets getrennt. |
| D07 | Workspace vs Worktree | Eine explizite Inbox-Root-Zuordnung, keine automatische Repo-übergreifende gemeinsame Inbox. |
| D08 | Journal-Technologie | Transaktionales lokales Store bevorzugt; SQLite/Packaging-Spike. |
| D09 | Was ist eine dauerhafte Agentenidentität? | Profil-ID stabil, Session pro Thread/Profil, Session-Template referenzierbar. |
| D10 | Welche Rechte darf ein Agent delegieren? | Nur eigene freigegebene Kontakte und Fähigkeiten; Rechte nie aus Nachricht ableiten. |
| D11 | Antwort-/Retry-Budget | Initialwerte aus §5.4 messen, harte globale Limits und keine automatische unklare Wiederholung. |
| D12 | Unread, Attention und Snooze | Aggregator wiederverwenden, bestehende Granularität prüfen; OS-Notifications erst nach Probe. |
| D13 | Was darf Handoff/Assignment ändern? | Inbox transportiert; Ticket bleibt verbindlicher Status. |
| D14 | Retention, Edit, Löschung | Append-only Nachrichten, Korrektur per Reply, Archiv als P0; datenschutzgerechte Löschung/Export separat. |
| D15 | Auto-Resume bei App-Start? | Nur bekannte vertrauenswürdige Queue nach Reconciliation; unbekannte Historie und uncertain Runs nie automatisch. |
| D16 | Unabhängiger Writer für Agenten | Minimaler kontrollierter Sendepfad bzw. strukturierte Runner-Ausgabe in P0; MCP als späterer universeller Adapter. |

Erfolg ist nicht die Zahl automatisch generierter Nachrichten, sondern zuverlässig geklärte Arbeitsübergaben ohne manuelles Kopieren. Nutzerprobe mit mindestens den sechs Szenarien; Messhypothesen: weniger manuelle Relay-Aktionen gegenüber Terminal-Workflow, 0 stille Verluste in kontrollierten Recovery-Tests, 0 ungebremste Aktivierungsketten, Nutzer findet offene Entscheidung und versteht Zustellstatus. Kleine qualitative Pilotstichprobe zunächst, keine behauptete Marktrepräsentativität.

## 11. Hinweise aus der Produktrecherche (nicht entschieden)

Übernommen aus der bestehenden Spec auf PR20 (Research vom 2026-12-10, lokal unter `docs/research/`, nicht versioniert; ursprünglicher Report nicht eingesehen):

- **Strukturierte Übergabe** (G10): Nachricht von Agent zu Agent oder an Nutzer trägt Ziel, Quelle, Entscheidungen, geänderte Artefakte, offene Fragen und nächste Aktion. Inbox ist Transport, Ticket dauerhafter Bezug; keine zweite Wahrheit. Öffentliche Berichte nennen manuelles Weiterreichen von Kontext zwischen Umsetzung und Prüfung als Schmerz (U02).
- **Fragen mit Grund** (Kapitel 7.1): Jede Frage nennt Grund, benötigte Entscheidung und Ticket; Nutzer kann erledigen, vertagen oder weitergeben.
- **Benachrichtigungen** (G28, nach Nutzerprobe): ruhiges Produktprinzip bleibt; systemweite Hinweise höchstens optional und erst nach Rückmeldung (`release/07`).
- **Abgrenzung:** „Was dich braucht“ gibt es bereits in Raster, Feature Backlog und Board (`workflow-board/33`, `sessions/34`, `app-rahmen/20`). Inbox baut darauf auf statt zweite Zählung zu führen.

## Tickets

[issues/](issues/)
