---
title: Messregeln
tags: [Station, Pegel]
active: true
---
# Messregeln

## Einheiten

| Signal | Einheit | Minimum | Maximum | Genauigkeit | Messgerät | Archivschlüssel |
| :----- | :-----: | ------: | ------: | ----------: | :-------- | :-------------- |
| Pegel | cm | 0 | 300 | ±1 | Sonde | station.fluss.bruecke.wasserstand |
| Temperatur | °C | −10 | 50 | ±0,1 | Thermometer | station.fluss.bruecke.temperatur |

> [!NOTE]
> Eine fehlende Probe bleibt leer. Null ist ein Messwert.

## Freigabe

- [x] Sensor kalibrieren
- [ ] Zeitstempel prüfen
  - [ ] Sommerzeit berücksichtigen
  - [x] UTC speichern
