---
stage: build
---

# 08: Sessionkontext, Modell und Freigaben bedienen

**What to build:** Modell und Aufwand für den nächsten Auftrag wählen, wirksame Einstellungen im Sessionkontext einsehen und Profile, Rückfragen und einmalige Freigaben direkt im Chat bedienen.

**Type:** task

**Blocked by:** 06, 09

**Status:** ready-for-agent

Aufbau nach der [geführten Demo](../prototype/agent-sessions/clickdummy.html#demo=coding). Katalog, wirksame Konfiguration und erlaubte Entscheidungen kommen aus dem Hauptprozess. Laufzeitdurchsetzung und Worktree-Belegung gehören zu Ticket 09.

## Abnahmekriterien

- [ ] Im Composer lassen sich Modelle und für das gewählte Modell tatsächlich unterstützte Aufwandsstufen wählen. Eine noch gültige Stufe bleibt beim Modellwechsel erhalten. Andernfalls wählt die App den vom Anbieter bestätigten Standard und erklärt den Wechsel. Fehlt ein bestätigter Standard, wird keine Stufe vorgetäuscht.
- [ ] Während *läuft* oder *braucht dich* gilt eine geänderte Auswahl für den nächsten neu gestarteten Auftrag. Ein Fixture wechselt Modell und Aufwand bei offener Freigabe und prüft, dass die laufende Aktion und die Karte weiterhin den bestätigten aktiven Auftrag zeigen. Die nächste Sendeaktion verwendet die bestätigte neue Auswahl.
- [ ] **Kontext** im Sessionkopf zeigt Arbeitsordner, Branch, Anbieter, Phase, aktive bzw. letzte Konfiguration und Auswahl für den nächsten Auftrag. Entwurfsbezüge stehen in einem eigenen Abschnitt. Ein offener Kontext aktualisiert bei Laufabschluss seine Werte und behält den Tastaturfokus.
- [ ] **Nur lesen** und **Mit Freigabe** sind unabhängig von Planen und Ausführen sowie von Modell und Aufwand einsehbar. Während eines aktiven Auftrags zeigt die Oberfläche das wirksame Profil mit dem Grund für die Sperre. Ein Profil lässt sich in *frei* ändern. Ein abgelehnter Profilwechsel bleibt sichtbar und die UI zeigt weiterhin das effektiv bestätigte Profil.
- [ ] Inline-Karten unterscheiden strukturierte Fragen und Freigaben. Sie zeigen bestätigte Zielpfade bzw. Befehl, Arbeitsordner und Wirkung, soweit verfügbar. Die gewählte Antwort wird für die konkrete Anfrage quittiert. Ein Test prüft Ablehnung und abgelaufene Anfrage. Bei Folgefreigaben landet der Fokus auf der Karte. Ein Wiederholungsereignis bei gedrückter Enter-Taste bewilligt keine weitere Aktion.
- [ ] Der Wechsel zwischen zwei Sessions und zwischen breitem und schmalem Split hält Entwurf und ausstehende Entscheidung beim richtigen Auftrag. Tastatur und Bedienhilfen machen Kontext, Profilstatus und verfügbare Antwortaktionen nachvollziehbar.

## Comments
- 0898b37c, c0d14049, d5cf94b4: gebaut in Welle 5, Prüfung am Ende.
