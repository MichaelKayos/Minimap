---
stage: verify
---

# 13: Anbieteroptionen und lokale Rechte durchsetzen

**What to build:** Modellquellen, Profile, Vertrauen und Ordnerregeln für alle Start- und Übergabewege im Hauptprozess prüfen.

**Type:** task

**Blocked by:** 06, 07

**Status:** ready-for-agent

[Grundlage](../specs/betrieb.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Eine restriktive Umgebung sperrt auch Schnellstart, Vorlage, Turn und Automation. Repositorydaten können weder Programme noch zusätzliche Rechte setzen.
- [x] Tests decken veralteten Katalog, fehlendes Modell, unzulässige Kombination, Loginwechsel und nicht erfüllbare Lesegrenze ab.

## Comments

12. Dezember 2026 · 3aef60ff4 prüft den Zugang vor Login und Fähigkeitsabfrage und die Freigabe nochmals nach dem Warten. c8c886486 prüft beim Anhängen den tatsächlichen Arbeitsordner und das bestätigte Modell, blockiert veraltete Einstellungen aus dem zweiten Fenster. Für den Helfer gilt mit 6c1f9ffcc wieder der Hauptordner, damit das Anhängen einen Worktree unter Windows nicht festhält. 39 gezielte Tests grün.

12. Dezember 2026 · Welle 3, a38bb4d4. 160 gezielte Tests grün. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 3 mit a38bb4d4, 3aef60ff4, c8c886486, 6a71ddd4b. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Eine Ordnerregel während einer Anfrage ändern. Abgelaufene oder inzwischen gesperrte Freigaben müssen abgewiesen werden.
