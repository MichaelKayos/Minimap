---
resolved_from: ready-for-agent
stage: verify
---

# 07: Agentenprofile anlegen und bearbeiten

**What to build:** Dialog „Agenten“ mit Liste und Profil: Name, ID, Beschreibung, Rollenprompt, Modell, Aufwand, Vorlage, Aktivierung, Rechte und „Darf schreiben an“; gespeichert als `.minimap/agents/<id>.md`.

**Type:** task

**Blocked by:** 04, 05

**Status:** resolved

Plan: [spec.md](../spec.md), §4.5, Q8, Q9, Q15, Q18, MI-02. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [x] Liste mit Aktivierung (*bei Adressierung*, *manuell*, *deaktiviert*) und Rechten (*nur lesen*, *bearbeiten*, *eigene Einstellungen*); „Agent anlegen“ und „Bearbeiten“.
- [x] Speichern schreibt das Profil atomar; die ID bleibt stabil; zwei Profile überstehen einen Neustart (MI-02).
- [x] Ungültige Profile stehen mit Grund in der Liste und lassen sich nicht aktivieren (MI-02).
- [x] „Darf schreiben an“ ist die einzige Quelle für `allowed_targets`; Nachrichten können sie nicht erweitern (Q18, D10).
- [x] Keine Anmeldedaten oder Geheimnisse im Profil (§9.1).
- [x] Unit-Tests für Profil-Schema und Writer; e2e: zwei Profile anlegen, Neustart, eines bearbeiten.

## Comments

- Beim Rebase auf 06 überlappten die Inbox-IPC-Routen, der Vertrag und die Ansicht. Die Zusammenführung erhält beide Schreibwege und Dialoge.

- Profil-Liste und Editor mit versionsgebundenem, atomarem Schreibweg umgesetzt. Ungültige Dateien sind mit Grund sichtbar. Eine reparierbare Datei beginnt im Editor mit deaktivierter Aktivierung.
- 14 gezielte Tests (Profil-Schema, Writer, Dialog, lesende Inbox und IPC-Kanalnamen) bestanden. Fake-E2E für zwei Profile, Neustart und Bearbeiten liegt vor. Der integrierte E2E-Lauf und der visuelle Abgleich folgen am Ende der Wellen.

- Fake-Electron-E2E meldete beim Speichern einen Klonfehler durch reaktive Profilfelder. Der Store liest das Profil samt Empfängerliste am IPC-Schema neu, bevor er es an die Electron-Bridge übergibt.

- Fake-E2E für zwei Profile, Neustart, stabile ID und ungültige Profildatei bestanden.

- Nachprüfung auf `427124dc`: Profil-Writer, Parser und Dialogtests bestanden. Fake-E2E 41 bestätigte zwei angelegte Profile, Neustart, stabile ID und Bearbeitung (`run-n1VuMQ`). 04 und 05 sind geschlossen. Abnahme bestanden.
