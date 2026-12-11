import { useState } from 'react'
import { AkkoordDiagram } from '../components/AkkoordDiagram'
import { ChallengeOnderbroken, ChallengeUitslag, RecordRegel } from '../components/ChallengeUitslag'
import { Schermvullend } from '../components/Schermvullend'
import { StartTempo } from '../components/StartTempo'
import { TelWeergave } from '../components/TelWeergave'
import { akkoorden as alleAkkoorden } from '../data'
import { useChallengeResultaat } from '../hooks/useChallengeResultaat'
import { navigeer } from '../hooks/useRoute'
import { useVoortgang } from '../hooks/useVoortgang'
import { useWisselreeksVerloop } from '../hooks/useWisselreeksVerloop'
import { akkoordnamen, gekozenVariant, STATUSLABEL } from '../lib/akkoorden'
import { duurTekst, standaardAkkoorden } from '../lib/challenges'
import { begrensBpm } from '../lib/metronoom'
import type { RouteGegevens } from '../lib/route'
import type { AkkoordStatus, Voortgang } from '../lib/types'
import { statusVan } from '../lib/voortgang'
import {
  geldigeKeuze,
  keuzeSleutel,
  TELLEN_KEUZES,
  vulVolgordeAan,
  WILLEKEURIG_START_BPM,
  willekeurigePositie,
  willekeurigeWisselsResultaat,
} from '../lib/willekeurigeWissels'
import { TELLEN_PER_AKKOORD as TELLEN_PER_MAAT, wisselreeksVolgehouden } from '../lib/wisselreeks'
import './Challenge.css'

/** Je akkoorden op "oefenen" en "kan ik"; ken je er nog geen twee, dan de eerste twee die je aan het oefenen bent of nieuw zijn. */
function standaardKeuze(v: Voortgang, namen: readonly string[]): string[] {
  const bekend = namen.filter((n) => statusVan(v, n) !== 'nieuw')
  return bekend.length >= 2 ? bekend : standaardAkkoorden(v, namen, 2)
}

function AkkoordKnoppen({ namen, keuze, onWissel }: { namen: string[]; keuze: string[]; onWissel: (naam: string) => void }) {
  return (
    <div className="challenge-chips">
      {namen.map((n) => (
        <button key={n} type="button" className={`knop ${keuze.includes(n) ? '' : 'knop-rustig'}`} aria-pressed={keuze.includes(n)} onClick={() => onWissel(n)}>
          {n}
        </button>
      ))}
    </div>
  )
}

const GROEPEN: AkkoordStatus[] = ['oefenen', 'kan ik']

