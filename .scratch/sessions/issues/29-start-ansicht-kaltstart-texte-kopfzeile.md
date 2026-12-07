# 29: Start-Ansicht: Kaltstart, Texte, ruhige Kopfzeile

**Früher:** `feinschliff/04`

**What to build:** Vom Klick bis zum fertigen Bild sieht der Nutzer nur Schritte, nie einen Zwischentext von `claude`, und nichts in Rahmen oder Kopfzeile wechselt dabei. Befunde L1, L2, L5, L6, T5, T6, T7, T15, T18.

1. **Kaltstart** (L1, [Bild](../../technik/assets/feinschliff/kaltstart-zwischentext.jpg)): „Starting background service…“ ist ein Platzhalter wie „Attaching“. `src/shared/screen-settle.ts` bekommt:
   - die bekannten Zeilen als Liste, dazu diese,
   - eine allgemeine Regel: Solange der sichtbare Text nur aus einer kurzen Zeile besteht, die mit „…“ oder „...“ endet, ist es kein Bild,
   - eine Aufzeichnung der echten Ausgabe eines Kaltstarts (`claude` 2.1.336, Dienst vorher beendet) als Testdaten.
   Der Schritt heißt in dieser Zeit „Hintergrund-Dienst startet …“.
2. **Drei Formen je Schritt** (T5): laufend, fertig, gescheitert, je deutsch und englisch. Beispiel: „Session wird gestartet …“ · „Session gestartet“ · „Session konnte nicht gestartet werden“. Statt „Erstes Bild“: „Claude Code wird geladen …“ · „Bereit“. Die E2E-Fälle, die die alten Texte festhalten, ziehen mit.
3. **Keine springende Zeile** (T6): „Session gefunden“ erscheint erst, wenn der Schritt 300 ms läuft. Vorher steht er nicht in der Liste.
4. **Dauer am Schritt** (L6): direkt hinter dem Text, nicht am rechten Rand.
5. **Uhr und „dauert länger“** (T15): Die Uhr von „Terminal wird verbunden“ beginnt, wenn die Session an der Reihe ist. „Das dauert länger als üblich.“ gilt für die Summe ab Klick.
6. **Kopfzeile steht** (L2, L5, T7): Der gewünschte Name bleibt, bis die Session einen Titel hat. Kein „–“ als Status: bis zum fertigen Bild „startet“, bei Fehler „gescheitert“. Ort erst zeigen, wenn bekannt. Die Knöpfe stehen vom ersten Bild an da, ausgegraut. Der Chip der Session erscheint oben rechts nicht kurz mit „unbekannt“.
7. **Überblenden** (T18): je Session. Wechsel zu einer anderen Session blendet nichts über deren Terminal.

**Blocked by:** technik/24

**Status:** resolved

- [x] Unit-Tests für „das Bild steht“ mit der Aufzeichnung des Kaltstarts: kein Bild vor dem ersten echten
- [x] Mit echtem `claude`, Dienst vorher beendet: Bildfolge alle 500 ms vom Klick bis fertig liegt unter `../technik/assets/feinschliff/`. Kein Bild zeigt „Starting background service“, „Attaching“ oder ein leeres Terminal
- [x] Jeder Schritt hat drei Formen in beiden Sprachen. Kein Text der Form „… gestartet gescheitert“
- [x] E2E misst weiter Rahmen und Kopfzeile vor und nach, dazu jetzt: die Zeilen der Schrittliste ändern ihre Lage nicht
- [x] Kopfzeile: Name, Status und Knöpfe in jedem der Bilder aus Kriterium 2 an derselben Stelle. Kein „–“
- [x] Unit-Test: Uhr beginnt mit dem Zug der Session, „dauert länger“ nach 8 s gesamt
- [x] Unter macOS bleibt `outputFilter` unberührt, Test hält es fest

## Comments

- Dienst beenden für den Kaltstart: alle Sessions stoppen, dann den Hintergrund-Prozess von `claude` beenden. Den genauen Weg hier notieren, Ticket 24 braucht ihn wieder.
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (694 Unit-Tests), `npm run test:e2e` (59 + 2), Kaltstart mit echtem `claude` 2.1.336 in `D:\Projects\test`.
- Kaltstart: „Starting background service…“ kommt nicht nur von `claude --bg`, sondern beim Kaltstart auch in der Ausgabe von `claude attach` (gemessen: 5,5 s bis 8,5 s nach dem Klick). `screen-settle.ts` kennt die Zeile als Platzhalter, meldet sie (`onNote('service')`), dazu die allgemeine Regel (eine Zeile ≤ 60 Zeichen mit „…“/„...“). Testdaten: `src/shared/fixtures/cold-start-2.1.336.json`, aufgenommen mit `scripts/record-cold-start.mjs`.
- Bildfolge: `../technik/assets/feinschliff/04-kaltstart/` (23 Bilder, alle 500 ms, mit `frames.json`: Text und Lage von Titel, Status, Knöpfen, Rahmen je Bild). Titel, Status, Knöpfe und Rahmen stehen in allen Bildern an derselben Stelle. Kein Bild zeigt „Starting background service“, „Attaching“ oder ein leeres Terminal; die Zeit zeigt der Schritt „Hintergrund-Dienst startet …“.
- Abweichung T6: Statt „Session gefunden“ erst nach 300 ms einzublenden, stehen alle fünf Zeilen von Anfang an. Grund: Eine Zeile, die nach 300 ms dazukommt, schiebt die darunter, genau das Springen, das T6 abstellen soll. E2E misst die Lage der Zeilen vor und nach.
- Kopfzeile: Ohne Namen heißt die Session „Neue Session“, bis sie einen Titel hat (vorher wechselte sie beim fertigen Bild zu „Unbenannte Session“). Status „startet“ bleibt nach dem Bild, bis die Erkennung den Status kennt (gemessen: danach „frei“), statt „–“. Vor der ID stehen ✎, Beenden und Daneben ausgegraut da.
- Chip oben rechts: Erste Messung zeigte „Unbenannte Session · unbekannt“ von 1 s bis 5 s, weil die Erkennung die neue Session schon im Hintergrund anhängt (Aufbau ohne `fresh`). Behoben, zweite Messung ohne Chip.
- T18: Die Schritte blenden nur über dem Terminal ihrer eigenen Session aus; beim Wechsel zu einer anderen Session verschwinden sie sofort. Nur im Code und durch E2E-Lauf ohne Fehler geprüft, kein eigener Test.
- Offen, nicht Teil dieses Tickets: Die Zeile der Subagents unter der Kopfzeile zeigt „–“, solange sie unbekannt sind.
- Dienst beenden für den Kaltstart (für Ticket 24): alle Hintergrund-Sessions stoppen (`claude agents --json`, dann `claude stop <id>` je `kind: background`), danach endet `claude.exe daemon run --origin transient` von selbst, gemessen nach 5 s. Prüfen: `Get-CimInstance Win32_Process -Filter "Name='claude.exe'" | Where-Object CommandLine -match daemon` ist leer.
- macOS: `darwin.ts` nicht angefasst; neuer Test in `darwin.test.ts` hält fest, dass `outputFilter` auch die Zwischentexte unverändert durchreicht.
