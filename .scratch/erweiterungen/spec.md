---
title: "Erweiterungen"
description: "Eine Plugin-API, über die Kern-Funktionen und Erweiterungen von Nutzern Befehle, Seiten, Einstellungen und eigene Logik in Minimap bringen."
epic: "feature-backlog"
---

# Erweiterungen

**Konzept nach dem Grilling vom 2026-12-13 · Grundlage für Spike und Umbau**

Minimap wird erweiterbar: Der Kern stellt eine Plugin-API bereit, über die eingebaute Funktionen (*Kern-Erweiterungen*) und Erweiterungen von Nutzern Befehle, Seiten, Bereiche, Einstellungen, Texte und eigene Logik beitragen. Vorbild für Lebenszyklus und Registrierung ist Obsidian (eine Einheit je Erweiterung, Beiträge, die beim Abschalten wieder freigegeben werden, abschaltbare Kern-Plugins); nicht übernommen wird Obsidians fehlende Grenze für Laufzeitrechte ohne Vertrauensfrage.

- Entscheidungen: unten (Q1–Q37), Herleitung in [01](issues/01-grilling-erweiterungen.md).
- Technischer Plan: [specs/architektur.md](specs/architektur.md).
- Research: [Zusammenfassung](research/plugin-architektur/zusammenfassung.md); das vollständige Dossier liegt lokal und ungetrackt unter `docs/research/feature-research/plugin-architecture/`.
- Grundsatzentscheidung: [ADR 0021](../../docs/adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md).
- Umsetzung in den Tickets 02–41 (Stufen siehe „Lieferstufen“). Ereignisse: [ADR 0027](../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md). Verbindungen und Erweiterungs-Host: [ADR 0024](../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) und der Plan [Kern und Client](../architecture/specs/kern-und-client.md).

## Entscheidungen (Grilling 2026-12-13)

