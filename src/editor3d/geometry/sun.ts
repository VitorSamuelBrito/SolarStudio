import type { Vec3 } from './roof'

export interface SunPosition { azimuthDeg: number; elevationDeg: number }

/**
 * Posição do Sol (equações NOAA simplificadas, sem refração atmosférica).
 * Hora civil LOCAL em horas decimais e fuso em horas a leste de UTC (Brasil: -3). Azimute: 0° = Norte, sentido horário.
 * Usa só aritmética de calendário (sem Date local), então não depende do fuso do dispositivo.
 */
export function sunPosition(latDeg: number, lngDeg: number, date: { year: number; month: number; day: number }, hourLocal: number, utcOffsetH: number): SunPosition {
  const rad = Math.PI / 180
  const n = Math.round((Date.UTC(date.year, date.month - 1, date.day) - Date.UTC(date.year, 0, 1)) / 86400000) + 1
  const g = ((2 * Math.PI) / 365) * (n - 1 + (hourLocal - 12) / 24)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const solarMin = hourLocal * 60 + eq + 4 * lngDeg - 60 * utcOffsetH
  const h = (solarMin / 4 - 180) * rad // ângulo horário
  const lat = latDeg * rad
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h)
  const a = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) // a partir do Sul, positivo para Oeste
  return { azimuthDeg: ((((a / rad) + 180) % 360) + 360) % 360, elevationDeg: Math.asin(Math.max(-1, Math.min(1, sinEl))) / rad }
}

/** Vetor unitário apontando PARA o Sol, nos eixos do modelo (x Leste, y Norte, z Cima). */
export function sunVector(s: SunPosition): Vec3 {
  const az = (s.azimuthDeg * Math.PI) / 180, el = (s.elevationDeg * Math.PI) / 180
  return { x: Math.cos(el) * Math.sin(az), y: Math.cos(el) * Math.cos(az), z: Math.sin(el) }
}
