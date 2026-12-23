# 17: Quellen beobachten und Ausfälle erkennen

**What to build:** Wächter an die Lebensdauer der geöffneten Umgebung binden und Änderungen sammeln.

**Type:** task

**Blocked by:** 16

**Status:** needs-triage

[Ausbaustufe 2.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [ ] Manuell startet keinen Wächter. Überwacht meldet Änderungen zur Auswahl ohne zu schreiben. Mehrere Fenster führen nicht zu doppelten Läufen.
- [ ] Tests prüfen gebündelte Ereignisse, erneutes Einlesen nach Ereignisverlust, Pause und erneutes Öffnen. Beim letzten echten Schließen endet die Beobachtung.
- [ ] Bei getrenntem Laufwerk erscheint „Quelle nicht erreichbar“. Nach Rückkehr erfolgt ein vollständiger Abgleich. Ein Lesefehler liefert keine Löschfreigabe.

## Comments