- **Q1 Eine API:** Kern- und Nutzer-Erweiterungen nutzen dieselbe Plugin-API. Eine schwächere Abschottung ist bewusst in Kauf genommen: Zielgruppe sind Entwickler, und Erweiterbarkeit soll leicht und mächtig sein. Das weicht von der Empfehlung der Research (drei Stufen mit abgeschotteter Nutzer-Logik) ab; siehe ADR 0021.
- **Q2 Probleme:** Alle vier zählen: Funktionen lassen sich nicht abschalten; parallele Agenten kollidieren in gemeinsamen Dateien (belegt: 25 von 419 Merges mit Konflikten in `routes/all.ts`, `compose.ts`, `commands.ts` u. a., Experiment EXP-09); zu viele Dateien je Funktion; Nutzer können die App nicht erweitern.
- **Q3 Zielgruppe:** Erweiterungen von Nutzern teilen Teams über das Repository. Kein öffentliches Ökosystem, kein Store; neu bewerten nach der ersten öffentlichen Veröffentlichung.
- **Q4 Ablage:** Die Research bleibt in `docs/research/` (ignoriert); dieser Bereich hält Spezifikation und Tickets.
- **Q5 Laufzeit:** Eine Erweiterung hat einen Renderer-Teil und optional einen Haupt-Teil mit Node.
- **Q6 Sicherheitsgurte:** Die API selbst schützt die Invarianten, für ehrliche Erweiterungen (kein Sicherheitsrand, die Doku sagt das): kein Schreiben in Session-Terminals; Dateien nur über `update` mit Pflicht-`expect`; Schreiben unter `.claude/`, in `.mcp.json` und `CLAUDE.md` wird verweigert; keine Benachrichtigungs- oder Ton-API; Status immer als Wort aus dem Katalog.
- **Q7 Vertrauen:** Erweiterungen aus einem Ordner (`.minimap/extensions/`) starten erst nach einer Vertrauensfrage je Ordner, gebunden an einen Inhalts-Hash; ändert sich eine Erweiterung, fragt Minimap erneut. Eingebaute Erweiterungen fragen nicht.
- **Q8 Keine Vorrangstufe:** Nutzer-Erweiterungen erreichen alles, was Kern-Erweiterungen nutzen. Interne Teile sind als `unstable` markiert; kein Stabilitätsversprechen bis zu einer öffentlichen Veröffentlichung.
- **Q9 Ein Format:** Keine eigene deklarative Stufe. Eine Erweiterung darf nur aus Manifest und Dateien bestehen, ohne Code. Session-Vorlagen, Agent-Profile und `workflow.json` bleiben, wie sie sind.
- **Q10 Begriff:** Oberfläche und Glossar sagen *Erweiterung* (_English_: Extension); „Plugin“ nur in Bezeichnern (`definePlugin`), wegen der Verwechslung mit Claude-Code-Plugins.
- **Q11 Schalter:** Eine Liste der Kern-Erweiterungen mit Ein/Aus, zuerst für klar optionale (Inbox, Canvas, Worktrees). Sessions, Terminal, Explorer, Board, Autopilot, Rahmen und Einrichtung tragen Invarianten und bleiben fest. Der Autopilot bleibt fest, weil er Sessions ohne Klick startet und die API v1 das nicht kann (Q21); ausgeschaltet ist er je Ordner in seinem Dialog. Abschalten gibt den Bereich der Erweiterung frei, ohne Neustart; Status als Wort. (Autopilot ergänzt am 2026-12-20, siehe Nachtrag unter „Lieferstufen“.)
- **Q12 Prozesse:** Haupt-Teile von Kern-Erweiterungen laufen im Hauptprozess, Haupt-Teile von Nutzer-Erweiterungen in einem gemeinsamen *Erweiterungs-Host* (`utilityProcess`). Die API ist für beide gleich, eine Kern-Erweiterung kann später hinausziehen.
- **Q13 Eigene Oberfläche:** Erweiterungen rendern eigene Vue-Komponenten, aber nur in Behältern des Hosts: Hauptseite, Inhaltsart eines Felds, Seitenleisten-Reiter, eigener Abschnitt in den Einstellungen. Fokus, Esc, Verlauf und Ansagen übernimmt der Rahmen; der Host exportiert Bausteine und Design-Tokens. Befehle nur über die Registry; in der Statusleiste ein Eintrag je Erweiterung, ein Wort aus dem Katalog, ohne eigene Farbe; keine Benachrichtigungen.
- **Q14 Gemeinsame Bibliotheken:** Renderer-Bündel importieren `vue`, `pinia` und die Plugin-API vom Host. Erweiterungen folgen der Vue-Version des Hosts.
- **Q15 Paket:** Ein Ordner mit `extension.json` (id, Name, Version, `minAppVersion`, Einstiege `renderer`/`main`, Beiträge, Schema der Einstellungen, Texte) und fertig gebauten ESM-Bündeln. Autoren bauen mit einer Vorlage und dem Typenpaket `@minimap/extension-api`; der Host übersetzt kein TypeScript.
- **Q16 Orte und Vorrang:** eingebaut, Nutzerdaten (für alle Ordner), `.minimap/extensions/` im Repository (je Ordner, hinter Q7). IDs der Kern-Erweiterungen sind reserviert; gibt es dieselbe ID in Nutzerdaten und Repository, gewinnt die Kopie des Nutzers.
- **Q17 Erst erklären, dann starten:** Beiträge aus dem Manifest erscheinen, ohne Code der Erweiterung auszuführen; Code startet beim ersten Gebrauch. Gilt auch für Kern-Erweiterungen.
- **Q18 Einstellungen und Daten:** Einstellungen als Schema in der Einstellungsliste des Hosts; app-weite in den Nutzerdaten, je Ordner unter `.minimap/`. Daten mit `loadData`/`saveData` im eigenen Ordner der Erweiterung in den Nutzerdaten; kein `localStorage`.
- **Q19 Sprachen:** Kern-Erweiterungen liefern Deutsch und Englisch, die Typprüfung erzwingt es. Nutzer-Erweiterungen sollen beide liefern; fehlt eine Sprache, gilt Englisch, mit `lang` für Screenreader.
- **Q20 Eigener Vertrag:** Eine Erweiterung erklärt ihren Vertragsbereich `ext.<id>.*` als Valibot-Schemas. Kern-Erweiterungen laufen über `router.area`, Nutzer-Erweiterungen per MessagePort zum Erweiterungs-Host; dieselben Schemas prüfen beide Seiten. Damit fällt die Sammelstelle `routes/all.ts` weg.
- **Q21 API v1 für Haupt-Teile:** Dateien der Umgebung (`read`, `update` mit Pflicht-`expect`, Sperrliste), `follow`/`poll`, Sessions lesen und über den Ablauf „Neue Session“ mit Vorlage starten, Tickets lesen und über `writeTicket` schreiben, Befehle, Einstellungen, Daten, Logger, aktiver Ordner. Nicht in v1: PTY, Agent-Provider-Port, rohes Git.
- **Q22 Abhängigkeiten:** `provides`/`uses` im Manifest, typisiert, Start in Abhängigkeitsfolge, Zyklen verboten; fehlt eine, steht die Erweiterung als „braucht X“ (_English_: needs X).
- **Q23 Fehler:** Der Erweiterungs-Host startet nach einem Absturz einmal neu; danach wird die fehlerhafte Erweiterung mit einem Grund aus einer geschlossenen Menge abgeschaltet und leise im Fenster gemeldet. Abgesicherter Start ohne Nutzer-Erweiterungen über Menü und Kommandozeilen-Schalter. Abschalten, nie deinstallieren; Einstellungen bleiben.
- **Q24 CLI:** Jeder beigetragene Befehl hat eine stabile, namensräumige ID, damit die CLI ([the-minimap-cli](../the-minimap-cli/spec.md)) ihn ohne Code je Erweiterung anbieten kann. Anforderung an die Befehls-Registry, die CLI bleibt ihr eigener Bereich.
- **Q25 Agenten bauen Erweiterungen:** Session-Vorlage „Neue Erweiterung“ mit API-Doku und Gerüst, dazu ein Entwicklermodus mit Neuladen und Ladefehlern als Wörter. Späte Stufe nach dem Lader.
- **Q26 Reihenfolge:** siehe unten „Lieferstufen“. Kein Umzug in `features/`-Ordner (architecture/76 gilt weiter). Neue Funktionen (Kosten, GitHub) entstehen ab Stufe 3 als Erweiterung.
- **Q27 Versionen:** `minAppVersion`, `unstable`-Marken, kein Semver-Versprechen vor einer öffentlichen Veröffentlichung; jede Änderung der API steht in `docs/breaking-changes.md`.
- **Q28 Ergebnisse:** dieser Bereich, ADR 0021, *Erweiterung* im Glossar.

