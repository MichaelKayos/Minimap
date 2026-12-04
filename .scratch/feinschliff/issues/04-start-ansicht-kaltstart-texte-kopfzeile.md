# 04: Start-Ansicht: Kaltstart, Texte, ruhige Kopfzeile

**What to build:** Vom Klick bis zum fertigen Bild sieht der Nutzer nur Schritte, nie einen Zwischentext von `claude`, und nichts in Rahmen oder Kopfzeile wechselt dabei. Befunde L1, L2, L5, L6, T5, T6, T7, T15, T18.

1. **Kaltstart** (L1, [Bild](../assets/kaltstart-zwischentext.jpg)): „Starting background service…“ ist ein Platzhalter wie „Attaching“. `src/shared/screen-settle.ts` bekommt:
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

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unit-Tests für „das Bild steht“ mit der Aufzeichnung des Kaltstarts: kein Bild vor dem ersten echten
- [ ] Mit echtem `claude`, Dienst vorher beendet: Bildfolge alle 500 ms vom Klick bis fertig liegt unter `assets/`. Kein Bild zeigt „Starting background service“, „Attaching“ oder ein leeres Terminal
- [ ] Jeder Schritt hat drei Formen in beiden Sprachen. Kein Text der Form „… gestartet gescheitert“
- [ ] E2E misst weiter Rahmen und Kopfzeile vor und nach, dazu jetzt: die Zeilen der Schrittliste ändern ihre Lage nicht
- [ ] Kopfzeile: Name, Status und Knöpfe in jedem der Bilder aus Kriterium 2 an derselben Stelle. Kein „–“
- [ ] Unit-Test: Uhr beginnt mit dem Zug der Session, „dauert länger“ nach 8 s gesamt
- [ ] Unter macOS bleibt `outputFilter` unberührt, Test hält es fest

## Comments

- Dienst beenden für den Kaltstart: alle Sessions stoppen, dann den Hintergrund-Prozess von `claude` beenden. Den genauen Weg hier notieren, Ticket 24 braucht ihn wieder.
