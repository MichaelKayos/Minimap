---
stage: verify
---
# 40: „Suche im Fokus beim Anhängen“ scheitert unter Last

**Früher:** `technik/203`

**What to build:** Der E2E-Fall `05b-raster-anhaengen-und-last` › „lässt die Suche im Fokus, wenn das Terminal dahinter fertig anhängt (Feinschliff 25, suche/07)“ hält unter Last nicht: Im parallelen Lauf hing das Terminal in zwei von drei Läufen nicht innerhalb von 20 s an. Einzeln und seriell besteht er.

**Type:** bug

**Status:** ready-for-agent

## Kontext

Messung: [e2e-messung.md](../research/e2e-messung.md). `tests/e2e/parallel.mjs` wiederholt ihn derzeit einzeln und meldet ihn als „unter Last gescheitert“. Klären, ob die App unter Last zu langsam anhängt (dann ein Befund der App) oder ob der Fall auf etwas wartet, das unter Last später kommt.

## Abnahmekriterien

- [x] Ursache geklärt: App oder Fall.
- [x] Drei parallele Läufe ohne Wiederholen dieses Falls.

## Comments

**2026-12-14 (Orchestrator, berichtigt):** Ursache gemessen. Die App verhält sich wie entworfen; der Fall hing an den Resten des Falls davor.

- Ablauf (Proben im Hauptprozess, inzwischen entfernt): Fall 27 („weniger Bewegung“) und Fall 28 nahmen dieselben drei Sessions `zoegert0…2`. Beim Öffnen des Projekts in Fall 28 werden die Anhänge aus Fall 27 getrennt: Bitte zu enden, nach 3 s hart beenden, danach 1 s Frist (`FORCE_AFTER_MS`, `GIVE_UP_AFTER_MS` in `src/shared/terminal/terminal-ending.ts`). Das neue Anhängen derselben Sessions wartet in der Phase `ending` von `session-access.ts` darauf, wird nach der Frist mit `busy` abgelehnt („Die Terminalverbindung ließ sich nicht vollständig trennen“), und ein drittes sofort (`waitingOnWriters` mit `waitExpired`). Das Warten gibt es also schon; mein erster Vorschlag, eines einzubauen, war falsch, ebenso die Vermutung `attachAdmission` (der Zweig lief nie).
- Gemessen, Bitte bis Ende je PTY: in einem ruhigen Lauf 140 Anhänge, Median 88 ms, höchstens 0,33 s. Im Lauf mit Ausfall brauchten die Anhänge typisch 1,95 s, zehn aus Fall 26/27 endeten alle im selben Augenblick nach 19,1 s trotz hartem Beenden (der Fall 27 dauert deshalb 20 s), und die drei aus Fall 27 endeten 5,7 s nach der Bitte, 1,6 s nach der Ablehnung. Auf dem Rechner lief daneben ein weiterer E2E-Lauf einer anderen Arbeitskopie.
- Die Frist ist mit Absicht kurz (ADR 0018), und ein neues Anhängen gelingt, sobald das Ende kommt (`writer-evidence.test.ts`, „beendet das Warten begrenzt …“). Unter Last erscheint „Erneut versuchen“ also früher, als der Prozess wirklich endet; ob die Fristen länger werden sollen, entscheidet der Nutzer, nicht dieser Fall.
- Behoben im Fall: `withHeldAttaches(block, …)` gibt Fall 27 und Fall 28 eigene Sessions (`zoegert0x`, `zoegert1x`).
- Nachher drei volle parallele Läufe (`npm run test:e2e:parallel`, 467–471 s): `05b › suche/07` bestand jedes Mal ohne Wiederholen. Weiter unter Last gescheitert und einzeln grün: `16-popup-ziehen` und `28-shell-oeffnen` in allen dreien, dazu `05c` (Messung mit zwanzig Kacheln) zweimal und `02` (reliability/09) einmal. Das ist Last des Rechners, kein Teil dieses Tickets.