## Entscheidungen (17. Dezember 2026): Ereignisse und Werkzeuge für Agenten

Vom Nutzer entschieden: typisierte Ereignisse nur zum Lesen, live plus Journal mit Cursor, Werkzeuge für Agenten im MCP-Server der App. Die Einzelheiten darunter sind Vorschläge des Orchestrators, offen zur Abnahme.

- **Q29 Ereignisse lesen, Befehle handeln:** Der Kern veröffentlicht eine geschlossene Liste von *Ereignissen*, jedes mit Valibot-Schema im Vertrag (ADR 0014). Beispiele: Session-Status geändert, Session beendet, Ticket verschoben oder angelegt, Datei der Umgebung geändert, Terminal beendet, Umgebung geöffnet oder geschlossen, Erweiterung an oder aus. Ereignisse melden, was geschah; sie greifen nicht ein. Es gibt keine Hooks, die eine Aktion verhindern oder Daten ändern. Wer handeln will, ruft einen Befehl oder eine Funktion der API v1 auf. So bleiben die Invarianten im Kern (nie zwei Schreiber in einer Session, Status als Wort). ADR 0027.
- **Q30 Ein Strom über jede Verbindung:** Ereignisse sind Einträge des Vertrags mit `clients` (ADR 0024). Fenster, Erweiterungs-Host und später ein lokaler Client wie die CLI abonnieren sie über denselben Weg (`evt` im Strom der Verbindung). Kern-Erweiterungen nutzen dieselbe API wie Nutzer-Erweiterungen (Q1). Ein Abo endet mit seinem `Scope`.
- **Q31 Name, Schema, Fassung:** Ein Ereignis heißt `<bereich>.<was-geschah>` in der Vergangenheit, zum Beispiel `session.status-changed` oder `ticket.moved`. Es trägt `id` (fortlaufend je Start, mit Startkennung), `at` (Zeit) und eine Nutzlast, die nur Kennungen und Wörter aus geschlossenen Mengen enthält. Inhalte wie Text, Terminal-Ausgabe oder Dateiinhalte stehen nicht darin; sie werden über die API gelesen. Eine Änderung an der Nutzlast steht in `docs/breaking-changes.md` (Q27).
- **Q32 Eigene Ereignisse von Erweiterungen:** Eine Erweiterung darf eigene Ereignisse unter `ext.<id>.*` erklären, mit Schema im Manifest wie ihren Vertrag (Q20). Andere Erweiterungen abonnieren sie über `uses` (Q22). Ereignisse des Kerns kann eine Erweiterung nicht senden.
- **Q33 Journal mit Cursor:** Neben dem Live-Strom schreibt der Kern jedes Ereignis in ein Journal unter den Nutzerdaten. Es ist eine Datei mit JSON-Zeilen je Tag und hält höchstens 7 Tage und 50 MB; Ältestes fällt zuerst weg. Wer verpasst hat, liest ab einem Cursor (`events.since(cursor)`). Ist der Cursor älter als das Journal, lautet die Antwort `reason: 'expired'`; der Client liest dann den Stand neu, wie nach einem Wiederverbinden (ADR 0024). Die CLI liest das Journal auch ohne laufende App direkt aus der Datei (the-minimap-cli). Das Journal ist eine Hilfe für Integrationen, keine Quelle der Wahrheit: Der Stand steht weiter in Dateien, SQLite und bei Claude Code.
- **Q34 Ruhe und Last:** Ereignisse mit hoher Frequenz sind keine Ereignisse. Terminal-Ausgabe und Tastendrücke gehören nicht dazu. Dateiänderungen kommen gebündelt wie beim Wächter. Ein Abonnent, der nicht nachkommt, wird getrennt und liest über den Cursor nach („lieber trennen als Ereignisse auslassen“, ADR 0024).
- **Q35 Werkzeuge für Agenten über MCP:** Ein Werkzeugsatz „extensions“ läuft als eigener MCP-Server über stdio, wie der Server „studio“ (design-studio/24). Er wird nur per `--mcp-config` an Sessions gegeben, die aus der Vorlage „Neue Erweiterung“ starten oder für die der Nutzer ihn freigibt. Die Konfiguration von Claude Code bleibt unberührt: keine Hooks, kein Eintrag in `.mcp.json`. Werkzeuge:
  - `scaffold_extension`: legt das Gerüst aus der Vorlage von 09 an;
  - `validate_manifest`: prüft `extension.json` mit dem Valibot-Schema und gibt Gründe als Wörter zurück;
  - `build_extension`: baut die ESM-Bündel;
  - `reload_extension`: lädt im Entwicklermodus neu;
  - `extension_status`: liefert Ladefehler und Zustand als Wörter;
  - `describe_api` und `list_events`: geben die API v1 und den Ereigniskatalog als Daten aus der Laufzeitbeschreibung des Vertrags zurück, nicht als Freitext.
