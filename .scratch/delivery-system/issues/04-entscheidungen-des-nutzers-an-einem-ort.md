# 04: Entscheidungen des Nutzers an einem Ort

**What to build:** Auch das laufende Team führt `ENTSCHEIDUNGEN.md` mit dem Wortlaut des Nutzers, statt Zusagen in Sessions nachzulesen.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D1

**Anlass:** Der Delivery Manager liest Zusagen des Nutzers in den Verläufen der Sessions nach und nennt das aufwendig. Der Team-Skill sieht `ENTSCHEIDUNGEN.md` schon vor, der laufende Kanal hat sie nicht: Dort gibt es nur `IMPROVEMENT-BACKLOG.md`.

**Wie:** Den vorhandenen Weg aus `session-channel`, Schritt 4 „Shared documents“, auf den Kanal `koordination` anwenden, Besitzer `inbox`, Zweck wie in `product-team`. Das macht der Delivery Manager, denn der Kanal gehört ihm. Am Skill ändert sich nur etwas, wenn der Weg dabei hakt.

**Grenzen:** Ein Eintrag ersetzt nie die Freigabe zum Mergen, Veröffentlichen, für Rechte oder Geld. Keine privaten Angaben, der Fork ist öffentlich.

## Abnahmekriterien

- [ ] `ENTSCHEIDUNGEN.md` steht im laufenden Kanal, geführt von `inbox`, und alle Rollen wissen davon.
  - Prüfung: standard · Befehl `dokument` zeigt sie · manual
- [ ] Die Entscheidungen des Nutzers vom 28.12., die im Kanal stehen, sind eingetragen: Datum, Frage, Wortlaut, wen es betrifft.
  - Prüfung: review · Stichprobe von drei Einträgen gegen ihre Nachricht · manual
- [ ] Bestehende Nachrichten, Stände und Dokumente sind danach unverändert.
  - Prüfung: critical · Vergleich des Branches vorher und nachher · manual

## Comments

- 2026-12-28: Am Skill ist nichts zu ändern, `product-team` bringt das Dokument schon mit. Vorschlag an den Delivery Manager: beim Umstieg auf 1.1 im selben `erweitern` anlegen, dann bekommen alle nur einmal einen neuen Startprompt.
