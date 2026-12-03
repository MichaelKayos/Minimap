# 07: Kleine Korrekturen, unabhängig vom Rest (Arbeitspaket 0.6)

**What to build:** Vier Korrekturen, die an keinem Umbau hängen. Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.6, und die Befunde D3, D7, D8 und F im [Review](../../../docs/review/review.md).

- Menü ohne `role: 'appMenu'` unter Windows und einheitlich deutsch (D3).
- Eine unbekannte Plattform endet mit klarer Meldung, statt still die macOS-Variante zu bekommen (D7).
- `webPreferences` nennt `sandbox`, `contextIsolation` und `nodeIntegration` ausdrücklich. Alle Rechte-Anfragen der Oberfläche werden abgelehnt (F).
- Der Kopf des Glossars sagt nicht mehr „macOS now, Windows later“ (D8).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Menü: unter Windows ohne `appMenu`, alle Einträge deutsch; dazu ein Test oder eine Zeile in der Windows-Checkliste (6.1)
- [ ] Unbekannte Plattform endet mit klarer Meldung; dazu ein Test oder eine Zeile in der Windows-Checkliste
- [ ] `webPreferences` ausdrücklich gesetzt und alle Rechte-Anfragen abgelehnt; dazu ein Test oder eine Zeile in der Windows-Checkliste
- [ ] Kopf von `GLOSSARY.md` nennt macOS und Windows

## Comments

- Die Windows-Checkliste (6.1) gibt es noch nicht als Datei. Wer hier eine Zeile braucht, legt die Datei an.