- **Q36 Grenzen der Werkzeuge:** Geschrieben wird nur in den Ordner der einen Erweiterung (`.minimap/extensions/<id>/` oder `userData/extensions/<id>/`), mit den Gurten aus Q6. Die Werkzeuge starten keine Sessions und schreiben in kein Terminal. Bauen läuft mit der Vorlage im Ordner der Erweiterung, nicht im Repository von Minimap. Eine so gebaute Erweiterung braucht vor dem ersten Start dieselbe Vertrauensfrage (Q7). Ausnahme ist der Entwicklermodus für einen Ordner, den der Nutzer ausdrücklich als Entwicklungsordner wählt.
- **Q37 Reihenfolge:** Ereigniskatalog und Journal entstehen vor der API v1 (09); `events` ist dort Teil der API. Die MCP-Werkzeuge kommen mit dem Autoren-Weg (13), nach Lader, Vertrauensfrage und Erweiterungs-Host.

## Lieferstufen

| Stufe | Inhalt | Tickets |
|---|---|---|
| 1 | Spike: typisierte Registries aus einer Liste, mit der Inbox (EXP-04); Ergebnis: [spike-02](research/spike-02.md) | 02 |
| 2 | Erweiterungs-Host im Kern mit leerer Liste | 03 |
| 3 | Systemmonitor als erste Kern-Erweiterung (Entscheidung 2026-12-17, siehe Nachtrag) | 04 |
| 4 | Routen und Zusammenbau je Erweiterung (Ende der Konflikte in `all.ts` und `compose.ts`); Behälter für die Inbox | 05 |
| 5 | Clickdummy und Einstellungsseite mit Liste der Kern-Erweiterungen; Inbox, Canvas und Worktrees als Kern-Erweiterungen; Behälter für Ribbon und Seitenleiste | 06, 07, 08, 18 |
| 5b | Ereigniskatalog im Vertrag; Journal mit Cursor | 14, 15 |
| 6 | API v1 mit `events` und Typenpaket; Lader für Nutzer-Erweiterungen; Vertrauensfrage; Erweiterungs-Host-Prozess; eigene Ereignisse der Erweiterungen; Ereignisse vollständig | 09, 10, 11, 12, 16, 20 |
| 7 | Autoren-Weg für Agenten mit MCP-Werkzeugsatz „extensions“ („Neue Erweiterung…“ in der Befehlspalette, 21, ist am 2026-12-18 in 32 aufgegangen) | 13, 17 |
| 8 | Nach dem Review vom 18. Dezember 2026, nebeneinander: Probe „Entfernen“ automatisiert; eine Prüfung je Erweiterung und kein `provides` im Manifest; übriges Aufräumen | 22, 23, 34 |
| 9 | In dieser Folge: ein Beschreiber für Kern und Nutzer; Schalter mit Vorgabe (`pluginSwitches`); Kern-Erweiterungen auf API v1; Fähigkeiten statt Einzel-Haken | 25, 37, 19, 26 |
| 10 | Prüf-Domäne des Workflows ohne Inbox und Klärung Autopilot nebeneinander (Autopilot bleibt fester Kern, 33; Nachtrag 2026-12-20), dann Fähigkeiten im Hauptprozess über den Erweiterungs-Host, dann Texte der Inbox im Hauptprozess (41, Nachtrag 2026-12-20); danach Behälter für Nutzer-Erweiterungen in dieser Folge: Menü, Kürzel, Statuswort; Ribbon, Seitenleiste, Einstellungsabschnitt; Inhaltsarten der Felder | 27, 33, 35, 41, 28, 29, 24 |
| 11 | Weitere Kern-Erweiterungen in dieser Folge: Erweiterungs-Entwicklung (standardmäßig aus, mit `session-tools`), Design-Studio vorbereiten (Chat-Vorschau im Kern, Kanten lösen), Design-Studio in die Erweiterung, Assistenten des Studios | 32, 30, 36, 31 |
| 12 | Folgetickets aus dem Review der Pläne, nicht Teil des Laufs der Stufen 8 bis 11: Glieder von `core` in die API heben; Kern-Tests ohne Inbox-Fakes; Port `autopilotQuestions` der Inbox prüfen oder entfernen (aus 33) | 38, 39, 40 |

Reihenfolge der Umsetzung ab Stufe 8 (Stand 2026-12-20), jeweils nach den Kanten unter **Blocked by**: 22, 23 und 34 nebeneinander → 25 → 37 → 19 → 26 → 27 und 33 nebeneinander → 35 → 41 → 28 → 29 → 24 → 32 → 30 → 36 → 31. Danach 38 und 39; 40 nach 27.

**Nachtrag 2026-12-17 (nach Spike 02):** Der Plan hält ([spike-02.md](research/spike-02.md)). Die Inbox ließ sich nicht sauber herausnehmen (12 fremde Dateien unter `src/`, 13 Tests); darum wird der Systemmonitor die erste Kern-Erweiterung (04), und die Inbox zieht in 08 um, nachdem 05 die Behälter (Ribbon, Seitenleiste, Statusleiste, Suchquellen, Tray, `uiCommands`, Beispieldaten, `uses`/`provides`) geschaffen hat. Q11 nennt die Inbox weiter als klar optional. Die Abweichungen gehen in 03 bis 05 ein.

