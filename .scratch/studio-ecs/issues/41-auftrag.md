# 41: Maschinenlesbarer Auftrag ohne stille Annahmen

**What to build:** Ein versionierter Export verbindet Zielgruppe, Problem, Umfang, Ausschlüsse, Objektverträge, Interaktionen, Erfolgs- und Fehlerpfade, offene Fragen und Nachweise.

**Type:** task

**Plan:** [Entscheidungen D5, D13, D14](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 29, 30, 31, 40

**Status:** ready-for-agent

## Umsetzungsschnitt

Den Auftrag mit schema minimap.studio.request/1 aus 29 und 30 als versionierte Datei gegen ein Valibot-Schema validieren. Nur bestätigte Fassungen sind zum Einlesen freigegeben. Erfolgs- und Fehlerfall enthalten je stabile ID, Auslöser, betroffene Schritte, überprüfbare Erwartung und Prüfweg. Keine Instanzinhalte, geheimen Werte oder lokalen Rechte exportieren. Der Import startet keine Agenten.

## Abnahmekriterien

- [ ] Jedes Kriterium enthält überprüfbare Erwartung, Eingabe, Prüfweg und Verweis zur freigegebenen Fassung. Der Import im Orchestrator validiert das Schema ohne Studiofenster.
  - Prüfung: critical · Ein zweiter Rechner kann alle Pfade aus dem Export ableiten · studio
- [ ] Offene Entscheidungen, widersprüchliche Regeln und fehlende Quellen verhindern die Übergabe. Nach Änderungen erlischt die frühere Bestätigung. Entwurfsexport bleibt möglich und startet nichts.
  - Prüfung: critical · Ein geänderter Stand sperrt die alte Bestätigung · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Ein frischer Orchestrator rekonstruiert den Auftrag ohne Chat. Manipulierte Version, private Quelle und veralteter Nachweis ergeben eindeutige Gründe · studio

## Comments

21.12.2026 · Übergabe an den Autopilot. Versionierter Export mit Negativfällen.
