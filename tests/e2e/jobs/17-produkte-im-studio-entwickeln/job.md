# Job 17: Produkte im Studio entwickeln

> Wenn ich eine Produktidee prüfen will, will ich sie im Studio mit Interviews, Forschungsnotizen und Personas bis zur spielbaren Version entwickeln, damit ich auf Belegen aufbaue statt auf Vermutungen.

`describe` je Use Case: `Produkte im Studio entwickeln › <Use Case>`. Herkunft der Fälle: die früheren Fälle 71–79 der Stufe `fake` aus PR #71 (design-studio/28, agents-actors-and-personas/29–33, 36–38).

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht ohne `.minimap/studio/`.

Die Journey zu Use Case 10 kopiert Designsysteme und einen verknüpften Prototyp aus `fixtures/design-systems/` nach `.minimap/studio/`; das Aufräumen ist dasselbe.

`ausgangslage.mjs` löscht vor und nach jeder Journey `.minimap/studio/` in Nordlicht (Ideen mit ihren Versionen, Personas) und die Studio-Dateien im Profil der App (`studio.json`, `studio-handoffs.json`, `research-pool.json`, `persona-evidence.json`, `persona-drafts.json`, `studio-interviews.json`, `browser-tabs.json`) und stellt die Seitenleiste wieder auf „Dateien“. `placePersona(id, name)` legt eine Persona im ersten Format (`schema: 1`) von außen an.

Die Journey zu Use Case 11 legt den Prototyp „Anmeldung“ (Datei `.minimap/studio/anmeldung.html`), einen gesendeten Auftrag an die Session des Agenten in `studio-handoffs.json` und `mcp-agent.json` im Testprofil an; `afterEach` beendet den nachgebauten Agenten und löscht `mcp-agent.json`.

Ersatzteile: Der Clickdummy entsteht mit der Ersatz-CLI; die Rückfrage zur Freigabe des Anbieters ist ein Dialog des Systems, den `withDialogs` beantwortet.

## 1. Idee zur spielbaren Version entwickeln

Datei: `idee-zur-spielbaren-version.e2e.mjs`

- **Auslöser:** „Idee ausprobieren“ im Studio, Idee und Rückmeldung eingeben, „Clickdummy erstellen“ und „Nächste Version erstellen“.
- **Ergebnis:** Spielbare Clickdummys v1 und v2 im Studio, v2 nach der Rückmeldung; der Verlauf öffnet beide wieder.
- **Grenzen:** Rückfrage des Systems, IPC, Ersatz-CLI, Gast-Webview des Studios.

### Journey: Die Idee wird in v2 spielbar, und der Verlauf öffnet beide Versionen wieder

1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“ → Ansicht „Idee ausprobieren“, „Parallel recherchieren“ aus.
2. Idee eingeben, „Parallel recherchieren“, „Clickdummy erstellen“, Rückfrage erlauben → v1 fragt beim Dateiwechsel „Entwurf verwerfen?“; eine Rückfrage des Systems.
3. Rückmeldung eintippen, die Erkenntnis der Recherche „Ins Feedback übernehmen“ → „Recherche abgeschlossen“, die Erkenntnis steht in der Rückmeldung.
4. „Nächste Version erstellen“, Rückfrage ablehnen → „Nicht freigegeben“, Rückmeldung und Verlauf unverändert.
5. „Erneut versuchen“, erlauben → v2 behält den Entwurf beim Dateiwechsel.
6. Verlauf → „v1 → v2“ mit der Rückmeldung.
7. „Version 1“ im Verlauf → v1 fragt wieder nach.
8. „v1 → v2“ im Verlauf → v2 behält den Entwurf wieder.

## 2. Ideation-Interview führen

Datei: `interview-fuehren.e2e.mjs`