**Nachtrag 2026-12-20 (nach Spike 33):** Die Klärung Autopilot ([spike-33.md](research/spike-33.md)) empfahl (b) unter zwei Bedingungen, sonst (c). **Entschieden (Nutzer, 2026-12-20):** Variante (c): Der Autopilot bleibt vorerst fester Kern; nach 27, 35 und 38 wird neu entschieden. Kein Umbau in diesem Lauf. Übernommen ist der Wortlaut aus der Notiz:
- **Q11** nennt den Autopilot unter den festen Teilen: „Der Autopilot bleibt fest, weil er Sessions ohne Klick startet und die API v1 das nicht kann (Q21); ausgeschaltet ist er je Ordner in seinem Dialog.“
- **Stufe 10:** „Autopilot bleibt fester Kern (33)“ statt der offenen Klärung.
- Die fünf Folgetickets für (b) werden nicht angelegt. Der Port `autopilotQuestions` der Inbox hat im Produkt keinen Adapter; ob er bleibt, klärt [40](issues/40-port-autopilot-questions-der-inbox-pruefen-oder-entfernen.md) (Stufe 12). Das feste Feld `autopilot` im Tray (`AppTray`) darf bleiben.

**Nachtrag 2026-12-20 (Entscheidungen zu 27, 35 und `/mcp/inbox`):** Der Nutzer hat am 2026-12-20 drei Fragen aus der Umsetzung von 27 und 35 entschieden:
1. **Probe „Entfernen“ der Inbox (27):** Kriterium 7 von [27](issues/27-pruef-domaene-des-workflows-von-der-inbox-loesen.md) ist verengt: Die vier Muster stehen nicht unter den Ausnahmen, und keine Datei der Prüf-Domäne bricht in der Probe (27, Entscheidung 6). Die übrigen Brüche der Probe `inbox` löst das neue Ticket [41](issues/41-texte-der-inbox-im-hauptprozess.md):
   - vier Dateien unter `src/main/agent-inbox/` lesen künftig die Texte aus einem Katalogteil des Kerns;
   - zwei Dateien des Klickdummys `.scratch/mcp-server/prototype/einstellungen/` stehen mit Grund in der Liste.
   41 läuft in Stufe 10 nach 35 und vor 32 (Folge 35 → 41 → 28).
