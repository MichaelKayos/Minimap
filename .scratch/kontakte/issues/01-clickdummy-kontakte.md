# 01: Clickdummy Kontakte

**What to build:** Clickdummy mit Kontaktliste und Kontaktkarte auf der Inbox-Seite, dem eigenen Profil in den Einstellungen, „Als Kontakt im Projekt anlegen“ und Kontaktnamen in der Inbox.

**Type:** prototype

**Status:** ready-for-human

[Plan](../spec.md) E1, E4, V5–V10 · Rezept: `docs/howto/clickdummy.md` · Ort: `prototype/kontakte/`

## Abnahmekriterien

- [ ] Der Clickdummy zeigt Liste, Suche, Kontaktkarte (Person mit verbundenem Agenten und Agent), Anlegen, Bearbeiten und Löschen mit Bestätigung.
- [ ] Er zeigt das eigene Profil, die Vorschau vor „Als Kontakt im Projekt anlegen“ mit dem Hinweis auf Git, „Das bin ich“ bei passendem Kontakt und „Kontakt aktualisieren“ bei Abweichung.
- [ ] Er zeigt eine Nachricht vom Ich-Kontakt mit Namen und Initialen, einen anderen Menschen als Empfänger mit offener Zustellung, eine Erwähnung eines anderen Menschen und das Öffnen der Kontaktkarte aus beiden.
- [ ] Er zeigt die Zustände *fehlerhaft*, *verwaist* und *doppelt* als Wort.
- [ ] Der Nutzer nimmt ihn ab; angenommene oder geänderte Vorschläge V1–V13 stehen im Plan als Entscheidungen.

## Comments

**2026-12-19, Clickdummy Runde 1 steht** — [prototype/kontakte/](../prototype/kontakte/README.md) (Werkbank, echte App mit Entwürfen), `npm run clickdummy -- kontakte/kontakte`, statisch `prototype/kontakte/clickdummy.html` (rund 27 MB, nicht eingecheckt; neu bauen mit `npm run clickdummy:build -- kontakte/kontakte`). Bilder unter `prototype/kontakte/shots/`. Durchgeklickt im Browser (Dev-Server, 1211 px): Liste, Suche, alle drei Karten, „Agentenprofil öffnen“, „Neue Unterhaltung“ aus der Karte (Reiter Kontakte und Chat), Anlegen mit *vergeben*, Bearbeiten → Speichern, Löschen mit Rückfrage bis zum Ende (auch den Ich-Kontakt; danach bietet die Liste „Als Kontakt im Projekt anlegen“, Vorschau, Anlegen), „Das bin ich“ in Einstellungen und Liste, „Kontakt aktualisieren“ → Vorschau → Aktualisieren, im Chat Absender, „an Mara Schulz · offen“ und Erwähnung öffnen die Karte, leerer Zustand, lange Namen mit Karte. Nur als Bild gesehen: Lastdaten (`#last`) und alle Ansichten bei 700 px und 1280 px.

Zur Abnahme offen (Vorschläge des Clickdummys, noch keine Entscheidungen):

- Ort der Liste: eigener Reiter „Kontakte“ zwischen „Agenten“ und „Einstellungen“ der Inbox (V10).
- Ort von „Mein Profil“: am Ende von Einstellungen › Allgemein mit „Alle Ordner“; die Zeile „In diesem Ordner“ trägt Stand und Aktion (Glossar: in der Oberfläche „Ordner“; die Knöpfe sagen wie im Plan „im Projekt“). Alternative: eigene Gruppe „Profil“.
- Spalten der Liste: Kontakt (mit Rolle darunter), Art, Agent, Zustand; Personen vor Agenten, Ich zuerst.
- Initialen: Ring bei Personen, eckiger Rahmen bei Agenten, Bühnenfarbe aus der ID (keine Statusfarbe).
- *fehlerhaft* rot, *verwaist* und *doppelt* grau, immer als Wort.
- Zustellung an einen Menschen: „an Mara Schulz · offen“ mit hohlem Punkt, ohne Statusfarbe.
- Erwähnung `@<id>` erscheint als Link „@Name“ auf die Kontaktdatei; ein Klick öffnet die Karte.
- „Neue Unterhaltung“ ist bei Ich-Kontakt und bei *verwaist* gesperrt.
- Kein Bearbeiten in der Karte einer unlesbaren Datei, nur Editor und Löschen.