- **Auslöser:** „Idee ausarbeiten“ in der Titelleiste, Nachrichten senden, Abschnitt bearbeiten.
- **Ergebnis:** Das Interview mit Entwurf und ungesendeter Antwort übersteht einen Neustart; der Anbieter wird je Interview einmal freigegeben.
- **Grenzen:** Fenstergröße, Rückfrage des Systems, IPC, `studio-interviews.json` im Profil, Neustart.

### Journey: Das Interview geht nach dem Neustart mit Entwurf, Gespräch und ungesendeter Antwort weiter

1. Umgebung Nordlicht öffnen, im schmalen Fenster (1030×820) „Idee ausarbeiten“ in der Titelleiste → Interview mit fokussiertem Eingabefeld, „Senden“ ganz sichtbar, nichts läuft seitlich über; das Studio steht in der Seitenleiste.
2. Idee eingeben, Enter, Rückfrage ablehnen → die Idee steht lokal im Feature-Entwurf, „Erneut versuchen“.
3. „Erneut versuchen“, erlauben → „Welche Richtung möchtest du verfolgen?“ im Gespräch.
4. „Später sortieren“ antworten → „Was ist heute das Problem?“ ohne weitere Rückfrage (zwei insgesamt).
5. Antwort eintippen, Abschnitt „Idee“ bearbeiten und speichern → der Entwurf zeigt die neue Idee, die Antwort bleibt im Feld.
6. App neu starten, „Idee ausarbeiten“, das Interview fortsetzen → Entwurf, Gespräch und ungesendete Antwort sind wieder da.

## 3. Forschung lokal sammeln

Datei: `forschung-lokal-sammeln.e2e.mjs`

- **Auslöser:** „Research“ im Studio, „Notiz anlegen“ mit der Tastatur.
- **Ergebnis:** Die Notiz liegt nur im Profil und übersteht den Neustart; das Projekt bleibt Byte für Byte gleich.
- **Grenzen:** Dateisystem (Profil und Projekt), IPC, Neustart, keine Rückfrage des Systems.

### Journey: Die Beobachtung bleibt im Profil, öffnet sich nach dem Neustart und ändert nichts im Projekt

1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“, Idee eingeben, „Clickdummy erstellen“ erlauben → „Version 1“ im Verlauf, der Clickdummy steht im Studio.
2. Rückmeldung eintippen, „Research“ → Research-Pool.
3. Nur mit der Tastatur: „Notiz anlegen“, Art „Beobachtung“, Quelle „B-02“, Wortlaut, „Speichern“ → die Notiz ist offen; `research-pool.json` im Profil enthält ihr Prüfzeichen.
4. „Zurück“ → Rückmeldung, Version 1 und Clickdummy unverändert; keine Datei in Nordlicht geändert; keine Rückfrage.
5. App neu starten → Nordlicht ist wieder offen, vorn wieder das Studio.
6. Studio, „Research“, Zuordnung „Ohne Persona“ → „1 ohne Persona“.
7. Die Notiz öffnen → gleiche Kennung, Quelle, Art und Wortlaut; Nordlicht weiter unverändert, keine Rückfrage.

## 4. Erkenntnis ins Feedback übernehmen

Datei: `erkenntnis-ins-feedback.e2e.mjs`

- **Auslöser:** „Erkenntnis festhalten“ und „Übernahme prüfen“ im Research-Pool.
- **Ergebnis:** Nur die bestätigte Erkenntnis kommt in v2 im Projekt; das Original bleibt lokal.
- **Grenzen:** Rückfrage des Systems, IPC, Dateisystem (`version.json`), Ersatz-CLI.

### Journey: Die Erkenntnis kommt in v2, das Original bleibt lokal

