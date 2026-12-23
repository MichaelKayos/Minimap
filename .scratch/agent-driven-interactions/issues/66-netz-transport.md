# 66: Echter Netz-Transport für Netzfreigaben

**What to build:** Binde die Netzfreigaben an einen echten Transport über Node-HTTPS mit aufgelöster und verbundener Adresse.

**Type:** task

**Blocked by:** 35

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Ticket 35 ist gegen einen simulierten Transport gebaut, der echte Transport fehlt (Kriterium „echter Netz-Transport“ bleibt offen). `parts.networkTransport` wird heute nur im Test gesetzt.

## Was zu bauen ist

Ein Adapter an Node-HTTPS löst das Ziel auf, prüft die Adresse und verbindet genau auf diese Adresse (Schutz gegen DNS-Rebinding, wie `network-relay.ts`). Der Adapter wird in der App als `parts.networkTransport` gesetzt.

## Abnahmekriterien

- [ ] Der Adapter löst den Host auf, lehnt lokale, private und Link-Local-Adressen ab und verbindet auf die geprüfte Adresse; SNI und Zertifikatsprüfung bleiben auf dem angefragten Host.
- [ ] Weiterleitungen werden nicht selbsttätig gefolgt; jede Weiterleitung geht als neue Anfrage durch die Freigabe zurück.
- [ ] Test gegen einen lokalen Testserver: Rebinding (zweite Auflösung anders), Zielwechsel, Zeitüberschreitung und Größengrenze der Antwort liefern je einen Grund aus einer geschlossenen Menge.
- [ ] Keine Cookies, keine Zugangsdaten, kein Proxy aus der Umgebung ohne Freigabe.
- [ ] `parts.networkTransport` ist in der App gesetzt, nicht nur im Test; eine freigegebene Anfrage läuft im E2E-Test über den Adapter.

## Comments
