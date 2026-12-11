import { describe, expect, it } from 'vitest'
import {
  geldigeKeuze,
  keuzeSleutel,
  leesKeuzeSleutel,
  TELLEN_KEUZES,
  vulVolgordeAan,
  willekeurigePositie,
  willekeurigeWisselsResultaat,
} from '../src/lib/willekeurigeWissels'
import { wisselreeksVerloop, type WisselreeksActie, type WisselreeksStand } from '../src/lib/wisselreeks'

const NAMEN = ['A', 'C', 'D', 'E', 'Em', 'G', 'D/F#']

/** Een vaste "random" die steeds dezelfde getallen geeft, zodat de volgorde te voorspellen is. */
function vastToeval(getallen: number[]) {
  let i = 0
  return () => getallen[i++ % getallen.length]
}

const tel = (t: number, nu = 0): WisselreeksActie => ({ soort: 'tel', tel: t, nu })

function speel(acties: WisselreeksActie[]): WisselreeksStand {
  return acties.reduce(wisselreeksVerloop, { fase: 'wacht' } as WisselreeksStand)
}

/** Start, een maat aftellen, dan `n` tellen in 4/4, één per seconde vanaf 10 s. */
function naTellen(n: number): WisselreeksStand {
  const aftellen = [0, 1, 2, 3].map((t) => tel(t))
  const gespeeld = Array.from({ length: n + 1 }, (_, i) => tel(i % 4, 10_000 + i * 1000))
  return speel([{ soort: 'start', bpm: 60 }, ...aftellen, ...gespeeld])
}