1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“, Idee eingeben, „Clickdummy erstellen“ erlauben → „Version 1“, Tab „Dateiwechsel v1“ gewählt.
2. Rückmeldung eintippen, „Research“ → Research-Pool.
3. „Notiz anlegen“: Beobachtung, Quelle „B-02“, Wortlaut mit Prüfzeichen, „Speichern“ → die Notiz ist offen.
4. „Zurück zur Liste“, „Erkenntnis festhalten“, Notiz als Original, eigene Erkenntnis, „Speichern“ → Erkenntnis mit ihrem Original.
5. „Übernahme prüfen“ → die Vorschau zeigt nur die Erkenntnis, nicht das Original.
6. „Ins Feedback übernehmen“ → die Rückmeldung endet mit der Erkenntnis; nur die eine Rückfrage aus Schritt 1.
7. „Nächste Version erstellen“, ablehnen → „Nicht freigegeben“, Rückmeldung und Version 1 bleiben.
8. „Erneut versuchen“, erlauben → „v1 → v2“ mit der Erkenntnis; Tab „Dateiwechsel v2“ gewählt neben „Dateiwechsel v1“.
9. `.minimap/studio/ideas/` → zwei Versionen, v2 mit genau der Rückmeldung; das Prüfzeichen steht in keiner.

## 5. Interviewzitat ins Feedback übernehmen

Datei: `zitat-ins-feedback.e2e.mjs`

- **Auslöser:** Text im Wortlaut einer Interviewnotiz markieren, „Originalzitat prüfen“.
- **Ergebnis:** Nur der markierte Wortlaut kommt in v2 im Projekt; die Notiz bleibt vollständig.
- **Grenzen:** Textauswahl im Fenster, Rückfrage des Systems, IPC, Dateisystem (`version.json`).

### Journey: Nur der markierte Wortlaut gelangt in die Version

1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“, Idee eingeben, „Clickdummy erstellen“ erlauben → „Version 1“, Tab „Dateiwechsel v1“.
2. Rückmeldung eintippen, „Research“ → Research-Pool.
3. „Notiz anlegen“: Interview, „Kürzel77“, Wortlaut mit Zitat zwischen ANFANG77 und ENDE77, „Speichern“ → die Notiz ist offen.
4. Zitat im Wortlaut markieren, „Originalzitat prüfen“ → die Vorschau zeigt genau den markierten Wortlaut.
5. „Ins Feedback übernehmen“ → die Rückmeldung endet mit dem Zitat; eine Rückfrage insgesamt.
6. „Nächste Version erstellen“ → „v1 → v2“, Tab „Dateiwechsel v2“ neben v1.
7. `.minimap/studio/ideas/` → v2 trägt genau Rückmeldung und Zitat, ohne ANFANG77, ENDE77 und Kürzel77.
8. „Research“, die Notiz öffnen → ihr Wortlaut ist unverändert.

Ein entferntes Zitat bleibt aus der Version: prüft der Komponententest in `tests/unit/renderer/src/components/studio-assistants/StudioIdeas.test.ts`.

## 6. Persona anlegen und bearbeiten

Datei: `persona-anlegen.e2e.mjs`

- **Auslöser:** „Persona anlegen“ in den Personas des Research-Pools, später „Bearbeiten“ und „Version freigeben“.
- **Ergebnis:** Die Persona liegt als JSON unter `.minimap/studio/personas/`; jede Änderung kommt als neue Version in den Verlauf (`schema: 2`), auch nach einem Neustart.
- **Grenzen:** Dateisystem (Projektdatei), IPC, Neustart.

### Journey: Die Persona liegt als Datei im Projekt und behält nach dem Neustart jede Version

1. Umgebung Nordlicht öffnen, Studio, „Research“, „Personas“ → „Noch keine Personas“.
2. „Persona anlegen“, Name, Rolle, Ziel und Arbeitsbedingungen ausfüllen, „Speichern“ → Profil „Mira“ mit „Bearbeiten“.
3. `.minimap/studio/personas/` → genau eine Datei, Name „Mira“.
4. App neu starten, Nordlicht öffnen, Personas → „Mira“ in der Liste.
5. „Mira“ wählen, „Bearbeiten“ → Name „Mira“ im Formular, „Version freigeben“.
6. Name „Jan“, Entscheidungsgrund „Korrektur“, „Version freigeben“ → Profil „Jan“, „Aktiv · v2“.
7. Die Datei → `schema: 2` mit dem Verlauf Mira, dann Jan mit „Korrektur“.

