# 09: `claimReplace` im Datei-Port schließt das Fenster zwischen Prüfen und Ersetzen

**Früher:** `reliability/13`, davor `technik/193`

**What to build:** `update` mit `expect` im Port `EnvironmentFiles` so ersetzen, dass die App nie einen Stand überschreibt, den sie nicht gesehen hat: Zieldatei zur Seite umbenennen, den beiseitegelegten Stand prüfen, den neuen Text mit `link` anlegen. Gilt für alle Aufrufer: Tickets, `.minimap/workflow.json` und das Design Studio.

**Type:** task

**Blocked by:** –

**Status:** needs-triage

## Entwurf

Bezug: [design-studio/07](../../design-studio/issues/07-spike-ablage-studio.md), Bericht [Spike 07](../../design-studio/research/spikes/07-ablage-studio.md) §3.2 und §3.4 (Branch `spike/design-studio-07`, Nachbau `spikes/design-studio-07/lib/claim.mjs`); Entscheidung S2 in der [Spec des Design Studios](../../design-studio/spec.md); architecture/90 (`update` als ein Schreibweg).

**Was heute passiert:** `update` prüft `expect` und legt dann eine Temp-Datei über das Ziel (`writeText` am Port `src/main/ports/environment-files.ts`, Adapter `src/main/adapters/node-files/`). Zwischen Ende des Prüfens und Ende des Umbenennens liegen gemessen 2,24 ms (Median), p95 4,39 ms, höchstens 10,8 ms (Windows, NTFS, 300 Läufe). Speichert ein externer Editor in diesem Fenster, geht sein Stand ohne Anzeige verloren: unter Dauerlast 20 Mal bei 209 Schreibvorgängen der App (18 Läufe, drei Speicherarten: an Ort und Stelle 1, Temp + Umbenennen 5, Sicherung wie vim 14), im menschlichen Takt etwa 1 : 7.500 je Schreibvorgang. Zwei App-Prozesse ohne gemeinsame Sperre verlieren 7 Stände bei 158 Schreibvorgängen.

**Vorschlag (nachgebaut, nur Windows gemessen):** Ziel zur Seite umbenennen (danach hat nur die App, was dort lag), den beiseitegelegten Stand gegen `expect` prüfen, den neuen Text mit `link` anlegen, was an allem scheitert, was inzwischen neu entstand. Passt der Stand nicht, wird er mit `link` zurückgelegt; entstand inzwischen etwas Neues, bleibt er als sichtbare Konfliktkopie liegen. Gemessen: 0 ungesehen überschriebene Stände bei 859 Schreibvorgängen gegen alle drei Editor-Arten, 0 bei 315 gegen einen zweiten App-Prozess.

**Preis:** Für wenige Millisekunden fehlt die Datei (Editoren und Agenten lesen `missing`); unter Dauerlast 93 Konfliktkopien in 18 Läufen, auch in eingecheckten Ordnern wie `.minimap/studio/notes/` und `.scratch/`; braucht harte Verweise (NTFS, APFS, ext4), auf FAT ein Rückfall wie `createFrom`.

## Abnahmekriterien

- [ ] `update` mit `expect: { version }` überschreibt nie einen Stand, der nach dem Lesen entstand: Test mit Editor in eigenem Prozess (an Ort und Stelle, Temp + Umbenennen, Sicherung) unter Dauerlast ergibt 0 ungesehen überschriebene Stände, auf Windows, macOS und Linux.
- [ ] Zwei App-Prozesse ohne gemeinsame Sperre verlieren keinen Stand (Test).
- [ ] Konfliktkopien tragen einen Namen, den weder das Board noch das Studio als Ticket, Rückmeldung oder Auftrag liest (Test mit den ID-Mustern beider Leser), und die Oberfläche zeigt sie als Wort.
- [ ] Ohne harte Verweise (FAT) gilt der Rückfall wie `createFrom`; der Grund steht als geschlossener Wert am Port.
- [ ] Alle Aufrufer von `update` (Tickets, `workflow.json`, Studio) laufen über den neuen Weg; ihre Tests bleiben grün.
- [ ] Ein Lesen während des kurzen Fehlens der Datei führt bei Board und Studio zu erneutem Lesen, nicht zu „gelöscht“.
- [ ] `npm run check` grün.

## Comments

- 2026-12-12, angelegt aus Spike design-studio/07 nach Entscheidung S2: Das Studio-MVP baut mit `update` wie heute und nimmt die Lücke vorerst an; dieses Ticket entscheidet, ob `claimReplace` für alle Aufrufer kommt.
