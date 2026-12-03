// Sezione Allenamento (metodo 4044 con il kettlebell): cosa fare oggi, da spuntare man mano.
// Riscaldamento → coppia 1 → coppia 2 → defaticamento, con i giri da toccare, il recupero che
// parte da solo, il tempo della seduta e "Done" che fa avanzare la sequenza A → B → C → D.
import { useEffect, useRef, useState } from 'preact/hooks'
import { Pagina } from '../components/Pagina.jsx'
import { Card, CardTesta } from '../components/Card.jsx'
import { Sezione, Lista, Riga, Stepper } from '../components/Lista.jsx'
import { Spunta } from '../components/Spunta.jsx'
import { Foglio } from '../components/Foglio.jsx'
import { Anello } from '../components/Anello.jsx'
import { chiediConferma, mostraMessaggio } from '../components/Avvisi.jsx'
import { Info, Check, CalendarCheck, Scale, Bed, Beef, RefreshCw, Trophy, Clock } from '../components/icone.js'
import { useNav } from '../navigazione.jsx'
import { useDati, aggiornaImpostazioni, scriviMeta } from '../db/dati.js'
import {
  KB,
  useGiornataKb,
  coppieDi,
  iniziaSeduta,
  segnaGiro,
  spunta,
  cambiaKg,
  terminaSeduta,
  annullaSeduta,
  rinvia,
  esercizioKb,
  tecnicaDi,
  nomeAllenamento,
  statoEsercizio,
  settimanaDiScambio,
  prontoPer16,
  passaA16,
  aggiornaSeduta,
  prossimoAllenamento,
} from '../db/kettlebell.js'
import { storicoPeso } from '../db/giorno.js'
import { useOggi } from '../lib/giornata.js'
import { bip, mmss, sbloccaAudio, schermoAcceso } from '../lib/suoni.js'
import { vibra } from '../lib/tocco.js'
import { useAdesso } from './allenamentoComune.jsx'
import { Calendario } from './Calendario.jsx'
import { InizioGuida, ComeFunziona } from './Guida.jsx'
import { Peso, testoPeso } from './Peso.jsx'
import './kettlebell.css'

export function Allenamento() {
  const nav = useNav()
  const oggi = useOggi()
  const { giorni, impostazioni } = useDati()
  const g = useGiornataKb(oggi)
  const { seduta, settimana, regole } = g
  const [info, setInfo] = useState(null) // id dell'esercizio per il foglio "Info"
  const [regoleAperte, setRegoleAperte] = useState(false)

  // Schermo acceso mentre la seduta è in corso
  const inCorso = seduta?.stato === 'in-corso'
  useEffect(() => {
    schermoAcceso(inCorso)
    return () => schermoAcceso(false)
  }, [inCorso])

  const sopratitolo = impostazioni.inizioKettlebell
    ? `Week ${settimana} · ${regole.giri} rounds · ${regole.recupero} s rest`
    : 'Set your start date to begin'

  return (
    <Pagina titolo="Training" sopratitolo={sopratitolo}>
      {!impostazioni.inizioKettlebell && <CardInizio oggi={oggi} />}
      <Avvisi settimana={settimana} />
      <CardOggi g={g} oggi={oggi} />

      {(g.tipo === 'allenamento' || g.tipo === 'opzionale' || seduta) && seduta?.stato !== 'fatta' && (
        <Seduta g={g} oggi={oggi} onInfo={setInfo} />
      )}

      <Sezione titolo="Your day">
        <Card class="kb-note">
          <p class="t-subheadline">
            <Clock size={16} /> {KB.routine}
          </p>
          <p class="t-subheadline" style={{ marginTop: 10 }}>
            <Beef size={16} /> {KB.nutrizione}
          </p>
        </Card>
      </Sezione>

      <Sezione>
        <Lista>
          <Riga
            icona={CalendarCheck}
            coloreIcona="var(--c-allenamento)"
            titolo="Calendar"
            sottotitolo="Days you trained and your streak"
            freccia
            onClick={() => nav.apri(Calendario)}
          />
          <Riga
            icona={Info}
            coloreIcona="var(--orange)"
            titolo="Come funziona"
            sottotitolo="When to rest and when to go straight on"
            freccia
            onClick={() => setRegoleAperte(true)}
          />
          <Riga icona={Scale} coloreIcona="var(--blue)" titolo="Weight" sottotitolo={testoPeso(storicoPeso(giorni))} freccia onClick={() => nav.apri(Peso)} />
        </Lista>
      </Sezione>

      <FoglioInfo id={info} onChiudi={() => setInfo(null)} />
      <Foglio aperto={regoleAperte} onChiudi={() => setRegoleAperte(false)} titolo="Come funziona">
        <div class="sezione">
          <Card class="t-body">
            <ComeFunziona settimana={settimana} giri={KB.allenamenti[g.lettera]?.giri || regole.giri} recupero={regole.recupero} />
          </Card>
        </div>
      </Foglio>
      {seduta && <BarraRiposo seduta={seduta} />}
    </Pagina>
  )
}