## 7. Notizen Personas zuordnen

Datei: `notizen-personas-zuordnen.e2e.mjs`

- **Auslöser:** „Notiz anlegen“ an einer Persona, die Kästchen unter „Zuordnung“ in der Notiz, der Filter „Zuordnung“ in der Liste.
- **Ergebnis:** Die Zuordnung liegt lokal bei der Notiz im Profil; die Persona-Dateien im Projekt bleiben unverändert. Eine fehlende Persona heißt „Profil fehlt“, eine von außen neu geschriebene zeigt ihren neuen Namen.
- **Grenzen:** Dateisystem (Personas von außen gelöscht und neu geschrieben), Profil (Research-Pool), IPC, Neustart.

### Journey: Die lokale Notiz hängt an Personas, ohne ihre Dateien im Projekt zu ändern

1. Mira und Jan von außen anlegen, Umgebung Nordlicht öffnen, Studio, „Research“, „Personas“ → beide in der Liste.
2. „Mira“ wählen, „Notiz anlegen“ → Formular mit „Zuordnung · Mira“.
3. Art „Beobachtung“, Quelle „B-02“, Wortlaut, „Speichern“ → Notiz „B-02“, „Mira“ angekreuzt.
4. „Jan“ ankreuzen → „Jan“ angekreuzt; Miras Datei ist Zeichen für Zeichen unverändert.
5. Miras Datei von außen löschen, App neu starten, „Research“, Zuordnung „Jan“ → Notiz „B-02“ in der Liste.
6. Notiz „B-02“ öffnen → „Profil fehlt“ und „Jan“ angekreuzt.
7. Mira von außen als „Mira Neu“ anlegen, „Zurück“, „Research“, Notiz öffnen → „Mira Neu“ angekreuzt.
8. „Mira Neu“ und „Jan“ abwählen → beide nicht angekreuzt.
9. „Zurück zur Liste“, Zuordnung „Ohne Persona“ → Notiz „B-02“ in der Liste.

## 8. Persona-Versionen vergleichen und wieder aufgreifen

Datei: `persona-versionen.e2e.mjs`

- **Auslöser:** „Versionen vergleichen“ und „Als Entwurf aufgreifen · vN“ an einer Persona, dann „Version freigeben“.
- **Ergebnis:** Die aufgegriffene Version kommt als neue Version mit Herkunft (`origin`) dazu; der Verlauf davor bleibt, und bis zur Freigabe ändert sich die Datei nicht.
- **Grenzen:** Dateisystem (Persona im ersten Format von außen, Verlauf in der Projektdatei), Profil (lokaler Entwurf), IPC, Neustart.

### Journey: Eine frühere Version kommt als neue Version zurück, und der Verlauf davor bleibt

1. Mira von außen im ersten Format anlegen, Umgebung Nordlicht öffnen, Personas, „Mira“ wählen → Profil „Mira“.
2. „Bearbeiten“, Ziel „Buchen“, Annahme, Vertrauensgrad „Mittel“, Entscheidungsgrund → „Version freigeben“ ist frei; die Datei ist unverändert.
3. „Version freigeben“ → „Aktiv · v2 · Mittel“.
4. „Versionen vergleichen“, „Als Entwurf aufgreifen · v1“ → Ziel „Zählen“ im Formular; die Datei bleibt bei v2.
5. Entscheidungsgrund „Ausgangslage“, „Version freigeben“ → „Aktiv · v3“.
6. App neu starten, Personas, „Mira“ → „Entscheidungsgrund · Ausgangslage“.
7. Die Datei → v1 und v2 unverändert, v3 stammt von dieser Persona ab.

## 9. Quellen je Persona-Version bewerten

Datei: `persona-belege.e2e.mjs`

