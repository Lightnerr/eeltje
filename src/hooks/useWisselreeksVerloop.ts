import { useEffect, useRef, useState } from 'react'
import { wisselreeksVerloop, type WisselreeksActie, type WisselreeksStand } from '../lib/wisselreeks'
import { useKlok } from './useKlok'
import { useMetronoom } from './useMetronoom'
import { useSpatiebalk } from './useSpatiebalk'
import { useVerborgen } from './useVerborgen'

/**
 * Een challenge op de tellen van de metronoom, zo lang je volhoudt (wisselreeks, willekeurige wissels): één grote
 * knop die Start is, dan Stoppen tijdens het aftellen en "Ik ben eruit" tijdens het spelen; ook met de spatiebalk.
 * Scherm uit is afbreken. `nu` loopt mee voor de volgehouden tijd.
 */
export function useWisselreeksVerloop({ bpm, kanStarten, opStart }: { bpm: number; kanStarten: boolean; opStart: () => void }) {
  const [stand, zetStand] = useState<WisselreeksStand>({ fase: 'wacht' })
  const [nu, zetNu] = useState(0)
  const knop = useRef<HTMLButtonElement>(null)
  const stuur = (actie: WisselreeksActie) => zetStand((s) => wisselreeksVerloop(s, actie))
  // Het akkoord en de volgehouden tijd lopen op de tellen zoals je ze hoort, niet op het moment van de klik op Start.
  const metronoom = useMetronoom({ bpm, maatsoort: '4/4', opTel: (tel) => stuur({ soort: 'tel', tel, nu: performance.now() }) })
  const bezig = stand.fase === 'aftellen' || stand.fase === 'lopen'

  useKlok(bezig, 250, zetNu)

  useVerborgen(bezig, (t) => {
    metronoom.stop()
    stuur({ soort: 'verborgen', nu: t })
  })

  function opKnop() {
    if (stand.fase === 'wacht') {
      if (!kanStarten) return
      opStart()
      metronoom.start()
      stuur({ soort: 'start', bpm })
    } else {
      metronoom.stop()
      stuur({ soort: 'gestopt', nu: performance.now() })
    }
  }

  const knopZichtbaar = stand.fase === 'wacht' || bezig
  useSpatiebalk(knopZichtbaar, knop, opKnop)

  useEffect(() => {
    if (stand.fase !== 'wacht') return
    const frame = requestAnimationFrame(() => knop.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [stand.fase])

  return { stand, opnieuw: () => stuur({ soort: 'opnieuw' }), nu, metronoom, knop, opKnop, bezig, knopZichtbaar }
}
