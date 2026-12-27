# 17: Auswahl vor dem Wechsel des Studio-Modus sichern

**What to build:** Speichern, Verwerfen oder Abbrechen vor dem freiwilligen Moduswechsel anbieten.

**Type:** task

**Status:** needs-triage

[IR-17](../specs/befunde.md) · P2 · Studio · Bedienproblem · 1–2 PT · Sicherheit hoch · Vor Merge nein

## Auswirkung

Ein Moduswechsel verwirft die noch offene Auswahl ohne Rückfrage.

## Ziel

Speichern, Verwerfen oder Abbrechen vor dem freiwilligen Moduswechsel anbieten.

## Schritte zum Nachstellen

Mehrere Elemente oder eine Region markieren und vor dem Speichern auf Navigieren wechseln.

src/renderer/src/components/browser/BrowserModeBar.vue:41–42, stores/browser-tabs.ts:309, stores/browser-marking.ts:60–64,78–81. Das Konzept design-studio.md:123 verlangt eine Wahl.

## Abnahmekriterien

- [ ] Bei Abbruch bleiben Ziele, Modus und Fokus erhalten. Speichern übernimmt genau einmal.
- [ ] Bei inzwischen gewechseltem Dokument werden veraltete Ziele weiterhin abgewiesen.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).