- **Auslöser:** Beim Bearbeiten einer Persona die Notizen unter „Lokale Quellen“ bewerten („Stützt“, „Widerspricht“, „Kontext“), mit „Lokale Einschätzung“ und „Testidee“, dann „Version freigeben“.
- **Ergebnis:** Quellen und Bewertungen bleiben je Version im Profil und sind nach dem Neustart im Vergleich da; die geteilte Persona-Datei nennt keine davon.
- **Grenzen:** Profil (`persona-evidence.json`, Research-Pool), Dateisystem (geteilte Projektdatei), IPC, Neustart.

### Journey: Bewertete Quellen bleiben je Version lokal, die geteilte Persona-Datei nennt sie nicht

1. Mira von außen anlegen, Umgebung Nordlicht öffnen, Personas, „Mira“ wählen → „Notiz anlegen“.
2. „Notiz anlegen“, Beobachtung „B-05“ mit Wortlaut, „Speichern“ → Notiz „B-05“ mit dem Wortlaut.
3. „Personas“, „Mira“ → Profil „Mira“ mit „Bearbeiten“.
4. „Bearbeiten“, Annahme, „B-05“ unter „Lokale Quellen“ als „Widerspricht“, Einschätzung, Testidee, Grund, „Version freigeben“ → „Aktiv · v2“.
5. „Bearbeiten“, dasselbe mit „Kontext“, „Version freigeben“ → „Aktiv · v3“.
6. App neu starten, Personas, „Mira“, „Versionen vergleichen“ → „B-05“ je Version, „Widerspricht“ und „Kontext“.
7. Die Quellen im Vergleich aufklappen → der Wortlaut in beiden Versionen.
8. Miras Datei → ohne Quelle, Wortlaut, Einschätzung, Testidee und Bezug.

## 10. Designsystem am Prototyp halten

Datei: `designsystem-am-prototyp.e2e.mjs`

- **Auslöser:** Ein Designsystem als Standard und ein mit ihm verknüpfter Prototyp im Projekt (aus `fixtures/design-systems/valid` und `fixtures/design-systems/prototype`), das Studio öffnen, „Ignorieren“ in der Leiste am Prototyp, die DESIGN.md von außen ändern.
- **Ergebnis:** Minimap schreibt den Token-Block `<style data-design-system="ds-…">` selbst in die Quelle des Prototyps; „Designsystem geändert“ steht an der Zeile, bis „Ignorieren“ den Hash in die Prototyp-Datei schreibt, und kommt mit geänderten Leitlinien wieder (design-systems/08, 09, D17, D28).
- **Grenzen:** Dateisystem (Quelle und Datei des Prototyps, DESIGN.md von außen geändert), Beobachtung der Dateien, IPC.

### Journey: Minimap schreibt die Tokens in den Prototyp und meldet geänderte Leitlinien bis zum Ignorieren

1. Designsystem und verknüpften Prototyp von außen anlegen, Nordlicht öffnen, Studio → „Kundenportal“ mit „Standard“.
2. Die Quelle des Prototyps → Minimap hat den Block `<style data-design-system="ds-…">` mit den Tokens geschrieben.
3. Die Zeile „Rechnungen“ → „Designsystem geändert“ (verknüpft ohne Hash, D28).
4. „Rechnungen“ öffnen, „Ignorieren“ in der Leiste → „Ignoriert“; die Zeile ohne Wort, der Hash steht in der Datei.
5. Die Leitlinien der DESIGN.md auf der Platte ändern → die Zeile zeigt wieder „Designsystem geändert“.

„Übernehmen“ mit Vorschau und Auftrag an die Session prüfen die Komponenten- und Hauptprozesstests (`tests/unit/renderer/src/components/studio/StudioDesignSystemApply.test.ts`, `tests/unit/main/studio/design-system-prototype.test.ts`).

## 11. Neue Fassung im Dev-Browser prüfen und übernehmen

Datei: `dev-browser-fassung.e2e.mjs`