export default function WillekeurigeWisselsPagina({ akkoorden: routeAkkoorden, tellen: routeTellen, bpm: routeBpm }: RouteGegevens<'willekeurige-wissels'>) {
  const { voortgang } = useVoortgang()
  const namen = akkoordnamen(alleAkkoorden)
  const [keuze, zetKeuze] = useState(() => geldigeKeuze(routeAkkoorden, namen) ?? standaardKeuze(voortgang, namen))
  const [tellen, zetTellen] = useState(routeTellen ?? 4)
  const [bpm, zetBpm] = useState(() => begrensBpm(routeBpm ?? WILLEKEURIG_START_BPM))
  const [volgorde, zetVolgorde] = useState<string[]>([])
  const geldig = geldigeKeuze(keuze, namen) !== null
  const { stand, opnieuw, nu, knop, opKnop, bezig, knopZichtbaar } = useWisselreeksVerloop({
    bpm,
    kanStarten: geldig,
    opStart: () => {
      onthoudRecord()
      zetVolgorde(vulVolgordeAan([], keuze, 2))
    },
  })
  const resultaat = willekeurigeWisselsResultaat(stand, keuze, tellen)
  const { record, vorigRecord, onthoudRecord } = useChallengeResultaat('willekeurige-wissels', keuzeSleutel(keuze, tellen), stand, resultaat)
  const positie = willekeurigePositie(stand, tellen)

  // Altijd het akkoord van nu en het volgende klaar; een nieuwe ronde wordt pas geschud als het nodig is.
  const nodig = positie.akkoord + 2
  if (bezig && volgorde.length < nodig) zetVolgorde((v) => vulVolgordeAan(v, keuze, nodig))

  const huidigNaam = volgorde[positie.akkoord]
  const volgendeNaam = volgorde[positie.akkoord + 1]
  const huidig = huidigNaam ? gekozenVariant(alleAkkoorden, voortgang, huidigNaam) : undefined
  const wisselen = stand.fase === 'lopen' && positie.wisselen

  function wisselAkkoord(naam: string) {
    zetKeuze(keuze.includes(naam) ? keuze.filter((k) => k !== naam) : [...keuze, naam])
  }

  const nieuw = namen.filter((n) => statusVan(voortgang, n) === 'nieuw')

  return (
    <Schermvullend titel="Willekeurige wissels" onSluit={() => navigeer({ pagina: 'oefenen' })}>
      <div className="challenge">
        {stand.fase === 'wacht' && (
          <div className="challenge-instellen">
            <p>
              De app kiest steeds een willekeurig volgend akkoord. Je ziet het al aankomen; op de laatste tel licht het op en op de 1 speel je het.
              Mis je een wissel? Tik op de grote knop of druk op de spatiebalk.
            </p>
            <fieldset className="challenge-groep">
              <legend>Akkoorden</legend>
              {GROEPEN.map((status) => {
                const groep = namen.filter((n) => statusVan(voortgang, n) === status)
                return (
                  groep.length > 0 && (
                    <div key={status} className="challenge-chipgroep">
                      <span className="zacht">{STATUSLABEL[status]}</span>
                      <AkkoordKnoppen namen={groep} keuze={keuze} onWissel={wisselAkkoord} />
                    </div>
                  )
                )
              })}
              {nieuw.length > 0 && (
                <details className="challenge-chipgroep" open={keuze.some((k) => nieuw.includes(k))}>
                  <summary>Nieuwe akkoorden</summary>
                  <AkkoordKnoppen namen={nieuw} keuze={keuze} onWissel={wisselAkkoord} />
                </details>
              )}
            </fieldset>
            <fieldset className="challenge-groep">
              <legend>Elk akkoord</legend>
              <div className="challenge-keuze challenge-keuze-3">
                {TELLEN_KEUZES.map((n) => (
                  <button key={n} type="button" className={`knop ${tellen === n ? '' : 'knop-rustig'}`} aria-pressed={tellen === n} onClick={() => zetTellen(n)}>
                    {n} tellen
                  </button>
                ))}
              </div>
            </fieldset>
            <StartTempo bpm={bpm} onBpm={zetBpm} />
            {geldig ? <RecordRegel record={record} /> : <p className="challenge-fout">Kies minstens twee akkoorden.</p>}
          </div>
        )}

        {bezig && (
          <>
            <div className="challenge-akkoorden">
              <div className="challenge-akkoord">
                <span className="challenge-akkoordnaam" aria-live="polite">
                  {huidigNaam}
                </span>
                {huidig && <AkkoordDiagram akkoord={huidig} grootte="klein" />}
              </div>
              <div className={`challenge-akkoord challenge-volgende ${wisselen ? 'challenge-volgende-nu' : ''}`}>
                <span className="zacht">{wisselen ? 'Wissel!' : 'Straks'}</span>
                <span>{volgendeNaam}</span>
              </div>
            </div>
            <TelWeergave tellen={stand.fase === 'lopen' ? tellen : TELLEN_PER_MAAT} tel={positie.tel} />
            <p className="challenge-stand">
              {stand.fase === 'aftellen' ? `${bpm} bpm · tel af en begin op de 1` : `${duurTekst(wisselreeksVolgehouden(stand, nu))} volgehouden`}
            </p>
          </>
        )}

        {knopZichtbaar && (
          <button ref={knop} type="button" className={`knop challenge-tik ${stand.fase === 'wacht' ? 'challenge-tik-start' : ''}`} disabled={stand.fase === 'wacht' && !geldig} onClick={opKnop}>
            {stand.fase === 'wacht' && 'Start'}
            {stand.fase === 'aftellen' && 'Stoppen'}
            {stand.fase === 'lopen' && 'Ik ben eruit'}
          </button>
        )}

        {stand.fase === 'onderbroken' && <ChallengeOnderbroken onOpnieuw={opnieuw} />}

        {stand.fase === 'klaar' && (
          <ChallengeUitslag resultaat={resultaat} vorigRecord={vorigRecord} leeg="Korter dan een seconde, dus er is niets opgeslagen.">
            <button type="button" className="knop" onClick={opnieuw}>
              Nog een keer
            </button>
          </ChallengeUitslag>
        )}
      </div>
    </Schermvullend>
  )
}
