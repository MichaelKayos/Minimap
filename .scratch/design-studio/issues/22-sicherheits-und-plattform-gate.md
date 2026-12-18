# 22: Sicherheits- und Plattform-Gate

**What to build:** Die Sicherheitsmatrix aus Konzept §9 und Q-05/Q-06 je Plattform nachweisen und je Fähigkeit freigeben oder deaktivieren.

**Type:** review

**Blocked by:** 11, 20

**Status:** needs-triage

Bezug: [Spec](../spec.md) (S1), [Konzept](../specs/design-studio.md), Spikes [03](../research/spikes/03-webcontentsview-cdp.md), [04](../research/spikes/04-quellen-isolation.md), [07](../research/spikes/07-ablage-studio.md)

## Abnahmekriterien

- [ ] Negative Abnahme aus Konzept §9 in der gepackten App auf Windows und macOS.
- [ ] Lage, Einfrieren, CDP und Abbau aus Spike 03 in der gepackten App nachgemessen: macOS mit Retina und Wechsel auf einen Bildschirm mit Faktor 1, Vollbild, Fensterecken und Ampel-Bereich über der View; Linux; Windows gepackt.
- [ ] Quellpolicy aus Spike 04 (`harness.mjs` oder sein Nachfolger als E2E) unter macOS und Linux für Projekt-HTML und Dev-URL: die Lauscher bleiben stumm; der Lauf ist wiederholbar und gehört zu jedem Electron-Update.
- [ ] Gleichzeitiges Schreiben aus Spike 07 (zwei Fenster, externer Editor, gehaltene Datei) unter macOS und Linux nachgemessen.
- [ ] Q-05 (Zustellkonsistenz) und Q-06 (Widerruf, Datenminimierung) gemessen.
- [ ] Pro OS und Fähigkeit dokumentierte Freigabe oder deaktivierter Pfad; externes HTTPS bleibt auf allen Plattformen aus (S1) und gehört vorerst nicht zum Gate.
- [ ] Bekannte Lücke `document.execCommand('copy')` (S15) ist im Gate-Bericht geführt.

## Comments

- 2026-12-12: nach Spec S1 angepasst: Ticket 21 ist kein Blocker mehr, externes HTTPS liegt vorerst außerhalb des Gates. Nachmessungen auf macOS, Linux und im gepackten Paket aus den Spikes 03, 04 und 07 als Kriterien ergänzt. Status bleibt.
- 2026-12-12: Entscheidungen S12–S16 des Nutzers eingearbeitet.
