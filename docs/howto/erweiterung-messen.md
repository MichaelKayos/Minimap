# Eine Nutzer-Erweiterung im Systemmonitor messen

Der Haupt-Teil einer aktiven Erweiterung kann benannte Vorgänge messen. Im Manifest stehen die Namen im optionalen Feld `diagnostics`. Ältere Manifeste und der bestehende `api.logger` bleiben gültig. Freier Protokolltext gehört nicht in eine Messspanne.

```json
{
  "id": "messprobe",
  "name": "Messprobe",
  "version": "1.0.0",
  "minAppVersion": "0.1.0",
  "main": "dist/main.js",
  "diagnostics": ["abgleich"],
  "messages": { "en": {} }
}
```

Der folgende Ausschnitt gehört in einen bestehenden Auftrag des Haupt-Teils. Die Messung bleibt optional, auch wenn ein älterer Host den Zugang noch nicht kennt.

```ts
const finish = api.diagnostics?.start('abgleich')
let outcome: 'ok' | 'failed' = 'failed'
try {
  const result = await abgleichen()
  if (!('reason' in result)) outcome = 'ok'
  return result
} finally {
  finish?.(outcome)
}
```

Im Systemmonitor „Messungen von Erweiterungen“ aufklappen. Eine Zeile nennt die Erweiterung mit der Nummer ihrer Messinstanz, den Vorgang, das Ergebnis, die Dauer und die Ablaufkennung. Die Dauer misst der Hauptprozess zwischen den beiden Meldungen. Sie kann von der reinen Rechenzeit abweichen. Ein Eintrag belegt eine Meldung des Haupt-Teils. Eine fachliche Abnahme erfordert eigene Prüfnachweise.

## Grenzen

- Nur Namen aus der Erklärung, maximal 50, je 1 bis 48 Kleinbuchstaben, Ziffern oder Bindestriche mit einem Kleinbuchstaben am Anfang. Der Host bindet den Instanzschlüssel. Projektpfade, Zeitstempel, Quellkennungen und Meldungstexte sind keine Eingaben der API.
- Der Hauptprozess prüft Verbindung, laufenden Haupt-Teil, Schalter und aktuelle Ordnerzuordnung. Eine profilweite Installation liefert profilweite Messungen. Ordnergebundene Einträge erscheinen ausschließlich im zugehörigen Fensterkontext. Die Messhistorie bleibt im Speicher.
- Pro Messinstanz höchstens 16 offene Spannen und 60 Starts je Minutenfenster. Weitere Starts werden verworfen. Bei Abmeldung oder Verbindungswechsel enden offene Spannen als abgebrochen. Eine alte Antwort beendet keine neue Spanne.
- Maximal 256 beendete Erweiterungsmessungen im gemeinsamen Verlauf. Die Ansicht zeigt die letzten 64 für den aktuellen Kontext. Es gibt keinen Netzwerkexport. Die Schnittstelle begrenzt übergebene Daten. Sie ist keine Sandbox zwischen beliebigen Modulen im selben Hostprozess.

[Vertrag](../../src/shared/diagnostics/extension.ts) · [Aufsicht](../../src/main/ipc/plugins/extension-diagnostics.ts) · [Messspeicher](../../src/main/diagnostics/extension-traces.ts) · [Electron-Prüfung](../../tests/e2e/jobs/16-minimap-einstellen/erweiterung-messen.e2e.mjs)