// ---------------------------------------------------------------------------
// Data di inizio, promemoria
// ---------------------------------------------------------------------------

function CardInizio({ oggi }) {
  const [data, setData] = useState(oggi)
  return (
    <div class="sezione tint-allenamento">
      <Card>
        <CardTesta icona={CalendarCheck} titolo="Start date" />
        <p class="t-body">When do you start the 4044 method? The weeks (rounds, rest, progression) count from this day.</p>
        <div class="kb-riga" style={{ marginTop: 12 }}>
          <input type="date" class="campo-ora" value={data} onInput={(e) => e.currentTarget.value && setData(e.currentTarget.value)} />
          <button class="pulsante piccolo pieno" onClick={() => (vibra(), aggiornaImpostazioni({ inizioKettlebell: data }))}>
            Save
          </button>
        </div>
      </Card>
    </div>
  )
}

function Avvisi({ settimana }) {
  const { meta, eserciziMiei } = useDati()
  const scambio = settimanaDiScambio(settimana) && meta.kbScambioVisto !== settimana
  const sedici = prontoPer16(eserciziMiei)
  return (
    <>
      {sedici && (
        <div class="sezione tint-allenamento">
          <Card>
            <CardTesta icona={Trophy} titolo="Time for 16 kg" />
            <p class="t-body">You reached 12 reps on everything. Switch to the 16 kg kettlebell and go back to 8 reps.</p>
            <button class="pulsante pieno" style={{ marginTop: 12 }} onClick={() => (passaA16(), mostraMessaggio('Now with 16 kg, 8 reps'))}>
              Switch to 16 kg
            </button>
          </Card>
        </div>
      )}
      {scambio && (
        <div class="sezione tint-blue">
          <Card>
            <CardTesta icona={RefreshCw} titolo="Time to swap some exercises" />
            <p class="t-body">Six weeks done. From the same method you can swap in:</p>
            <p class="t-subheadline c-label-2" style={{ marginTop: 6 }}>
              {KB.scambi.join(' · ')}
            </p>
            <button class="pulsante grigio" style={{ marginTop: 12 }} onClick={() => scriviMeta('kbScambioVisto', settimana)}>
              Got it
            </button>
          </Card>
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Oggi: allenamento, riposo, opzionale, rinviato, fatto
// ---------------------------------------------------------------------------

function CardOggi({ g, oggi }) {
  const { tipo, lettera, seduta } = g
  const { sedute } = useDati()
  const prossimo = prossimoAllenamento(sedute)
  const adesso = useAdesso(1000)
  const fatta = seduta?.stato === 'fatta'
  const minuti = seduta ? Math.floor((fatta ? seduta.secondiAttivi : (adesso - Date.parse(seduta.inizio)) / 1000) / 60) : 0

  if (tipo === 'riposo' || tipo === 'rinviato') {
    return (
      <div class="sezione tint-pausa">
        <Card>
          <div class="kb-oggi">
            <span class="kb-lettera riposo">
              <Bed size={30} />
            </span>
            <div>
              <p class="titolo">{tipo === 'rinviato' ? 'Moved to tomorrow' : 'Rest day'}</p>
              <p class="t-subheadline c-label-2">
                {tipo === 'rinviato' ? `${lettera} · ${nomeAllenamento(lettera)} is waiting for tomorrow` : 'A walk or an easy bike ride'}
              </p>
            </div>
          </div>
          {tipo === 'rinviato' ? (
            <button class="pulsante grigio" style={{ marginTop: 16 }} onClick={() => rinvia(oggi, false)}>
              Undo: train today
            </button>
          ) : (
            <button class="pulsante grigio" style={{ marginTop: 16 }} onClick={() => (sbloccaAudio(), iniziaSeduta(lettera, oggi))}>
              Train anyway: {lettera} · {nomeAllenamento(lettera)}
            </button>
          )}
        </Card>
      </div>
    )
  }

  return (
    <div class="sezione tint-allenamento">
      <Card>
        <div class="kb-oggi">
          <span class={`kb-lettera${fatta ? ' fatta' : ''}`}>{fatta ? <Check size={32} strokeWidth={3} /> : lettera === 'O' ? '+' : lettera}</span>
          <div>
            <p class="t-footnote c-label-2">{fatta ? 'DONE TODAY' : tipo === 'opzionale' ? 'OPTIONAL TODAY' : 'TODAY'}</p>
            <p class="titolo">{nomeAllenamento(lettera)}</p>
            <p class="t-subheadline c-label-2">
              {fatta
                ? `${minuti} min · next: ${prossimo} · ${nomeAllenamento(prossimo)}`
                : tipo === 'opzionale'
                  ? 'Or rest: it’s up to you'
                  : 'About 40 minutes'}
            </p>
          </div>
        </div>
        {seduta && !fatta && <TempoSeduta seduta={seduta} adesso={adesso} />}
        <InizioGuida g={g} oggi={oggi} />
      </Card>
    </div>
  )
}

function TempoSeduta({ seduta, adesso }) {
  const secondi = (adesso - Date.parse(seduta.inizio)) / 1000
  const obiettivo = KB.minutiObiettivo * 60
  return (
    <div class="kb-tempo">
      <div class="kb-tempo-barra">
        <span style={{ width: `${Math.min(100, (secondi / obiettivo) * 100)}%` }} />
      </div>
      <p class="t-subheadline c-label-2">
        <span class="num c-label">{mmss(secondi)}</span> of {KB.minutiObiettivo}:00
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// La seduta: riscaldamento, coppie, defaticamento, Done
// ---------------------------------------------------------------------------

function Seduta({ g, oggi, onInfo }) {
  const { lettera, seduta, regole, tipo } = g
  const allenamento = KB.allenamenti[lettera]
  const coppie = coppieDi(lettera, regole)
  const fatti = seduta?.fatti || {}

  /** La seduta parte al primo tocco */
  const conSeduta = (fn) => {
    sbloccaAudio()
    vibra()
    fn(seduta || iniziaSeduta(lettera, oggi))
  }

  const fine = async () => {
    if (!seduta) return
    const mancano = seduta.giriFatti.flat().filter((v) => !v).length
    if (mancano) {
      const ok = await chiediConferma({
        titolo: 'Finish the session?',
        testo: `${mancano} ${mancano === 1 ? 'round is' : 'rounds are'} not ticked. It still counts as done and the next workout comes up.`,
        conferma: 'Finish',
      })
      if (!ok) return
    }
    vibra()
    const messaggi = terminaSeduta(seduta.id)
    mostraMessaggio(messaggi.length ? messaggi.map((m) => m.testo).join(' · ') : 'Session done. Great job')
  }

  const rimanda = async () => {
    if (seduta && seduta.giriFatti.flat().some(Boolean)) {
      const ok = await chiediConferma({
        titolo: 'Move to tomorrow?',
        testo: 'The rounds you ticked today are removed. Tomorrow the same workout comes up.',
        conferma: 'Move',
        distruttiva: true,
      })
      if (!ok) return
    }
    if (seduta) annullaSeduta(seduta.id)
    rinvia(oggi)
    mostraMessaggio(`${lettera} moved to tomorrow`)
  }

  return (
    <>
      {lettera !== 'O' && (
        <ListaSpunte titolo="Warm-up · 5–7 min" voci={KB.riscaldamento} prefisso="r" fatti={fatti} onSpunta={(k, v) => conSeduta((s) => spunta(s.id, k, v))} />
      )}

      {coppie.map((c, i) => (
        <Coppia
          key={i}
          indice={i}
          coppia={c}
          titolo={coppie.length > 1 ? `Pair ${i + 1}` : `${c.giri} rounds`}
          seduta={seduta}
          onGiro={(giro, fatto, ripetizioni) => conSeduta((s) => segnaGiro(s.id, i, giro, fatto, ripetizioni))}
          onKg={(ex, kg) => conSeduta((s) => cambiaKg(s.id, ex, kg))}
          onInfo={onInfo}
        />
      ))}

      {allenamento.extra && (
        <ListaSpunte titolo="Then" voci={allenamento.extra} prefisso="x" fatti={fatti} onSpunta={(k, v) => conSeduta((s) => spunta(s.id, k, v))} />
      )}

      {lettera !== 'O' && (
        <ListaSpunte titolo="Cool-down · 5 min" voci={KB.defaticamento} prefisso="d" fatti={fatti} onSpunta={(k, v) => conSeduta((s) => spunta(s.id, k, v))} />
      )}

      <p class="kb-ritmo">Every rep: 2–3 seconds down, 1 second up. Quality over speed.</p>

      <div class="spesa-azioni">
        <button class="pulsante pieno grande" disabled={!seduta} onClick={fine}>
          <Check size={22} strokeWidth={3} /> Done
        </button>
        {tipo !== 'opzionale' && (
          <button class="pulsante grigio" style={{ marginTop: 10 }} onClick={rimanda}>
            Skip · do tomorrow
          </button>
        )}
        {seduta && !seduta.giriFatti.flat().some(Boolean) && (
          <button class="collegamento" style={{ marginTop: 14 }} onClick={() => annullaSeduta(seduta.id)}>
            Cancel this session
          </button>
        )}
      </div>
    </>
  )
}

function ListaSpunte({ titolo, voci, prefisso, fatti, onSpunta }) {
  return (
    <Sezione titolo={titolo}>
      <Lista>
        {voci.map((v, i) => {
          const k = `${prefisso}${i}`
          const fatto = !!fatti[k]
          return (
            <button key={k} class={`riga kb-spunta${fatto ? ' fatta' : ''}`} onClick={() => onSpunta(k, !fatto)}>
              <Spunta attiva={fatto} />
              <span class="riga-contenuto">
                <span class="riga-testi">
                  <span class="riga-titolo">{v.nome}</span>
                  {v.nota && <span class="riga-sottotitolo">{v.nota}</span>}
                </span>
                <span class="riga-valore num">{v.quanto}</span>
              </span>
            </button>
          )
        })}
      </Lista>
    </Sezione>
  )
}

const testoObiettivo = (id, n) => {
  const e = esercizioKb(id)
  return e.secondi ? `${n} s` : `×${n}${e.lato ? ` ${e.lato}` : ''}`
}

function Coppia({ indice, coppia, titolo, seduta, onGiro, onKg, onInfo }) {
  const { eserciziMiei } = useDati()
  const obiettivo = (id) => seduta?.obiettivo?.[id] ?? statoEsercizio(id, eserciziMiei).ripetizioni ?? esercizioKb(id).secondi
  const [ripetizioni, setRipetizioni] = useState(() => Object.fromEntries(coppia.ids.map((id) => [id, obiettivo(id)])))
  const giri = seduta?.giriFatti?.[indice] || Array(coppia.giri).fill(false)
  const fatti = giri.filter(Boolean).length

  return (
    <Sezione titolo={`${titolo} · ${fatti} of ${giri.length} rounds`}>
      <Card class="kb-coppia">
        {coppia.ids.map((id, i) => {
          const e = esercizioKb(id)
          const kg = seduta?.kg?.[id] ?? statoEsercizio(id, eserciziMiei).kg
          const n = ripetizioni[id]
          return (
            <div key={id} class="kb-esercizio">
              <div class="kb-esercizio-testa">
                <span class="kb-numero">{i + 1}</span>
                <span class="kb-nome">
                  <span class="t-headline">{e.nome}</span>
                  <span class="t-subheadline c-label-2">{testoObiettivo(id, obiettivo(id))}</span>
                </span>
                <button class="kb-info" aria-label={`How to do ${e.nome}`} onClick={() => onInfo(id)}>
                  <Info size={22} />
                </button>
              </div>
              <div class="kb-esercizio-valori">
                {e.kg ? (
                  <span class="kb-kg" role="group" aria-label="Kettlebell weight">
                    {KB.pesi.map((p) => (
                      <button key={p} class={p === kg ? 'attivo' : ''} onClick={() => onKg(id, p)}>
                        {p} kg
                      </button>
                    ))}
                  </span>
                ) : (
                  <span class="t-subheadline c-label-2">{e.secondi ? 'Hold' : 'Bodyweight'}</span>
                )}
                <span class="kb-fatte">
                  <span class="num">{e.secondi ? `${n} s` : n}</span>
                  <Stepper
                    valore={n}
                    min={e.secondi ? 5 : 1}
                    max={e.secondi ? 180 : 30}
                    passo={e.secondi ? 5 : 1}
                    onChange={(v) => setRipetizioni({ ...ripetizioni, [id]: v })}
                  />
                </span>
              </div>
            </div>
          )
        })}
        <p class="t-footnote c-label-2 kb-giri-aiuto">Tap a round when you finish both exercises: rest starts by itself.</p>
        <div class="kb-giri">
          {giri.map((fatto, g) => (
            <button
              key={g}
              class={`kb-giro${fatto ? ' fatto' : ''}`}
              aria-label={`Round ${g + 1}${fatto ? ', done' : ''}`}
              onClick={() => onGiro(g, !fatto, ripetizioni)}
            >
              {fatto ? <Check size={24} strokeWidth={3.2} /> : g + 1}
            </button>
          ))}
        </div>
      </Card>
    </Sezione>
  )
}

// ---------------------------------------------------------------------------
// Recupero: parte da solo dopo ogni giro, bip e vibrazione alla fine
// ---------------------------------------------------------------------------

function BarraRiposo({ seduta }) {
  const adesso = useAdesso(250)
  const fine = seduta.riposoFine ? Date.parse(seduta.riposoFine) : 0
  const restante = (fine - adesso) / 1000
  const attivo = restante > 0
  const era = useRef(attivo)
  useEffect(() => {
    if (era.current && !attivo && seduta.riposoFine) {
      bip()
      vibra()
    }
    era.current = attivo
  }, [attivo])
  if (!attivo || seduta.stato !== 'in-corso') return null
  return (
    <>
    {/* spazio in fondo alla pagina: la barra non copre "Done" */}
    <div style={{ height: 96 }} aria-hidden="true" />
    <div class="kb-riposo tint-allenamento" role="timer" aria-live="off">
      <Anello valore={restante / seduta.recupero} dimensione={52} spessore={7} etichetta={`${Math.ceil(restante)} seconds of rest`} />
      <div class="kb-riposo-testi">
        <span class="t-footnote c-label-2">REST</span>
        <span class="kb-riposo-tempo num">{mmss(restante)}</span>
      </div>
      <button class="pulsante piccolo grigio" onClick={() => aggiornaSeduta(seduta.id, { riposoFine: new Date(fine + 15000).toISOString() })}>
        +15 s
      </button>
      <button class="pulsante piccolo pieno" onClick={() => aggiornaSeduta(seduta.id, { riposoFine: null })}>
        Skip
      </button>
    </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Info: nota di tecnica
// ---------------------------------------------------------------------------

function FoglioInfo({ id, onChiudi }) {
  const ultimo = useRef(id)
  if (id) ultimo.current = id
  const mostrato = id || ultimo.current
  const e = mostrato ? esercizioKb(mostrato) : null
  return (
    <Foglio aperto={!!id} onChiudi={onChiudi} titolo={e?.nome || ''}>
      {e && (
        <div class="tint-allenamento">
          <Sezione titolo="Technique">
            <Card>
              {tecnicaDi(mostrato).map((t, i) => (
                <p key={i} class="t-body" style={{ marginTop: i ? 10 : 0 }}>
                  {t}
                </p>
              ))}
              <p class="t-subheadline c-label-2" style={{ marginTop: 12 }}>
                Every rep: 2–3 seconds down, 1 second up.
              </p>
            </Card>
          </Sezione>
        </div>
      )}
    </Foglio>
  )
}
