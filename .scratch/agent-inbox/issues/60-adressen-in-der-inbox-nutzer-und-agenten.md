# 60: Adressen in der Inbox: Nutzer und Agenten

**What to build:** Die eine Inbox bekommt Adressen (`human:owner`, `agent:<id>`), und ein Agent sendet über eine Operation des Katalogs an die Empfänger, die sein Profil erlaubt.

**Type:** task

**Blocked by:** 63, agents-actors-and-personas/76

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 38

**Anforderungen:** A18, A19

## Abnahmekriterien

- [ ] Eine Nachricht nennt Absender und Empfänger als Adresse; bestehende Nachrichten gelten als an `human:owner` gerichtet, ohne Umschreiben der Dateien.
  - Prüfung: standard · Test mit einer Inbox alter Form unter `fixtures/` · manual
- [ ] Ein Agent sendet nur an Adressen aus `allowed_targets` seines Profils; jede andere antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test mit erlaubtem und nicht erlaubtem Empfänger · manual
- [ ] Die Inbox eines Agenten ist eine Sicht auf die Nachrichten an seine Adresse, kein zweiter Bestand.
  - Prüfung: standard · Test: eine Datei, zwei Sichten · manual
- [ ] Team-Adressen (`team:<id>`) nimmt die Operation noch nicht an.
  - Prüfung: review · Test: geschlossener Grund · manual

## Comments
