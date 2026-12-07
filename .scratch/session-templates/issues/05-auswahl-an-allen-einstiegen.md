---
stage: verify
---
# 05: Vorlagen-Auswahl an allen Einstiegen

**What to build:** Ticket-Karte, Bug-Karte, „Neues Feature“, „Neue Session“ im Feature, „Neues Ticket“ und „Neuer Bug“ bekommen einen Split-Button: Klick startet die Standard-Vorlage, der Pfeil öffnet einen Dialog mit Vorlagenliste und bearbeitbarer Vorschau.

**Type:** task

**Blocked by:** 03

**Status:** claimed

## Abnahmekriterien

- [x] An allen sechs Einstiegen startet ein einfacher Klick die Standard-Vorlage des Einstiegs. Der Knopf ist mit dem Namen der Standard-Vorlage beschriftet, ohne weiteren Text (in den Anlegen-Dialogen mit „Anlegen + “ davor).
- [x] Der Pfeil öffnet einen Dialog mit den Vorlagen dieses Einstiegs (mit Kennzeichnung „Repo“/„Lokal“) und einer Vorschau des fertigen Prompts mit eingesetzten Platzhaltern.
- [x] Eine Karte vom Typ `bug` bietet nur Vorlagen des Einstiegs „Bug-Ticket“ an, andere Karten nie eine reine Bug-Vorlage.
- [x] Aus einem Dialog („Neues Ticket“, „Neuer Bug“, „Neues Feature“) geöffnet, liegt die Auswahl über diesem Dialog und ist bedienbar; Abbrechen und Escape führen zurück in den Dialog.
- [x] Der Prompt lässt sich im Dialog für diese eine Session ändern; die Vorlage bleibt unverändert.
- [x] Beim Start wandert das Ticket in die Zielspalte der Vorlage; diese ersetzt das globale `sessionTarget`.
- [x] Tests decken Auswahl der Standard-Vorlage, Vorschau und Zielspalte ab.

## Comments

Umgesetzt und geprüft: `npm run typecheck`, `npm run lint`, `npm test` laufen durch (150 Dateien, 1513 bestanden, 14 übersprungen). `npm run test:e2e`, Stufe „fake“: 132 bestanden, 1 gescheitert, nämlich „zeigt den Befehl zum Kopieren, nennt PowerShell unter Windows und prüft erneut“ („Der Befehl kam nicht in die Zwischenablage.“). Der Fall prüft die Zwischenablage auf der Startseite und berührt keinen geänderten Code. Gegen den Stand vor diesem Ticket ist er nicht gegengeprüft. Die Stufen „real“ (3), „sprache“ (1) und „englisch“ (1), einzeln mit `--stage=` gestartet, liefen durch.

Neue Tests: `src/shared/workflow/session-start.test.ts` (Einstieg der Karte, nur Bug-Vorlagen für Bugs, Standard je Einstieg, Füllen aus dem Text der Vorlage auch für ein noch nicht angelegtes Ticket, Zielspalte mit `''`, unbekannter Spalte, Triage und ohne Rückweg) und `src/renderer/src/stores/workflow.test.ts` (Klick startet die Standard-Vorlage mit Zielspalte; Bug-Vorlage; gewählte Vorlage; geänderter Text wörtlich; „Neues Ticket“ nimmt `new-ticket` auch beim verzögerten Start; Board und „Neues Feature“). Im e2e öffnet der Pfeil in den Details die Auswahl mit Vorschau, Esc gibt den Fokus an den Pfeil zurück; in „Neues Ticket“ liegt die Auswahl über dem Dialog, Esc führt mit erhaltener Eingabe zurück.

