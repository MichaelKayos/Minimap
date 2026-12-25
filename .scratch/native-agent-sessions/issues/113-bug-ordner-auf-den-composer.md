# 113: Bug: Ein Ordner auf dem Composer meldet, die Laufzeit könne die Eingabe nicht

**What to build:** Zieht man einen Ordner aus dem Explorer auf den Composer, steht dort „Diese Eingabe ist bei der verbundenen Laufzeit nicht verfügbar.“; in Wahrheit nimmt der Composer nur Dateien an, gleich bei welchem Anbieter.

**Type:** bug

**Status:** needs-triage

## Was passiert

`explorerFile` in `src/renderer/src/composables/use-native-references.ts` fasst zwei Gründe zusammen: Fehlt der Pfad oder kann der Anbieter keine Dateibezüge, setzt es `unsupported`. Für einen Ordner gibt `droppedPath` (`src/renderer/src/frame/drag-data.ts`) immer `undefined`. Der Ordner wird also richtig abgelehnt, nur der Grund stimmt nicht. Wer die Meldung liest, sucht den Fehler beim Anbieter oder wechselt ihn.

Der Text steht in `unsupported` unter `src/shared/i18n/de/native-references.ts` und `src/shared/i18n/en/native-references.ts`. Der Composer der leeren rechten Leiste nutzt denselben Weg.

## Was passieren sollte

Ein eigener Satz sagt, dass hier nur Dateien gehen. Kann der Anbieter wirklich keine Dateibezüge, bleibt die heutige Meldung.

## Schritte zum Nachstellen

1. Einen Chat öffnen, dessen Anbieter Dateibezüge kann.
2. Einen Ordner aus dem Explorer auf den Composer ziehen und loslassen.
3. Die Meldung über dem Eingabefeld lesen.

## Abnahmekriterien

- [ ] Ein Test lässt einen Ordner auf den Composer fallen: vor der Änderung rot, danach nennt die Meldung den Ordner als Grund, und kein Bezug entsteht.
  - Prüfung: standard · Fall in `NativeReferences.test.ts`, Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Kann der Anbieter keine Dateibezüge, steht für eine Datei weiter die heutige Meldung.
  - Prüfung: standard · Komponententest mit einer Fähigkeit, die nicht `confirmed` ist · manual
- [ ] Der neue Satz steht im Katalog auf Deutsch und Englisch.
  - Prüfung: standard · Beide Sprachen angesehen · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr, im Chat und in der leeren rechten Leiste.
  - Prüfung: standard · Meldung je Stelle im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-80, P2, hält nicht auf), dort auf `cda558bca` im E2E-Bau gesehen und schon auf `f7e1724df` so.
- 2026-12-25, bestätigt auf `24bb78bbf`: Ein Wegwerf-Komponententest mit bestätigten Dateibezügen zeigt beim Ordner genau diese Meldung und keinen Bezug. Die leere rechte Leiste nur gelesen, in der App nicht nachgestellt.
- Ein Ordner im Terminal wird dagegen als `@pfad` eingefügt (dateien/07). Ob der Composer Ordner annehmen soll, ist eine eigene Frage und nicht Teil dieses Tickets.