- **Auslöser:** „Neue Session …“ am Prototyp; der nachgebaute Agent ruft `open_dev_browser`, `dev_status` und `dev_refresh` über den Server „studio“ aus `--mcp-config` (`tests/fakes/mcp-agent.ts`, docs/electron-testing.md); „Prüftab freigeben …“, „Übernehmen“.
- **Ergebnis:** Der Prüftab zeigt die neue Fassung; die Nutzeransicht behält Fassung 1 samt Eingabe, bis der Nutzer die Übernahme bestätigt (agent-driven-interactions/63, Q34).
- **Grenzen:** Start über `claude --bg` mit `--mcp-config` (nachgebaut), MCP-Prozess der App über stdio und Pipe, Gäste des Studios, Dateisystem (Quelle von außen geändert).

### Journey: Die neue Fassung steht im Prüftab; die Nutzeransicht behält Fassung 1 mit Eingabe bis zur Übernahme

1. Prototyp „Anmeldung“ (Datei) und gesendeten Auftrag anlegen, Nordlicht öffnen, Studio.
2. Rechtsklick auf „Anmeldung“, „Neue Session …“, „Starten“ → der Agent startet mit dem Server „studio“.
3. Der Agent ruft `open_dev_browser` → die Nutzeransicht zeigt Fassung 1.
4. Der Nutzer tippt „Mein Name“ ins Feld → `dev_status` nennt weder Eingabe noch Inhalt.
5. „Prüftab freigeben …“, „Lesen und testen“, „Freigeben“ → Prüftab „aktiv“.
6. Der Agent ändert die Quelle und ruft `dev_refresh` → Fassung 2 im Prüftab, die Nutzeransicht behält Fassung 1 mit „Mein Name“.
7. Zum Tab der Nutzeransicht → „Fassung 2 im Prüftab“, Fassung 1 mit „Mein Name“.
8. „Übernehmen“, Rückfrage „Fassung 2 übernehmen?“, „Übernehmen“ → die Nutzeransicht zeigt Fassung 2.

Ablehnung, Ladefehler, Versionswechsel und Widerruf prüfen `tests/unit/main/studio/dev-refresh.test.ts` und `tests/unit/renderer/src/stores/studio-dev.test.ts`.

## 12. Markierungsregel prüfen

`regelentwurf.e2e.mjs` · Eigene Werte prüfen und nur die geänderte Regel speichern.

1. Im Produktmodell von Nordlicht eine Tabellenkopie der Markierungsregel anlegen.
2. Den Vergleich der ersten Zeile umkehren und eigene Punktwerte einsetzen. Die Vorschau zeigt beide Ergebnisse.
3. Speichern und wieder öffnen. Die bearbeitete Bedingung bleibt erhalten, die Testwerte sind zurückgesetzt. Es gibt keine Aktivierung und keine Agentenanfrage.
4. Eine Spur bei Mindestabstand 32 festhalten und bei 30 wiederholen. Nur die gewählte Regel ordnet zu. Bei 32 zeigen wieder beide „Mehrdeutig“.

## 13. Abonnements prüfen

`laufzeiten.e2e.mjs` · Die Projektkarte in Nordlicht schließen und prüfen, ob ihre Abonnements noch aktiv sind.

1. Projektkarte öffnen, dann im Studio das Produktmodell und „Laufzeiten“ wählen.
2. Unter „Ereignisabos“ das abgemeldete Ticket-Abo auswählen und dessen Filter prüfen.
3. Nur aktive Registrierungen anzeigen. Die Auswahl verschwindet. Nach Aktualisierung gibt es genau ein aktives Abo für den Abruf der Laufzeiten.

## 14. Vergleichsstand prüfen

`quellenvergleich.e2e.mjs` · Die Revision einer Beispielregel über die Grenze zwischen Produktmodell und Dateisystem verfolgen.

1. Im Studio unter Laufzeiten die lokale Regel prüfen, als Vergleichsstand vormerken und das Modell speichern.
2. Modell verlassen, die Datei von außen ändern und erneut öffnen. Die Quellenprüfung fordert zum erneuten Test auf. Auch ein zweiter Abruf behält den gespeicherten Stand als Bezug.