Entscheidungen:
- Ein Klick auf Karte oder Details startet gleich (wie in Spezifikation und Klick-Dummy), mit den gemerkten Optionen und im Vollbild wie bisher nach dem Dialog. Der Dialog „Neue Session“ mit Ticket-Vorgabe (Ordner, Modell, Haken „in Spalte verschieben“, Hinweis „bereits verknüpft“) wird vom Board nicht mehr geöffnet. `DialogPreset.ticket` in `stores/terminals.ts` und `NewSessionDialog.vue` ist darum ungenutzt und blieb stehen.
- Komponenten: `TemplateSplitButton.vue` (Hauptknopf im Slot, Pfeil, Auswahl per Teleport an `body`) und `TemplatePicker.vue` (über `WorkflowDialog`, natives `<dialog>`/`showModal`: Es liegt oben, Esc schließt nur es). `WorkflowDialog` hat jetzt je Dialog eine eigene Titel-ID.
- Auch der Startknopf in den Ticket-Details ist ein Split-Button. Die Phase („Triagieren“ …) steht jetzt im Tooltip, der Knopf trägt den Namen der Vorlage (DESIGN.md angepasst).
- Zielspalte: `sessionMove(ticket, config, target)` mit dem Ziel der Vorlage (`templateTarget`); die Regeln bleiben: nur beim Bauen, nur nach rechts, nie aus der Triage. Ein Ziel der Vorlage links vom Ticket bewegt es also nicht.
- Füllen: `sessionPrompt`, `featureSessionPrompt`, `boardSessionPrompt` nehmen den Text der Vorlage als erstes Argument, dazu `fillPrompt(text, subject, config, language)` je Art. Die Platzhalter sind unverändert.
- In den Anlegen-Dialogen zeigt die Vorschau den vorhergesagten Pfad (nächste Nummer, „Erstes Konzept“). Ein unveränderter Text wird beim Start mit dem wirklichen Pfad neu gefüllt; ein geänderter gilt wörtlich und kann veralten, wenn der Hauptprozess eine andere Nummer vergibt.
- Geänderte Texte bleiben im offenen Dialog je Vorlage stehen, ein Wechsel der Vorlage verliert sie nicht. „Text zurücksetzen“ holt die gefüllte Vorlage zurück.
- Ohne Haken bleibt in den Anlegen-Dialogen der schlichte Knopf („Ticket anlegen“ …), mit Haken der Split-Button „Anlegen + <Vorlage>“.
- Die deutschen Namen der eingebauten „Ticket bearbeiten“, „Feature klären“, „Feature testen“ standen im deutschen Katalog auf Englisch (Ticket 04) und sind korrigiert. Verwaiste Texte (`createAndStart`, `phase.start`, `phase.startButton`, `board.newSession`, `board.newSessionHint`) sind entfernt.

Nicht geprüft:
- Slash-Befehle: Ob `claude` einen Prompt, der als erstes Argument mit `/grilling …` beginnt, als Skill ausführt, ist nicht mit einer echten Session geprüft. `claude --help` (2.1.337) nennt `--disable-slash-commands` („Disable all skills and commands“) und sagt, Skills würden „via /skill-name“ aufgelöst. Das spricht dafür, belegt es für das erste Argument aber nicht.
- Die App lief nur im e2e, ein Blick in die laufende App fehlt (Breite langer Vorlagennamen auf Karten, gekürzt ab 14em).
- Das Stapeln der Auswahl über dem Dialog prüft das e2e nur aus „Neues Ticket“. „Neuer Bug“ und „Neues Feature“ nutzen dieselbe Komponente und wurden dafür nicht eigens geprüft; bei „Neues Feature“ gilt das auch für die Rückfrage „Änderungen verwerfen?“ nach Esc.

Nachtrag 2026-12-07, Slash-Befehle mit echtem `claude` 2.1.337 geprüft (Windows, Start wie aus Minimap): Ein Prompt mit `/skill` am Anfang lädt den Skill. Der Rest des Prompts wird zu den Argumenten, Kurznamen finden Plugin-Skills. Ein nicht installierter Skill ergibt „Unknown command“, und die Session bleibt leer. Einzelheiten unter „Skills im Prompt“ in `spec.md`.