2. **`unavailable` über den Host (35):** `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte oder der Host meldet, dass der Code der Methode sicher nicht lief (z. B. `load-failed`, Teil vor dem Aufruf abgeschaltet). Das steht in [35](issues/35-haupt-faehigkeiten-ueber-den-erweiterungs-host.md), Entscheidung 2 und Kriterium 5, und unten in Punkt 7.
3. **`/mcp/inbox` startet mit der Inbox (41):** Der Server startet beim ersten offenen Ordner oder bei der ersten Route der Inbox, nicht mit der App (Q17). Ohne offenen Ordner zeigt die Gruppe „MCP-Server“ ihn als *nicht verfügbar*. Dazu kommen ein Eintrag in `docs/breaking-changes.md` und ein Test, der den späten Start festhält (41, Entscheidung 4; Punkt 8 unten).

## Nachtrag (18. Dezember 2026): Review der Erweiterungs-Architektur

Nach dem Lauf PR #49 wurde die Architektur der Erweiterungen am Code geprüft (Review vom 18. Dezember 2026; unter `docs/review/` liegt dazu keine Datei, die Befunde stehen mit Pfaden in den Tickets 22–35). Zwei Versprechen hält der Code noch nicht: Q1 (eine API) und Q8 (Nutzer erreichen, was der Kern nutzt). Daraus folgen die Stufen 8 bis 11.

1. **Zwei Systeme statt einer API.** Der Kern nutzt `definePlugin`, `defineMainPlugin` mit `parts` und `defineRendererPlugin` mit 12 Behältern. Nutzer haben `extension.json`, `ExtensionModule` und `ExtensionApi` mit Seiten und Befehlen. Den Zweig `origin: 'user'` in `definePlugin` nutzen nur Tests. → [25](issues/25-ein-beschreiber-fuer-kern-und-nutzer.md), danach [19](issues/19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md).
2. **`contributes.paneKinds`** im Manifest wird geprüft, aber nirgends verdrahtet. → [24](issues/24-inhaltsarten-fuer-nutzer-erweiterungen.md).
3. **Behälter fehlen für Nutzer.** Ribbon, Seitenleiste, Statusleiste, Menü und Kürzel erreichen Nutzer-Erweiterungen nicht; ihre Befehle stehen nur in der Suche. Einstellungen aus dem Schema stehen in der Liste der Erweiterungen, ein eigener Abschnitt fehlt (Q13). → [28](issues/28-befehle-menue-kuerzel-und-statuswort-fuer-nutzer-erweiterungen.md), [29](issues/29-ribbon-seitenleiste-und-einstellungsabschnitt-fuer-nutzer-erweiterungen.md).
4. **Einzel-Haken nach Maß einer Erweiterung:** `agentDelivery`, `reviewInbox`, `agentProfiles` und `worktreeView` nach „die erste gewinnt“, dazu `ticketHints` mit der Prop `ticket.worktree`. → [26](issues/26-faehigkeiten-statt-einzel-haken.md): Der Kern erklärt *Fähigkeiten*, Erweiterungen bieten sie an; `review-threads` kommt mit 27, der Weg für Nutzer im Hauptprozess mit [35](issues/35-haupt-faehigkeiten-ueber-den-erweiterungs-host.md).
5. **Der Kern-Workflow importiert die Domäne der Inbox** (Haupt, shared und Renderer; fallow erlaubt es). Das Board ist fester Kern, die Inbox optional (Q11). → [27](issues/27-pruef-domaene-des-workflows-von-der-inbox-loesen.md).
6. **Die Probe „Entfernen“ ist Handarbeit.** → [22](issues/22-probe-entfernen-automatisiert.md), als CI-Job je Kern-Erweiterung.
7. **Kleinkram:** `checkPlugin` in vier Ableitungen; `startMainPlugins` nur in Tests; `provides` im Manifest ohne Leser; Gründe in Architektur §4 anders als `FAILURE_REASONS`; das Typenpaket trägt Typen des Kerns weiter; drei Listen nach Reihenfolge statt nach `id`. → [23](issues/23-aufraeumen-nach-dem-review.md) (`checkPlugin`, `provides`; blockiert 25), [34](issues/34-aufraeumen-startfunktion-gruende-typenpaket.md) (der Rest), die Listen nach [19](issues/19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md).
8. **Kandidaten für Kern-Erweiterungen aus `routeAll`:** Design-Studio, die Assistenten des Studios (Interviews, Personas, Ideen, Recherche; sie liegen schon im Studio) und die Erweiterungs-Entwicklung, diese standardmäßig aus. Der Autopilot nur als Klärung, weil er Sessions ohne Klick startet und die API v1 das nicht kann (Q21). → [30](issues/30-design-studio-als-kern-erweiterung.md), [31](issues/31-studio-assistenten-als-kern-erweiterung.md), [32](issues/32-erweiterungs-entwicklung-als-kern-erweiterung.md), [33](issues/33-klaerung-autopilot-als-erweiterung.md).

Tickets 22–35 am 2026-12-18 vom Nutzer abgenommen, alle Empfehlungen übernommen. Was die Antworten oben ergänzt:

- **Fähigkeiten (zu Q1, Q8, Q22):** Neben Beiträgen (viele, addiert) gibt es *Fähigkeiten* des Kerns: `message-delivery`, `agent-directory`, `worktree-view` (26), `review-threads` (27), `trust-exemption` und `session-tools` (32), `visual-check` und `design-studio.tabs` (36). Bei einer Fähigkeit mit einem Anbieter gilt der erste der Liste, die übrigen stehen mit dem Wort „steht zurück“. Nutzer-Erweiterungen bieten zuerst die Renderer-Fähigkeiten an (26), die im Hauptprozess über den Erweiterungs-Host (35, dort nur `message-delivery`); erreicht ein Aufruf den Host nie, ist das `unavailable`, und der Kern verhält sich wie ohne Anbieter (Ausnahmen und Genaueres im Abschnitt „Entscheidungen nach dem Review der Pläne“, Punkt 7).
- **Manifest (zu Q15, Q22):** `provides` ist kein Feld des Manifests mehr (23); `provides`/`uses` in Q22 meint Dienst und Nutzung. Fähigkeiten stehen in einem eigenen Feld `capabilities` (26). `contributes.paneKinds` wird verdrahtet, nicht gestrichen (24, nach 25).
- **Ausnahme nur für den Kern (zu Q7, Q8):** Die Ausnahme von der Vertrauensfrage für den Entwicklungsordner darf nur eine Erweiterung mit `origin: 'core'` anbieten (`trust-exemption`, 32); bietet eine Nutzer-Erweiterung sie an, weist der Host sie ab. Benannte Ausnahme von Q8.
- **Namen (zu Q1, Q24):** Kollidiert der Name einer Nutzer-Erweiterung mit einem im Register, steht nur sie mit dem neuen Grund `name-conflict`, die übrigen laufen (25). Befehle aus dem Manifest werden `uiCommands`, mit `menu` zu `menuCommands` (25, 28); „Gehe zu“ eines Ribbon-Bereichs heißt `<id>.go-<bereich>` (29). Bei Kürzeln und Endungen gewinnt der Kern, dann die frühere in der Folge Nutzerdaten → Ordner (24, 28).
- **Schalter (zu Q11):** Der Zustand je Kern-Erweiterung heißt `pluginSwitches` und überschreibt eine Vorgabe aus den Daten; `disabledPlugins` wird übernommen ([37](issues/37-schalter-mit-vorgabe-pluginswitches.md), aus 32 herausgelöst). Design-Studio ist standardmäßig an (36), Erweiterungs-Entwicklung aus (32). Der Workflow-Assistent bleibt im Kern (31).

## Entscheidungen nach dem Review der Pläne (2026-12-18)

Ein Review aller Pläne der Tickets 19 und 22–35 fand Widersprüche zwischen den Plänen und offene Fragen. Der Nutzer hat am 2026-12-18 alle Empfehlungen übernommen; die Einzelheiten stehen in den Plänen der Tickets.

1. **`core` als benannte Ausnahme von Q8:** Kern-Erweiterungen bekommen im Haupt-Teil neben der API v1 das interne Glied `core` (`@internal`, nie im Typenpaket, nur `origin: 'core'`; [19](issues/19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md)). Ein Test mit Erlaubnisliste (`ALLOWED` in `tests/lint/core-glieder.test.ts`, Muster aus 34) begrenzt, welche Glieder jede Kern-Erweiterung nutzt; ein neues Glied kommt nur mit Eintrag und Begründung dazu (gepflegt in 31, 32, 36). Das Folgeticket [38](issues/38-glieder-von-core-in-die-api-heben.md) hebt Glieder in die API, wo Nutzer sie erreichen sollen.
2. **Eine Fähigkeit `session-tools`** (Haupt, Regel „viele“: `start`, `bind`, `cancel`, `wake`) gibt Sessions ihre MCP-Werkzeugsätze. Sie ersetzt die geplanten `studio-tool` und `extension-tools`, entsteht in 32, und das Studio meldet sich in 36 nur als Anbieter an.
   - **Entschieden (Nutzer, 2026-12-18):** `session-tools` ist `OFFERED_BY: 'core'`; vorerst bieten nur Kern-Erweiterungen Werkzeugsätze für Sessions an. Die Öffnung für Nutzer ist eine spätere eigene Entscheidung (Q35/Q36). Bietet eine Nutzer-Erweiterung `session-tools` an, ist ihr Manifest `invalid-manifest` mit Pfad `capabilities` (Kriterium in 32; 30, 36).
3. **Reiter des Studios über eine Fähigkeit:** Kein allgemeiner Weg `containers`/`offers`. Die Reiter kommen über die Fähigkeit `design-studio.tabs` (Renderer, Regel „viele“, im Namensraum der Erweiterung; der Eintrag im Katalog gehört dem Kern, gelesen wird sie nur vom Studio). Nutzer-Erweiterungen bieten sie wie jede Renderer-Fähigkeit an (Q8); einen Dienst über `uses` erreichen Renderer-Teile von Nutzern nicht. Schnittstelle in 36, genutzt von 31.
   - **Entschieden (Nutzer, 2026-12-18):** Nur Kern-Erweiterungen erklären Fähigkeiten im eigenen Namensraum (wie `design-studio.tabs`). Nutzer-Erweiterungen dürfen solche Fähigkeiten anbieten (etwa einen Reiter beitragen), aber keine eigenen erklären. Ob und wie Nutzer eigene erklären, klärt Folgeticket [38](issues/38-glieder-von-core-in-die-api-heben.md) (36, 38).
4. **`visual-check`:** Die Prüfspalte fragt die Renderer-Fähigkeit `visual-check` (vorher als `check-tab` geplant), mit gesetztem `OFFERED_BY`; Anbieter ist das Studio (36).
5. **Keine Behälter `titleBarItems`/`backlogActions`:** Der Knopf „Interview“ sollte über `ticketHints` oder `pageAside` kommen. Beim Einarbeiten passte keiner von beiden (die Knöpfe hängen an keinem Ticket, `pageAside` gehört zur eigenen Seite einer Erweiterung); 31 legt darum fest: Die Knöpfe in Titelzeile und Kopf des Feature Backlogs entfallen, der Einstieg ist der Reiter „Interview“ im Studio. Kleine Produktänderung mit Eintrag in `docs/breaking-changes.md`.
   - **Entschieden (Nutzer, 2026-12-18):** Die Knöpfe „Interview“ in Titelzeile und Kopf des Feature Backlogs entfallen; Einstieg nur über den Reiter „Interview“ im Studio. Eintrag in `docs/breaking-changes.md` im Plan von 31; die `expect`-Zeile `FeatureList.test.ts:148` ist zeilengenau erlaubte Ausnahme der Testregel (Punkt 9). 31 steht wieder auf `ready-for-agent`.
6. **Rollenwahl ohne Inbox:** Läuft kein Anbieter von `agent-directory`, nutzen „Neue Session“ und das native Team Rückfall-Vorgaben des Kerns; Kriterium 5 von 26 („wie heute“) hält.
7. **`unavailable` genauer (zum Nachtrag oben):**
   - `review-threads`: Antwortet `root` mit `unavailable`, verhält sich der Workflow wie bei einer gescheiterten Zuordnung (keine Wurzel, keine Notizen im Ordner des Fensters), nicht wie ohne Anbieter (27).
   - Haupt-Fähigkeiten über den Host: `unavailable` nur, wenn der Aufruf den Host nie erreichte. Lief die Frist nach dem Senden ab oder stürzte der Host danach ab, gilt für eine schreibende Methode (`writes: true`) ihr eigener Grund für „vielleicht“; bei `message-delivery` wird `uncertain` im Workflow zu `unknown` (35, Entscheidung 2).
   - **Entschieden (Nutzer, 2026-12-20):** `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte oder der Host meldet, dass der Code der Methode sicher nicht lief (z. B. `load-failed`, Teil vor dem Aufruf abgeschaltet) (35, Entscheidung 2 und Kriterium 5).
   - **Entschieden (Nutzer, 2026-12-18):** 35 öffnet nur `message-delivery` für Nutzer; `review-threads` bleibt `OFFERED_BY: 'core'`, obwohl seine Haupt-Seite asynchron ist (35, Entscheidung 3; 27, Entscheidung 5). Asynchrone Methoden machen eine Haupt-Fähigkeit nicht von selbst für Nutzer offen; jede Öffnung ist eine eigene Entscheidung.