describe('willekeurige wissels', () => {
  it('2, 4 of 8 tellen per akkoord', () => {
    expect(TELLEN_KEUZES).toEqual([2, 4, 8])
  })

  describe('geldigeKeuze', () => {
    it('minstens twee verschillende akkoorden die bestaan', () => {
      expect(geldigeKeuze(['G', 'C', 'D'], NAMEN)).toEqual(['G', 'C', 'D'])
      expect(geldigeKeuze(['A', 'D'], NAMEN)).toEqual(['A', 'D'])
      expect(geldigeKeuze(['A'], NAMEN)).toBeNull()
      expect(geldigeKeuze([], NAMEN)).toBeNull()
      expect(geldigeKeuze(undefined, NAMEN)).toBeNull()
      expect(geldigeKeuze(['A', 'A'], NAMEN)).toBeNull()
      expect(geldigeKeuze(['A', 'Xm'], NAMEN)).toBeNull()
    })
  })

  describe('sleutel', () => {
    it('de volgorde van kiezen maakt niet uit, het aantal tellen wel', () => {
      expect(keuzeSleutel(['G', 'C', 'D'], 4)).toBe('C-D-G@4')
      expect(keuzeSleutel(['D', 'G', 'C'], 4)).toBe(keuzeSleutel(['G', 'C', 'D'], 4))
      expect(keuzeSleutel(['G', 'C', 'D'], 2)).not.toBe(keuzeSleutel(['G', 'C', 'D'], 4))
    })

    it('leest een sleutel terug, ook met een slash in een akkoord', () => {
      expect(leesKeuzeSleutel('C-D-G@4')).toEqual({ akkoorden: ['C', 'D', 'G'], tellen: 4 })
      expect(leesKeuzeSleutel(keuzeSleutel(['D/F#', 'G'], 8))).toEqual({ akkoorden: ['D/F#', 'G'], tellen: 8 })
    })

    it('een kapotte sleutel geeft null', () => {
      expect(leesKeuzeSleutel('C-D-G')).toBeNull()
      expect(leesKeuzeSleutel('C-D-G@3')).toBeNull()
      expect(leesKeuzeSleutel('C@4')).toBeNull()
      expect(leesKeuzeSleutel('@4')).toBeNull()
    })
  })

  describe('vulVolgordeAan', () => {
    it('vult per ronde aan: elk akkoord één keer, in willekeurige volgorde', () => {
      const keuze = ['A', 'D', 'E', 'G']
      const volgorde = vulVolgordeAan([], keuze, 12, Math.random)
      expect(volgorde).toHaveLength(12)
      for (let ronde = 0; ronde < 3; ronde++) expect([...volgorde.slice(ronde * 4, ronde * 4 + 4)].sort()).toEqual(keuze)
    })

    it('nooit twee keer hetzelfde akkoord na elkaar, ook niet op de grens van twee rondes', () => {
      for (const keuze of [['A', 'D'], ['A', 'D', 'E'], ['A', 'C', 'D', 'E', 'G']]) {
        for (let poging = 0; poging < 50; poging++) {
          const volgorde = vulVolgordeAan([], keuze, 60, Math.random)
          expect(volgorde.some((a, i) => a === volgorde[i + 1])).toBe(false)
        }
      }
      // Zonder ingreep schudt dit toeval de rondes tot D-A en dan A-D: twee keer A na elkaar.
      const vast = vulVolgordeAan([], ['A', 'D'], 8, vastToeval([0, 0.9]))
      expect(vast.some((a, i) => a === vast[i + 1])).toBe(false)
    })

    it('laat een volgorde die lang genoeg is ongemoeid', () => {
      const volgorde = ['A', 'D', 'A']
      expect(vulVolgordeAan(volgorde, ['A', 'D'], 3, Math.random)).toBe(volgorde)
    })

    it('plakt achteraan en houdt wat er al stond', () => {
      const volgorde = vulVolgordeAan(['A', 'D', 'E'], ['A', 'D', 'E'], 4, Math.random)
      expect(volgorde.slice(0, 3)).toEqual(['A', 'D', 'E'])
      expect(volgorde).toHaveLength(6)
      expect(volgorde[3]).not.toBe('E')
    })
  })

  describe('willekeurigePositie', () => {
    it('vóór de start en tijdens het aftellen staat het eerste akkoord klaar', () => {
      expect(willekeurigePositie({ fase: 'wacht' }, 4)).toEqual({ akkoord: 0, tel: 0, wisselen: false })
      expect(willekeurigePositie(speel([{ soort: 'start', bpm: 60 }, tel(0), tel(1)]), 4)).toEqual({ akkoord: 0, tel: 1, wisselen: false })
    })

    it('4 tellen: elke maat een nieuw akkoord, op de 4e tel is het tijd om te wisselen', () => {
      expect(willekeurigePositie(naTellen(0), 4)).toEqual({ akkoord: 0, tel: 0, wisselen: false })
      expect(willekeurigePositie(naTellen(2), 4)).toEqual({ akkoord: 0, tel: 2, wisselen: false })
      expect(willekeurigePositie(naTellen(3), 4)).toEqual({ akkoord: 0, tel: 3, wisselen: true })
      expect(willekeurigePositie(naTellen(4), 4)).toEqual({ akkoord: 1, tel: 0, wisselen: false })
      expect(willekeurigePositie(naTellen(9), 4)).toEqual({ akkoord: 2, tel: 1, wisselen: false })
    })

    it('2 tellen: een akkoord per halve maat', () => {
      expect(willekeurigePositie(naTellen(1), 2)).toEqual({ akkoord: 0, tel: 1, wisselen: true })
      expect(willekeurigePositie(naTellen(2), 2)).toEqual({ akkoord: 1, tel: 0, wisselen: false })
      expect(willekeurigePositie(naTellen(7), 2)).toEqual({ akkoord: 3, tel: 1, wisselen: true })
    })

    it('8 tellen: een akkoord per twee maten', () => {
      expect(willekeurigePositie(naTellen(4), 8)).toEqual({ akkoord: 0, tel: 4, wisselen: false })
      expect(willekeurigePositie(naTellen(7), 8)).toEqual({ akkoord: 0, tel: 7, wisselen: true })
      expect(willekeurigePositie(naTellen(8), 8)).toEqual({ akkoord: 1, tel: 0, wisselen: false })
    })
  })

  describe('resultaat', () => {
    it('de volgehouden seconden en het tempo, met de keuze en het aantal tellen in de sleutel', () => {
      const klaar: WisselreeksStand = { fase: 'klaar', seconden: 42, bpm: 70 }
      expect(willekeurigeWisselsResultaat(klaar, ['G', 'C', 'D'], 2)).toEqual({ type: 'willekeurige-wissels', sleutel: 'C-D-G@2', waarde: 42, bpm: 70 })
    })

    it('niets als je nog bezig bent of korter dan een seconde volhield', () => {
      expect(willekeurigeWisselsResultaat(naTellen(3), ['A', 'D'], 4)).toBeNull()
      expect(willekeurigeWisselsResultaat({ fase: 'klaar', seconden: 0, bpm: 70 }, ['A', 'D'], 4)).toBeNull()
    })
  })
})
