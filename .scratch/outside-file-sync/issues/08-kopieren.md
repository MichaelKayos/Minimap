---
stage: verify
---

# 08: Import im Hintergrund ausführen

**What to build:** Den bestätigten Plan mit begrenzter Parallelität und dauerhaftem Fortschritt ausführen.

**Type:** task

**Blocked by:** 06, 07

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Fortschritt und Abbruch bleiben während großer Kopien bedienbar. Fertige Dateien bleiben erhalten, unfertige erscheinen nicht am endgültigen Pfad.
- [x] Vor dem Ersetzen werden Freigabe und Dateistand erneut geprüft. Bei zwischenzeitlicher Änderung, Schreibfehler und konkurrierenden Fenstern bleibt fremder Inhalt erhalten.
- [x] Jede erfolgreiche Datei erhält ihren tatsächlichen Zielpfad und Vergleichsstand. Der Bericht weist kopierte, übersprungene, offene und fehlgeschlagene Dateien getrennt aus.

## Comments

21.12.2026 · Welle 5. Gebaut in 1fc1bd1f4, 2fb275f82, ac97194ae. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

Der zweite Durchlauf von `npm run check` bestand Format, Typprüfung, Lint, Build, Einstiegsbudget und alle 15.706 ausgeführten Tests. 44 Fälle waren plattformspezifisch ausgenommen. Die Qualitätsprüfung meldete noch eine Funktion über dem Grenzwert.

```text
> fallow health
  src/main/outside-file-sync/index.ts:142 start
1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu. Funktion teilen oder testen (`npm run quality -- health` zeigt Einzelheiten).
```

In ea52b59e5 ist die Prüfung der fertigen Vorschau getrennt. Der zusätzliche Test verhindert den Start vor dem Ende der Vorschau und nach einer geänderten Freigabe.

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Eine große Datei von einem Netzlaufwerk kopieren und den Vorgang abbrechen. Die App verarbeitet pro Profil einen Schreibvorgang zur Zeit, weil sich alle Fenster das Sicherungsbudget teilen.
