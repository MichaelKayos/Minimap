---
schema_version: 3
id: "pr-feature-session-first-turn-868ad79"
title: "Entwürfe sichern und erste Aufträge zuverlässig übergeben"
stage: "in-review"
assignees:
  - "Luis85"
collaborators: []
claim:
  status: "claimed"
  since: "2027-01-01T22:31:44.527Z"
blocked_by: []
arbeitsstand: null
branch: "feature/session-first-turn"
base: "feature/session-dienst"
worktree: null
created_at: "2027-01-01T22:31:44.527Z"
updated_at: "2027-01-01T22:31:44.527Z"
github: null
---

# Entwürfe sichern und erste Aufträge zuverlässig übergeben

`pr-feature-session-first-turn-868ad79` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Minimap sichert Texte schon vor dem ersten Senden auf diesem Rechner. Bricht die Verbindung beim Senden ab, zeigt der Chat die Nachricht und „Unklar“.

**Nutzen:** Wer nach einem Absturz weiterarbeitet, findet den Entwurf oder den bereits begonnenen Chat wieder. Nur der Mensch löst einen weiteren Versuch aus.

**Outcome:** Bei einem unterbrochenen Start bleibt genau ein nachvollziehbarer Stand erhalten. Auch beim erneuten Verbinden geht kein Auftrag automatisch ein zweites Mal hinaus.

```mermaid
flowchart TD
  A[Entwurf im Profil] --> B[Session reservieren]
  B --> C[Erste Nachricht sichern]
  C --> D[Übergabe im Register bestätigen]
  D --> E[Anbieter starten]
  C -->|Abbruch vor Bestätigung| F[Reservierung aufräumen und Entwurf behalten]
  D -->|Ausgang unbekannt| G[Chat mit Nachricht und Status Unklar]
  G -->|Erneut senden| H[Schreibrecht prüfen]
  H -->|Freigegeben| E
```

**Vorhaben:** Minimap rund machen

## Tickets

- `.scratch/sessions/issues/110-entwuerfe-bekommen-einen-eigenen-platz.md` · Nachprüfen
- `.scratch/sessions/issues/111-session-und-erster-auftrag-entstehen-zusammen.md` · Nachprüfen

## Von Hand prüfen

- Einen Text vor dem ersten Senden schreiben, die App beenden und den Composer wieder öffnen.
- Eine Dokumentprüfung vorbereiten, bearbeiten und erst per Klick senden.
- Den Rechner beim Start trennen und die Anzeige am Handy mit der im Fenster vergleichen.

## Offen

- Alte App-Versionen sehen den früheren Entwurf. Parallele Bearbeitungen bleiben im Profil erhalten. Für die zusätzliche Fassung gibt es noch keine eigene Auswahl.
- Das Fenster braucht für die Arbeitsstandprüfung schon vor dem Senden eine reservierte Kennung. Der Dokumentauftrag bleibt bis zur Bestätigung bearbeitbar.
- Die Umstellung der weiteren Einstiege folgt separat.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Integration in #30, abgestimmt auf die Wiederaufnahme in #46. Zielarchitektur gemäß ADR 0066 und Entscheidungen E382 und E401.
- Die Profilverwaltung führt Entwürfe mit Versionsprüfung getrennt vom Verlauf. Nur das Fenster hat Zugriff auf den Text.
- Der Session-Dienst bestätigt die Übergabe unter der Profilsperre. Katalog und Handy verwenden denselben Einstieg und erkennen wiederholte Aufträge.
- Nach einem Abbruch entscheidet der gespeicherte Stand über das Aufräumen. Für „Erneut senden“ gilt die bestehende Prüfung des Schreibrechts.
- Native Starts über den Katalog brauchen einen Text oder eine Quelle. Die Änderung ist in den Kompatibilitätshinweisen dokumentiert.

</details>

## Prüfung

- Unabhängige Architektur- und Codeprüfung mit Nacharbeit zu parallelen Starts, veralteten Schreibversuchen und unklaren Ergebnissen.
- Automatisierte Tests für Migration, Neustart, Geräteanfragen, Arbeitsstandwechsel und erneutes Senden auf Deutsch und Englisch.
- Maßgeblich für die Integration ist der GitHub-Check „CI grün“ auf dem letzten Commit.

## Kommentare