8. **Brüche** stehen je mit Eintrag in `docs/breaking-changes.md` im Plan des Tickets: `activation.events` (19); der Schalter der Liste schaltet Nutzer-Erweiterungen wirklich aus, als Fehlerbehebung (25); `TicketChange` schmal (34); Entwicklermodus nach dem Update aus (32); Knöpfe „Interview“ in Titelzeile und Backlog entfallen (31); `/mcp/inbox` startet mit der Inbox, nicht mit der App (41, Nachtrag 2026-12-20).
9. **Eine Testregel in einer Fassung** (ersetzt jede Fassung mit `git diff -G expect`, in 25, 26, 27, 34 und 31; neu in 37 und 39): In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt. Prüfweg: `git diff <base> -U0 --diff-filter=MD -- <ordner> | grep -E '^-[^-].*\bexpect\('` ohne Treffer. Zeilengenaue Ausnahmen nennen die Tickets (26: `probe.test.ts`; 27: der ausgelagerte Fall aus `ReviewChat.test.ts`; 31: `FeatureList.test.ts:148`).
   - **Entschieden (Nutzer, 2026-12-20):** Die Testregel („keine expect-Zeile in bestehenden Testdateien entfernen oder ändern“) gilt gegenüber `main`. Testdateien, die erst in diesem Lauf entstanden sind, dürfen geändert werden; jede Änderung wird im Ticket zeilengenau begründet. Gilt rückwirkend für 26 und für alle folgenden Tickets.
