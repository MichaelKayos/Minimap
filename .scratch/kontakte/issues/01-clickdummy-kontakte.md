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

**2026-12-19, Clickdummy Runde 1 steht** — [prototype/kontakte/](../prototype/kontakte/README.md) (Werkbank, echte App mit Entwürfen), `npm run clickdummy -- kontakte/kontakte`, statisch `prototype/kontakte/clickdummy.html` (rund 27 MB, nicht eingecheckt; neu bauen mit `npm run clickdummy:build -- kontakte/kontakte`). Bilder unter `prototype/kontakte/shots/`. Durchgeklickt im Browser: Liste, Karten, Agentenprofil öffnen, Anlegen mit *vergeben*, Löschen mit Rückfrage, Vorschau und Anlegen aus „Mein Profil“, Erwähnung öffnet die Karte, leerer Zustand. Nur als Bild gesehen: Last, lange Namen, 700 px.

Zur Abnahme offen (Vorschläge des Clickdummys, noch keine Entscheidungen):

- Ort der Liste: eigener Reiter „Kontakte“ zwischen „Agenten“ und „Einstellungen“ der Inbox (V10).
- Ort von „Mein Profil“: am Ende von Einstellungen › Allgemein mit „Alle Ordner“; die Zeile „In diesem Projekt“ (Dieser Ordner) trägt Stand und Aktion. Alternative: eigene Gruppe „Profil“.
- Spalten der Liste: Kontakt (mit Rolle darunter), Art, Agent, Zustand; Personen vor Agenten, Ich zuerst.
- Initialen: Ring bei Personen, eckiger Rahmen bei Agenten, Bühnenfarbe aus der ID (keine Statusfarbe).
- *fehlerhaft* rot, *verwaist* und *doppelt* grau, immer als Wort.
- Zustellung an einen Menschen: „an Mara Schulz · offen“ mit hohlem Punkt, ohne Statusfarbe.
- Erwähnung `@<id>` erscheint als Link „@Name“ auf die Kontaktdatei; ein Klick öffnet die Karte.
- „Neue Unterhaltung“ ist bei Ich-Kontakt und bei *verwaist* gesperrt.
- Kein Bearbeiten in der Karte einer unlesbaren Datei, nur Editor und Löschen.
