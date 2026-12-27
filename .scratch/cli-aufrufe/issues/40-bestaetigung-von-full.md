---
stage: verify
---

# 40: Bestätigung von `full` einmal je Session

**What to build:** Die Wahl des Profils `full` (heute `bypass`) im nativen Chat fragt einmal je Session an Ort und Stelle nach, bevor sie wirkt (Q11); heute setzt `changeAccess` das Profil sofort (`renderer/src/composables/use-native-options.ts:111-113`).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Wahl von `full` setzt das Profil erst nach einer Bestätigung in der Zeile der Wahl selbst (kein Dialog des Systems, kein Fenster darüber); bis dahin bleibt das vorige Profil und der nächste Turn nimmt es.
  - Prüfung: standard · Komponententest: Wahl ohne Bestätigung ändert `options.profile` nicht, mit Bestätigung schon · manual
  - Beleg: test · use-native-options.test.ts, NativeOptions.test.ts: Profil erst nach „Bestätigen“ · 7d8ee0892
- [x] Einmal je Session: nach der Bestätigung fragt ein erneuter Wechsel auf `full` in derselben Session nicht wieder; eine neue Session fragt wieder; die Bestätigung wird nicht gespeichert.
  - Prüfung: standard · Komponententest mit zwei Sessions · manual
  - Beleg: test · NativeOptions.test.ts: zwei Sessions, nur einmal je Session, nicht gespeichert · 7d8ee0892
- [ ] Abbrechen lässt das vorige Profil; Status und Warnung (`bypassHint`) stehen als Wort, Texte nur aus `src/shared/i18n/de/` und `en/`, ohne erklärenden Hinweistext über die Warnung hinaus.
  - Prüfung: review · Vergleich der Texte, Impeccable-Kritik ohne Befund dazu · studio
- [x] Gilt für jeden Anbieter, der `full` anbietet; eine Abweichung der Profilabbildung (29) nimmt die Bestätigung nicht weg.
  - Prüfung: standard · Komponententest je Anbieter mit `full` · manual
  - Beleg: test · use-native-options.test.ts: claude, codex, ollama fragen bei full; Entscheidung nur nach Schlüssel (confirmsProfile) · 7d8ee0892
- [ ] Live geprüft bei 1280 und 1030 px, Übergang gefilmt.
  - Prüfung: standard · Screenshots und Film im Ticket · studio

## Comments

- 2026-12-21: Dialog „Neue Session“ und Inbox-Profil bekommen die Bestätigung auch (Q16), in Ticket 41; dieses Ticket deckt den nativen Chat und baut die Bestätigung so, dass 41 sie wiederverwendet.
- 2026-12-21 (Umsetzung, Writer): Die Wahl von `bypass` (künftig `full`) im Menü „Berechtigungen“ wartet in ihrer Zeile auf „Bestätigen“ oder „Abbrechen“, mit dem Zustand „Bestätigung offen“ als Wort und `bypassHint` als Warnung; bis dahin bleiben Profil, Chip und Planen unverändert. Abbrechen, Esc, Klick daneben und der Knopf des Menüs lassen das vorige Profil. Einmal je Session: Erinnerung nur im Speicher des Stores `native-chat` (`fullConfirmed`, `confirmFull`), keine Datei; gemerkt erst, wenn das Profil wirklich gesetzt ist; `handOver` nimmt sie vom Entwurf der rechten Seitenleiste mit an die neue Session, der nächste Entwurf fragt wieder. Ob ein Profil bestätigt werden muss, entscheidet nur `confirmsProfile` an der Kennung (`sessions/native-options.ts`), nicht der Anbieter oder seine Abbildung; heute bietet nur Claude das Profil an, die Tests prüfen claude, codex und ollama mit angebotenem Profil. Für 41 wiederverwendbar: `components/sessions/FullConfirmation.vue` (Zustand, zwei Knöpfe, ohne Wissen über Sessions; `item` für Menüeinträge). Die Gruppe des Menüs ist jetzt `NativeOptionGroup.vue` (Komplexität der Vorlage). Tests: `use-native-options.test.ts`, `NativeOptions.test.ts`. Offen: Live-Prüfung bei 1280 und 1030 px mit Film (auch Menü „Modell und Aufwand“, dessen CSS umgezogen ist) und die Impeccable-Kritik (Kriterien 3 und 5); Frage: ein nach dem Neustart wiederhergestellter Entwurf mit `bypass` wirkt ohne neue Bestätigung.
- 2026-12-23 (Live-Prüfung, Polish): Menü „Berechtigungen“ im nativen Claude-Chat bei 1280 und 1030 px mit Film: `bilder/full/chat-full-1280.png`, `chat-full-1030.png`, `chat-full-film.png`; die Bestätigung erscheint in der Zeile ohne Sprung. `FullConfirmation` nimmt kleine Knöpfe und den Innenabstand jetzt nur im Menü (`item`, Klasse `in-menu`), siehe 41 (Commit 0870105bf). Nicht geändert, älter als dieses Ticket: Die Einträge des Menüs tragen erklärende Sätze. Kriterien nicht abgehakt.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 0b78c5353, 42f09ab0e, 36e20ef59, 115e58f59, f4f595a96; später 0870105bf und 7d8ee0892 (41). CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 3 von 5; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 3: Abbrechen, Esc und „Bestätigung offen“ getestet (NativeOptions.test.ts); die Impeccable-Kritik ist nicht gelaufen; Kriterium 5: für Claude erfasst (bilder/full/chat-full-1280/1030, chat-full-film, 9b3ff74a3); die Bestätigung in den Chat-Optionen von Codex ist nicht erfasst, weil sie eine Codex-Anmeldung braucht.
  - Von Hand prüfen: Codex-Chat mit `full` nach Anmeldung; ein nach Neustart wiederhergestellter Entwurf mit `bypass` wirkt ohne neue Bestätigung; Impeccable-Kritik.
