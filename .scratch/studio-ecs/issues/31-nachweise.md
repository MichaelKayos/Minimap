# 31: Prüfnachweise an Verhalten binden

**What to build:** Jeder Nachweis nennt Kriterium, Abnahme, Code-Stand, Umgebung, Zeitpunkt und Fundort. Automatisierte Befunde und persönliche Abnahme sind getrennt.

**Type:** task

**Plan:** [Entscheidungen D4, D14](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 22, 29

**Status:** ready-for-agent

## Umsetzungsschnitt

An src/shared/workflow/evidence-basis.ts und point-evidence.ts anschließen. Nur der exakte fachliche Stand und die Prüfumgebung erlauben eine positive Aussage. Getrennte Belege für maschinelles Ergebnis und menschliche Entscheidung erhalten.

## Abnahmekriterien

- [ ] Ein verspätetes Ergebnis für B bestätigt C nicht. Zurück auf B ist das alte Ergebnis auffindbar. Eine Übernahme auf C braucht eine dokumentierte Begründung.
  - Prüfung: critical · B bleibt belegt und C bleibt ungeprüft · manual
- [ ] Widerspruch, fehlender Beleg und erneute Prüfung bleiben unterscheidbar. Ein Ticket-Häkchen oder vorhandener Test gilt nicht als bestandener Lauf.
  - Prüfung: critical · Der Testpfad allein erzeugt keinen positiven Nachweis · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Wechsel B nach C mit später Testantwort, offenem Fokusproblem und korrigiertem Prüfweg · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Vorhandene Belegbasis und fester Standvergleich.
