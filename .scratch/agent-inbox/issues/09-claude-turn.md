---
resolved_from: ready-for-agent
stage: verify
---

# 09: Inbox-Turn mit Claude Code

**What to build:** Die Fähigkeit *Turns* des Claude-Providers (Q33) führt Zustellungen als kurze `claude -p`-Turns aus, mit festen Flags je Rechteprofil; Minimap schreibt die Antwort aus dem strukturierten Ergebnis.

**Type:** task

**Blocked by:** 03, 07, 08, 18

**Status:** resolved

Plan: [spec.md](../spec.md), §6, Q1, Q8, Q9, Q11, Q15, Q24, Q25, MI-03, MI-13, MI-21.

## Abnahmekriterien

- [x] Erster Turn je Agent und Chat mit `--session-id`, danach `--resume`; die Session-ID steht im Journal; Neuaufbau aus der Historie nur, wenn Fortsetzen scheitert (Q8, Q15).
- [x] Flags je `capability_profile`: `read-only` nur Lesewerkzeuge, `edit` Dateiänderungen im cwd, `full` die Einstellungen des Nutzers; nie `--dangerously-skip-permissions`. Ein `read-only`-Turn kann keine Datei ändern; fehlende Freigabe endet mit einer Frage „Freigabe nötig“ (Q9, MI-21).
- [x] Feste Binary und Argumente, keine Shell-Interpolation, Kontext über stdin; nur das Kontextminimum (§9.1).
- [x] Aus dem strukturierten Ergebnis (`reply`, `no_reply`, `delegate`, `request_human`) schreibt Minimap genau eine Antwort je Zustellung, richtig zugeordnet (Q11, MI-03).
- [x] Abgemeldet, nicht installiert, offline und Rate limit werden zu Gründen aus einer geschlossenen Menge; die Inbox bleibt lesbar; nie API-Key, kein Wechsel des Anbieters, keine Anmeldedaten lesen oder speichern (MI-13, Q24, Q25).
- [x] Unit-Tests mit Ersatz-`claude`; ein ausdrücklich freigegebener Smoke-Test mit echter CLI und eigener Anmeldung.

## Comments

- Start und Wiederaufbau über einen direkt aufgelösten Prozess mit bereinigter Umgebung, stdin und Valibot-Stream. Antwort und zusätzliche Freigabefrage bekommen getrennte im Journal reservierte IDs und verwenden denselben Schreiber wie die Chat-Oberfläche.
- `full` übernimmt geprüfte `allow`-, `ask`- und `deny`-Regeln sowie die Lesesperre und Schreibsperre außerhalb des Arbeitsordners. Erkannte verwaltete Dateien, pauschal erlaubende oder durch die Übergabe umgedeutete Regeln sperren die Ausführung. Verwaltung über GPO/MDM ohne erkennbare lokale Datei und tatsächliche Dateiänderungsgrenzen der echten CLI sind nicht verifiziert.
- Der Opt-in-Smoke `MINIMAP_REAL_CLAUDE_TURN=1` wurde nicht ausgelöst. Die Ersatz-CLI prüft Argumente, stdin, Rechteprofile, fehlenden Verlauf, Freigabe und Prozessabbruch. Die erste Prüfung der Ersatz-CLI erwartete irrtümlich ein nicht vorhandenes Feld; die Erwartung wurde korrigiert.

- Die Durchsicht zeigte, dass die beiden Verzeichnissperren im Profil `full` beim Filtern der Nutzereinstellungen verloren gingen. Die Freigabeprüfung übernimmt jetzt beide als geprüfte Schalter und verweigert ungültige Werte. Eine aktive oder nicht unterstützte Sandbox-Einstellung hält den Turn an, damit die Sandbox beim Übernehmen der übrigen Regeln erhalten bleibt. Die Ersatz-CLI prüft die tatsächlich übergebenen Einstellungen.
- Die Integrationsreview fand, dass ein fertiger Turn während eines unklaren Checkouts noch in den Chat schreiben konnte. Vor dem Start und beim Abschluss werden Checkout und Fingerabdruck der Quelle frisch geprüft. Der geordnete Schreiber wiederholt die Prüfung unmittelbar vor der Veröffentlichung. Ein Abschluss bei unklarer oder geänderter Quelle bleibt unklar.
- Fehlt dem Agenten das Schreibrecht zum Menschen, meldet der Zusteller „Freigabe nötig“ aus dem Journal. Die Meldung startet keinen Turn, lässt sich abbrechen und erweitert keine Empfängerliste. Die Freigabefrage für einen erlaubten Empfänger bleibt eine zugeordnete Nachricht.

- Ersatz-CLI und Fake-E2E prüfen Sessionbindung, Antwort, Wiederholung, Freigabe und Stopp. Der Opt-in-Lauf mit echter CLI wurde im integrierten Check bewusst übersprungen; die native Probe aus 03 bleibt dokumentiert.

- Nachprüfung auf `427124dc`: Die Ersatz-CLI bestätigt Rechteprofile, Fortsetzen, HTTP 429 und Prozessabbruch. Unter gleichzeitiger Prüflast meldete Windows den Abbruch mit der alten Frist vereinzelt als `unclear`. Die Bestätigung hat unter Windows jetzt bis zu vier Sekunden. Der Zusteller lässt eine zusätzliche Sekunde für die Worker-Rückmeldung. Ohne Bestätigung bleibt die Zustellung unklar. Der gezielte Abbruchtest bestand mit der Änderung. Der frühere Opt-in-Turn durch den Minimap-Adapter und die Nutzerentscheidung zum Ratenlimit stehen in 03.

- Der erste Gesamtcheck fand einen Ladefehler im Windows-Print-Worker: Die neue Laufzeitreferenz war beim direkten Start der TypeScript-Datei nicht auflösbar. Die Vier-Sekunden-Frist liegt jetzt im Worker-Modul selbst. Die gemeinsame Wiederholung der Plattform- und Turn-Tests bestand mit 32 Tests und einem übersprungenen Live-Smoke.
