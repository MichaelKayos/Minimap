---
stage: verify
---

# 104: Suite Bereit läuft nur unter Linux

**What to build:** Ein bereiter PR fährt alles unter Linux; Windows und macOS starten nur bei passenden Pfaden und dann nur mit Plattform-Suite, PTY und Paket.

**Type:** task

**Blocked by:** 99, 103

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md) · Entscheidungen 1, 7, 8

**Anforderungen:** A1, A2, A4, A5

`pakete.yml` ruft `checks.yml` vor einem Release je System auf. Dort laufen weiter die vollen Unit-Tests unter Windows und macOS.

## Abnahmekriterien

- [x] Ein bereiter PR ohne passende Pfade startet keinen Job unter Windows oder macOS
  - Prüfung: standard · `ci-workflows`-Test · manual
  - Beleg: test · `tests/unit/scripts/ci-workflows-stufen.test.ts` rechnet die Bedingungen je Auslöser aus · testarchitektur/104
- [x] Eine Änderung an `package-lock.json`, `scripts/package/`, `native/` oder am Terminal-Adapter startet Plattform-Suite, PTY und Paket auf beiden Systemen
  - Prüfung: standard · Test von `ci-umfang` · manual
  - Beleg: test · `tests/unit/scripts/ci-umfang.test.ts` (`platformScope`) und `ci-workflows-stufen.test.ts` · testarchitektur/104
- [x] Der Weg vor einem Release fährt unter Windows und macOS dieselben Tests wie heute
  - Prüfung: critical · Vergleich der Jobs mit `teil: windows` und `teil: macos` · manual
  - Beleg: test · `ci-workflows-stufen.test.ts`: `teil: windows` und `teil: macos` starten dieselben Jobs mit denselben Schritten wie vorher; kein Release-Lauf · testarchitektur/104
- [x] Die Probe „Entfernen“ läuft im PR nur bei Änderungen an der Liste der Kern-Erweiterungen, ihrer Dateiliste oder dem Skript
  - Prüfung: standard · Test von `probeScope` · manual
  - Beleg: test · `tests/unit/scripts/ci-umfang.test.ts` (`probeScope`) · testarchitektur/104
- [ ] Drei bereite PRs ohne passende Pfade kosten je Push rund 65 Runner-Minuten
  - Prüfung: standard · drei Lauf-IDs · manual

## Comments

**Umgesetzt (23.12.2026):** Dazu Entscheidung 8: Ein Push auf `main` fährt weder Probe noch Node 26. Zu den Pfaden des Plans kamen `scripts/native/`, `tests/pty/`, `vitest.pty.config.ts`, `checks.yml` und die Aktion `setup`.

- Offen: die Kosten an drei bereiten PRs ohne passende Pfade. PR 340 zählt nicht, er ändert `package.json`.

**2026-12-23.** Ins Nachprüfen: Offen sind die Kosten an drei bereiten PRs.
