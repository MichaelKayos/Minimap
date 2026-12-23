# 27: Grilling: Berechtigungsprofile zusammenführen und einstellen

**What to build:** Der Nutzer entscheidet den Vorschlag der Spec zu den Berechtigungsprofilen (drittes Teil); Profilmodell und Bestätigung sind entschieden (Q10, Q11), der Rest in Q16.

**Type:** grilling

**Blocked by:** 01

**Status:** resolved

## Abnahmekriterien

- [x] Zusammenführen der zwei Sätze entschieden: ein Satz mit Teilmengen je Weg, `edit` → `workspace`, `bypass` → `full`, Agenten-Turns `read-only`, `workspace`, `full` (Q10).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Eigene zusätzliche Profile entschieden: keine (Q10).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Bestätigungsschritt für `full` entschieden: einmal je Session, an Ort und Stelle, bevor die Wahl wirkt (Q11, Ticket 40).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Entschieden: Modi von `--bg` und `agy -i` im Profilmodell oder durchgereicht; Ort der Abbildung von Ollama; Reichweite der Bestätigung (Dialog „Neue Session“, Inbox-Profil).
  - Prüfung: critical · Entscheidungen des Nutzers in der Spec · manual
- [x] Bestätigt, dass `read-only` nicht lockerbar ist und die vom Protokoll geprüften Werte fest bleiben.
  - Prüfung: critical · Entscheidung in der Spec · manual
- [x] Tickets 28–32 und 40 an die Entscheidungen angepasst.
  - Prüfung: standard · Tickets geprüft · manual

## Comments

- 2026-12-21: Q10 und Q11 beantwortet und in Spec, ADR 0045 und den Tickets eingetragen.
- 2026-12-21: Rest entschieden (Q16): `read-only` nicht einstellbar; Modi von `--bg` und `agy -i` im Profilmodell; Ollama im Katalog; Bestätigung auch im Dialog „Neue Session“ (je Start) und beim Speichern eines Inbox-Profils mit `full` (Ticket 41).