10. **Schnitte:** 21 ist in 32 aufgegangen. 30 bereitet nur vor (Chat-Vorschau und Gäste in eine Kern-Zone, Kanten lösen, keine sichtbare Änderung); der Umzug in die Erweiterung ist [36](issues/36-design-studio-in-die-erweiterung-umziehen.md). `pluginSwitches` ist ein eigenes Ticket [37](issues/37-schalter-mit-vorgabe-pluginswitches.md), vor 19, 24, 28, 29 und 32 (Kante auch nach 19, weil der Plan von 19 `pluginSwitches` voraussetzt). Die Inbox-abhängigen Kern-Tests stehen in der Probe „Entfernen“ (22) begründet in `except`; [39](issues/39-kern-tests-ohne-inbox-fakes.md) baut sie um.

## Getragene Risiken

- Code von Nutzer-Erweiterungen läuft mit Node (Haupt-Teil) bzw. im App-Fenster (Renderer-Teil). Die Sicherheitsgurte aus Q6 halten ehrliche Erweiterungen, nicht böswillige. Der Renderer-Teil kann `window.minimap` ganz nutzen, auch `terminal.write` für Sessions, die das eigene Fenster hält (Research E-168). Schutz geben die Vertrauensfrage (Q7), der Vorrang lokal vor geteilt (Q16) und der abgesicherte Start (Q23).
- Obsidian zeigte 2026, dass geteilte Ordner mit Plugins ein Weg für Schadcode sind; deshalb Q7 als Pflicht vor jedem Start aus einem Repository.
- Eine API ohne Vorrangstufe bindet das Kernteam an Teile, die Erweiterungen nutzen; Q8 und Q27 halten das bis zur Veröffentlichung offen.

## Integration von App, Kern und Erweiterungen

[Gemeinsamer Implementierungsplan und Reihenfolge](../architecture/specs/plugin-app-core.md) · [Architekturreview](../architecture/research/plugin-app-core/README.md)

Der Plan [App-Rahmen als reine Hülle](../oberflaechen-architektur/specs/app-rahmen-als-huelle.md) (24.12.2026, Stufe design) schlägt vor, dass auch die festen Kernbereiche sich über `definePlugin` anmelden und Ansichten ein Register mit Typ-ID bekommen. Er schärft Q11 und berührt Ticket 38; beschlossen ist davon erst, was dort unter „Entscheidungen“ steht.

- [42 · Live-Ereignisse beim Nachlesen einmal zustellen](issues/42-nachlesen-ohne-verlust.md)
- [43 · Abonnement nach einem Transportfehler erneut anmelden](issues/43-abonnement-neuversuch.md)
- [44 · Pflichtprüfungen beim Hostwechsel erhalten](issues/44-pflichtpruefung-hostwechsel.md)
- [45 · Gepufferte Ereignisse geordnet an aktive Empfänger liefern](issues/45-aktivierung-in-eingangsfolge.md)
- [46 · Anbieter nach Zielumgebung auswählen](issues/46-anbieter-je-umgebung.md)
- [47 · Beschreiber, Verträge und Schalter zusammenführen](issues/47-gemeinsamer-beschreiber.md)
- [48 · Aktivierung, Filter und Pflichtprüfungen im Host verbinden](issues/48-host-lebenszyklus.md)
- [49 · Anbieter und Aktivierungsstatus im Fenster angleichen](issues/49-renderer-und-anbieter.md)
- [50 · Lesen und Eingreifen für Erweiterungen verbindlich abgrenzen](issues/50-leserecht-und-eingriff.md)
- [51 · Reine Anzeigen ohne Eingriffsmöglichkeit anbinden](issues/51-lesende-projektion.md)
