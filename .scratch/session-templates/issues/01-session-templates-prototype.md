# 01: Session Templates Prototype

**What to build:** I need a clickdummy to work out the workflow for the feature. The idea is that when in a feature and I start a new session, I want to be able to choose from a given set of predefined prompts to kickoff a new session with skills to stay within the boundaries of our workflow and easily get repeatable results.

**Type:** prototype

**Status:** resolved

## Abnahmekriterien

- [x] Ziel, Nutzer, Umfang, Aufbau, Ablage, Migration und offene Fragen sind in `spec.md` festgehalten.
- [x] Folgetickets 02–06 sind unter `issues/` angelegt.
- [x] Der Klick-Dummy `prototype/session-templates/index.html` zeigt Split-Button und Auswahldialog mit bearbeitbarer Vorschau an allen sechs Einstiegen (Ticket, Bug-Ticket, Neues Ticket, Neuer Bug, Neues Feature, Session im Feature) und den Reiter „Vorlagen“ im Workflow-Dialog.

## Comments

- 2026-12-07: Klärung begonnen. Ziel in `spec.md` festgehalten (verschiedene Session-Arten, Skills in der Vorlage, wiederholbarer Start).
- Nutzer geklärt: gemeinsame Vorlagen im Repo plus eigene lokale.
- Umfang geklärt: Vorlagen ersetzen alle vier festen Prompts, Auswahl an jedem Einstieg.
- Aufbau einer Vorlage geklärt: Name/Beschreibung, Prompt mit Skills im Text, Einstiege, Zielspalte.
- Auswahl geklärt: Split-Button (Klick = Standard), Pfeil öffnet Dialog mit Liste und editierbarer Vorschau.
- Ablage geklärt: eine Markdown-Datei je Vorlage unter `.minimap/templates/`, Reiter „Vorlagen“ im Konfigurationsdialog; lokal gleichnamig überschreibt Repo.
- Migration wie vorgeschlagen, alle fünf Startvorlagen; zusätzlich zieht `workflow.json` nach `.minimap/`.
- `workflow.json`: nur noch `.minimap/` wird gelesen, Umzug einmal von Hand.
- Prototyp-Form geklärt: eigenständige HTML-Seite mit Beispieldaten.
- Folgetickets 02–06 angelegt.
- Klick-Dummy gebaut: `prototype/session-templates/index.html` (im Browser öffnen, keine Abhängigkeiten). Geprüft im Browser: Vorlage wählen und starten (Ticket wandert in die Zielspalte), Neues Ticket mit Session, Reiter „Vorlagen“; keine Konsolenfehler. „Neues Feature“ und die Pflege im Reiter (Standard ändern, anlegen, löschen) nur kurz angeklickt.
- Wartet auf deinen Durchgang durch den Dummy: Erkenntnisse daraus gehen in `spec.md` und die Tickets 03–06.
- Rückmeldung aus dem Durchgang: Der Block „Standard je Einstieg“ unter der Liste wirkte verloren. Jetzt in der Vorlage unter „Einstiege“: je Zeile angeboten ja/nein, „Standard“ oder „Zum Standard machen“; die Liste zeigt „Standard“ als Kennzeichen. Ticket 06 angepasst.
- Rückmeldung: Bug-Tickets fehlten. „Neuer Bug“ ist jetzt ein eigener Einstieg (Dialog mit „Was passiert“, legt ein `bug`-Ticket an); Bug-Diagnose ist dort Standard. Spec und Tickets 03–05 angepasst.
- Rückmeldung: Bug-Karten sollen nur Bug-Vorlagen anbieten. Gelöst als eigener Einstieg „Bug-Ticket“ statt eines allgemeinen Typ-Filters (Beispiel: Bug #07). Spec und Tickets 03–05 angepasst.
- Rückmeldung: Der Pfeil in „Neues Ticket“ öffnete die Auswahl hinter dem Dialog. Behoben: Dialoge stapeln sich, Abbrechen/Escape schließen nur den obersten. Als Kriterium in Ticket 05 aufgenommen.
- Rückmeldung: „Board testen“ heißt jetzt „Feature testen“. Der Einstieg vom Board heißt „Session im Feature“ (Knopf „Neue Session“); Standard ist die neue schlichte Vorlage „Neue Session“, die nur den Kontext des Features lädt und auf den Auftrag wartet. Spec und Tickets 03–05 angepasst; Startvorlagen jetzt sechs.
- Rückmeldung: Der graue Vorlagenname machte die Start-Knöpfe zu breit. Entfernt; der Name steht jetzt im Tooltip. Spec und Ticket 05 angepasst.
- Rückmeldung: Die Knöpfe sollen statt des allgemeinen Texts den Namen der Vorlage zeigen. Umgesetzt („▶ Ticket bearbeiten“, „▶ Anlegen + Bug-Diagnose“). Spec und Ticket 05 angepasst.
- Rückmeldung: Texte, die auf frühere Prompts verweisen („Aus dem früheren „prompt““), sind aus dem Dummy entfernt; Vorlagen beschreiben nur, was sie tun.
- 2026-12-07: Klick-Dummy vom Nutzer abgenommen. Ticket geschlossen; die Umsetzung folgt in 02–06.

## Answer

Der Ablauf ist geklärt und in `spec.md` festgehalten: Vorlagen als Markdown-Dateien unter `.minimap/templates/` (plus lokale), sechs Einstiege (Ticket, Bug-Ticket, Neues Ticket, Neuer Bug, Neues Feature, Session im Feature), Split-Button mit dem Namen der Standard-Vorlage, Auswahldialog mit bearbeitbarer Vorschau, Pflege im Reiter „Vorlagen“. Umsetzung: Tickets 02–06.
