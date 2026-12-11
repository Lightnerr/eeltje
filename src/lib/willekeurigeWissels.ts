import type { ChallengeResultaat } from './types'
import { TELLEN_PER_AKKOORD as TELLEN_PER_MAAT, type WisselreeksStand } from './wisselreeks'

// Willekeurige wissels lopen op het verloop van de wisselreeks (`wisselreeksVerloop`): dezelfde maat aftellen,
// dezelfde tellen van de metronoom, "Ik ben eruit". Alleen welk akkoord er komt en hoe lang het duurt, verschilt.

export const TELLEN_KEUZES = [2, 4, 8] as const
export type TellenPerAkkoord = (typeof TELLEN_KEUZES)[number]
export const WILLEKEURIG_START_BPM = 60

/** Minstens twee verschillende akkoorden die bestaan, anders `null`. */
export function geldigeKeuze(akkoorden: readonly string[] | undefined, namen: readonly string[]): string[] | null {
  if (!akkoorden || akkoorden.length < 2) return null
  if (new Set(akkoorden).size !== akkoorden.length) return null
  if (!akkoorden.every((a) => namen.includes(a))) return null
  return [...akkoorden]
}

export function isTellen(x: unknown): x is TellenPerAkkoord {
  return TELLEN_KEUZES.includes(x as TellenPerAkkoord)
}

/** `C-D-G@4`: alfabetisch, want de volgorde is toch willekeurig; met 2 tellen is het een andere (veel snellere) challenge. */
export function keuzeSleutel(akkoorden: readonly string[], tellen: TellenPerAkkoord): string {
  return `${[...akkoorden].sort().join('-')}@${tellen}`
}

export function leesKeuzeSleutel(sleutel: string): { akkoorden: string[]; tellen: TellenPerAkkoord } | null {
  const [deel, tellenTekst, ...rest] = sleutel.split('@')
  const tellen = Number(tellenTekst)
  const akkoorden = deel.split('-').filter(Boolean)
  if (rest.length || !isTellen(tellen) || akkoorden.length < 2) return null
  return { akkoorden, tellen }
}

function geschud(akkoorden: readonly string[], random: () => number): string[] {
  const ronde = [...akkoorden]
  for (let i = ronde.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[ronde[i], ronde[j]] = [ronde[j], ronde[i]]
  }
  return ronde
}

/**
 * Vult de volgorde aan tot minstens `minimaal` akkoorden, per ronde waarin elk gekozen akkoord één keer komt.
 * Zo krijgt elk akkoord evenveel beurten. Een ronde begint nooit met het akkoord waarmee de vorige eindigde.
 */
export function vulVolgordeAan(volgorde: string[], akkoorden: readonly string[], minimaal: number, random: () => number = Math.random): string[] {
  if (volgorde.length >= minimaal) return volgorde
  const nieuw = [...volgorde]
  while (nieuw.length < minimaal) {
    const ronde = geschud(akkoorden, random)
    if (ronde[0] === nieuw.at(-1)) {
      const j = 1 + Math.floor(random() * (ronde.length - 1))
      ;[ronde[0], ronde[j]] = [ronde[j], ronde[0]]
    }
    nieuw.push(...ronde)
  }
  return nieuw
}

export interface WillekeurigePositie {
  /** Index in de volgorde van het akkoord dat je nu speelt. */
  akkoord: number
  /** De tel binnen dit akkoord, vanaf 0. */
  tel: number
  /** De laatste tel voor de wissel: nu naar het volgende akkoord. */
  wisselen: boolean
}

/** Waar je bent. Vóór en tijdens het aftellen staat het eerste akkoord klaar. */
export function willekeurigePositie(stand: WisselreeksStand, tellen: TellenPerAkkoord): WillekeurigePositie {
  if (stand.fase === 'aftellen') return { akkoord: 0, tel: stand.tel ?? 0, wisselen: false }
  if (stand.fase !== 'lopen') return { akkoord: 0, tel: 0, wisselen: false }
  const gespeeld = stand.maat * TELLEN_PER_MAAT + stand.tel
  const tel = gespeeld % tellen
  return { akkoord: Math.floor(gespeeld / tellen), tel, wisselen: tel === tellen - 1 }
}

/** Pas als je zei dat je eruit was, en alleen als je minstens een seconde volhield. */
export function willekeurigeWisselsResultaat(
  stand: WisselreeksStand,
  akkoorden: readonly string[],
  tellen: TellenPerAkkoord,
): Omit<ChallengeResultaat, 'datum'> | null {
  if (stand.fase !== 'klaar' || stand.seconden === 0) return null
  return { type: 'willekeurige-wissels', sleutel: keuzeSleutel(akkoorden, tellen), waarde: stand.seconden, bpm: stand.bpm }
}
