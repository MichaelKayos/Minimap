# 19: Test „nimmt eine gemeldete Datei auf, nur wenn sie sich geändert hat“ scheitert unter Last

**Früher:** `testing/21`, davor `technik/101`

**What to build:** Der Test in `tests/unit/main/adapters/claude-data/watch-folder.test.ts` scheitert im vollen Lauf gelegentlich mit `size: 0` statt `3`; einzeln ist er grün.

**Type:** bug

**Status:** needs-info — Entwurf durch 62b41f5 überholt

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Der Test in `tests/unit/main/adapters/claude-data/watch-folder.test.ts` scheitert im vollen Lauf gelegentlich mit `size: 0` statt `3`; einzeln ist er grün.

## Was passieren sollte

Der Test ist auch unter Last grün.

## Schritte zum Nachstellen

1. `npm run check` auf einer ausgelasteten Maschine.
2. Gesehen am 8. Dezember 2026 im ersten Lauf; acht Einzelläufe und ein zweiter Gesamtlauf waren grün.

## Entwurf

- Zeile 95 meldet `touched` und schreibt gleich danach `writeFile(file, '123')`, ohne auf das eingereihte `stat` zu warten. Unter Last sieht `stat` die Datei gekürzt und noch nicht geschrieben; `waitFor(length 2)` fängt dann `[1, 0]`.
- Der Fehler liegt im Test, nicht in `watch-folder.ts`: Dort berichtigt die nächste Meldung den Stand. Der Test wartet, bis die erste Meldung ohne Änderung verarbeitet ist, bevor er schreibt.

## Abnahmekriterien

- [ ] Der Test ist so gebaut, dass die Reihenfolge feststeht (kein Schreiben, während ein `stat` aussteht).
- [x] 50 Läufe der Datei nacheinander unter künstlicher Last (parallel laufender `npm test`) sind grün; das Ergebnis steht unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.7.
- 2026-12-08, Nachstellen (Fund/technik-101): Der Fehler reproduziert sich am alten Test (Stand vor `62b41f5`): 1 von 30 Läufen rot mit `size: 0` statt `3` (`zz-alt-watch-folder.test.ts`, nur temporär, wieder gelöscht). Der Test in der Basis (`62b41f5`) hat den unbeobachteten Schreibvorgang nicht mehr: Er wartet nach der ersten Meldung auf `changed`, bevor er `writeFile(file, '123')` ausführt. Sein Kommentar „Erst fertig schreiben, dann melden“ benennt dieselbe Ursache.
- Abweichung vom Entwurf: Der Entwurf beschreibt die Zeilen vor `62b41f5` (Meldung ohne Änderung, dann Schreiben). Der Fehler, den der Entwurf meint, ist in der Basis schon behoben. Der Entwurf ist damit für diesen Stand veraltet; deshalb habe ich keinen Code geändert und das Kriterium „Test so gebaut, dass die Reihenfolge feststeht“ **nicht** abgehakt. Ein Review entscheidet, ob der Stand aus `62b41f5` genügt.
- Rest-Fenster (nicht geändert): Nach `waitFor(length 2)` kann die Prüfung der zweiten Meldung (ohne Änderung) noch laufen, wenn `rm(file)` im Test startet. Die Ergebnisliste ist in beiden Reihenfolgen gleich (`[1, 3, entfernt]`), daher wird der Test nicht rot. Das ist keine Schreibstörung, aber die Reihenfolge ist an dieser Stelle nicht ganz festgelegt.
- 50 Läufe der Datei nacheinander (`npx vitest run tests/unit/main/adapters/claude-data/watch-folder.test.ts`, aktueller Test): 50 von 50 grün. Last: parallel eine Schleife `npx vitest run tests/unit --no-coverage` (bis zu sechs Durchläufe); ein Lauf dieser Schleife zeigt in seinem Protokoll „Killed“. Die Maschine war bei etwa 7 Load-Average (andere Agenten). Protokolle liegen unter `/tmp/claude-1000/s/727192031673/scratchpad/`.
- `npm run check`, erster Lauf: rot. Schritt: Unit-Tests (vitest). Fehler: `tests/lint/oberflaeche-links.test.ts` › „hat keine Vorlage in src/renderer mit target=\"_blank\"“: `TestTimeoutError: Test timed out in 30000ms` (32 s). Das betrifft `app-rahmen/33` und nicht diesen Test; vermutlich Last. Ein zweiter Lauf direkt danach war grün: 414 Testdateien, 4376 Tests bestanden, 15 übersprungen; Exit 0. Die Kriterien stützen sich auf diesen zweiten Lauf.
- Nicht geprüft: Windows (dort gibt es die Junction-Variante des Tests, nicht Teil dieses Tickets).
- Ein Ticket-Status bleibt `ready-for-agent`, es gibt kein `stage: verify`, weil das Kriterium zur Reihenfolge offen ist.
- 2026-12-08, Koordination (Plan Fundament): Das Ticket beschreibt einen Stand vor `62b41f5`. Dieser Commit (PR 20) lässt den Test schon auf die erste Meldung warten, bevor er schreibt; der alte Test ließ sich nachstellen, der aktuelle blieb in 50 Läufen unter Last grün. Status `needs-info`: Ein Mensch entscheidet, ob `62b41f5` das Ticket erledigt (dann schließen) oder ob das Rest-Fenster nach `waitFor(length 2)` noch festgelegt werden soll.
