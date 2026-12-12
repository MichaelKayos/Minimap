---
resolved_from: ready-for-agent
stage: verify
---

# 14: Agenten untereinander und Übergaben

**What to build:** Agenten schreiben einander nach der SOP direkt Nachrichtendateien; der Zusteller aktiviert erlaubte Ziele; Übergaben tragen eine feste Struktur.

**Type:** task

**Blocked by:** 09, 10

**Status:** resolved

Plan: [spec.md](../spec.md), §4.4, §4.6, §5, Q3, Q11, Q18, MI-04, MI-05, MI-15.

## Abnahmekriterien

- [x] SOP für Agenten (wie eine Nachricht geschrieben wird) liegt bei; eine nach der Baseline geschriebene Datei aktiviert Empfänger ohne Freigabe je Nachricht (Q3).
- [x] Ein Agent kann einen Chat eröffnen und einen zweiten ansprechen, ohne dass der Nutzer weiterleitet; nur an `allowed_targets` (MI-04, Q18).
- [x] Das Ergebnis `delegate` wird zu einer Nachricht an den genannten Agenten, wenn er erlaubt ist, sonst zu einem Grund (Q11).
- [x] Übergaben enthalten Ziel, Quelle, Entscheidungen, Artefakte, offene Fragen und nächste Aktion; Antworten verweisen auf die Übergabe (MI-15).
- [x] Unbekannte Absender oder verbotene Ziele werden *abgebrochen* mit Grund.
- [x] e2e mit Ersatz-Runtime: Agent zu Agent, Runde mit drei Agenten, Übergabe.

## Comments

- [SOP für die Agent Inbox](../../../docs/agents/agent-inbox.md) beschreibt unveränderliche Dateien, atomare Veröffentlichung, Adressierung und Kausalkette. Übergaben werden beim Lesen und Schreiben auf Abschnitte und Quelle geprüft. Ein strukturiertes `delegate` mit freiem Text wird als Auftrag veröffentlicht, eines mit vollständigen Abschnitten als Übergabe. Die Antwort-ID, Ursprungsnachricht und Kausalkette bleiben erhalten.
- Unbekannte oder deaktivierte Weitergabeziele dürfen durch ein Profil allein nicht aktiviert werden. Das Rundenkennzeichen der Nachricht gilt auch innerhalb eines adressierten Chats. Der bisherige Rundenmodus und der Ausschluss von Folgeaktivierungen durch Antworten bleiben wirksam.
- Der gezielte Node-Lauf für Zustellung, Markdown und Schreiben mit maximal einem Worker war grün (27 Tests). Die neuen Fake-E2E-Fälle für Agenten-Chat, strukturierte Weitergabe und Dreier-Runde sind gebaut. Ihre Ausführung folgt in der integrierten Prüfung.
- Erste Typprüfung: `TS2339` und `TS2322` in `scan.ts` nach dem neuen Ablehnungszweig. Das explizite Rückgabeergebnis von `readMessage` behebt die generische Typinferenz. Die folgende E2E-Typprüfung fand `TS18048` im neuen Test (`participant` möglicherweise undefiniert). Ein benannter Datensatz ersetzt das ungenau typisierte Array.
- Nach den Korrekturen waren Node- und E2E-Typprüfung und die Formatprüfung der geänderten Dateien grün. Gezieltes ESLint meldete keine Fehler und eine bereits auf der Basis dieses Worktrees bestehende Warnung für 429 Codezeilen in `delivery-engine.ts`. Die Änderung an dieser Datei ersetzt eine Zeile.
- Der Ersatzlauf prüft den Neustart nach einer veröffentlichten Weitergabe bei einem unklaren und bei einem bereits erledigten Ursprungslauf. Nur die im Journal reservierte und der gleichen Session zugeordnete Weitergabe erreicht den erlaubten Empfänger. Eine weitere historische Datei und eine abweichende Session-ID bleiben ohne Zustellung.

- Fake-E2E für externe Datei-Übergabe, autorisierte Weitergabe und eine Runde mit drei Agenten bestanden.

- Nachprüfung auf `427124dc`: Fake-E2E 44 bestätigte die direkte Datei-Übergabe, eine strukturierte Weitergabe an denselben Zielagenten und genau eine Aktivierung pro Agent in der markierten Runde (`run-n1VuMQ`). Die gezielten Zustelltests bestanden. 09 und 10 sind geschlossen.
