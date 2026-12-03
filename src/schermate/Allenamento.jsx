// Sezione Allenamento (metodo 4044 con il kettlebell).
// Un solo modo di allenarsi: "▶︎ Inizia allenamento" apre l'allenamento guidato, passo per passo,
// con le pause al posto giusto (Guida.jsx). Qui sotto c'è l'anteprima di cosa farai oggi
// (solo da leggere: niente da spuntare) e la scelta del peso del kettlebell.
import { useState } from 'preact/hooks'
import { Pagina } from '../components/Pagina.jsx'
import { Card, CardTesta } from '../components/Card.jsx'
import { Sezione, Lista, Riga } from '../components/Lista.jsx'
import { Foglio } from '../components/Foglio.jsx'
import { chiediConferma, mostraMessaggio } from '../components/Avvisi.jsx'
import { Check, CalendarCheck, Scale, Bed, Beef, RefreshCw, Trophy, Clock, CircleHelp } from '../components/icone.js'
import { useNav } from '../navigazione.jsx'
import { useDati, aggiornaImpostazioni, scriviMeta } from '../db/dati.js'
import {
  KB,
  useGiornataKb,
  coppieDi,

  cambiaKg,
  terminaSeduta,
  annullaSeduta,
  rinvia,
  esercizioKb,
  statoEsercizio,
  settimanaDiScambio,
  prontoPer16,
  passaA16,
  prossimoAllenamento,
} from '../db/kettlebell.js'
import { apriGuida, nomeAllenamentoIt, secondiGuida, testoRegole, PAUSE, testoSecondi } from '../db/guida.js'
import { storicoPeso } from '../db/giorno.js'
import { useOggi } from '../lib/giornata.js'
import { sbloccaAudio } from '../lib/suoni.js'
import { vibra } from '../lib/tocco.js'
import { useAdesso } from './allenamentoComune.jsx'
import { Calendario } from './Calendario.jsx'
import { Peso, testoPeso } from './Peso.jsx'
import { InizioGuida, ComeFunziona } from './Guida.jsx'
import './kettlebell.css'

const LATI_IT = { 'per arm': 'per braccio', 'per leg': 'per gamba', 'per side': 'per lato', 'each direction': 'per senso' }

export function Allenamento() {
  const nav = useNav()
  const oggi = useOggi()
  const { giorni, impostazioni } = useDati()
  const g = useGiornataKb(oggi)
  const { seduta, settimana, regole, lettera } = g
  const [regoleAperte, setRegoleAperte] = useState(false)
  const giorno = g.tipo === 'allenamento' || g.tipo === 'opzionale' || seduta?.stato === 'in-corso'

  return (
    <Pagina titolo="Training" sopratitolo={impostazioni.inizioKettlebell ? testoRegole(settimana, regole, lettera) : 'Imposta la data di inizio'}>
      {!impostazioni.inizioKettlebell && <CardInizio oggi={oggi} />}
      <Avvisi settimana={settimana} />
      <CardOggi g={g} oggi={oggi} />

      {giorno && seduta?.stato !== 'fatta' && <Anteprima g={g} oggi={oggi} />}

      <Sezione>
        <Lista>
          <Riga
            icona={CircleHelp}
            coloreIcona="var(--orange)"
            titolo="Come funziona"
            sottotitolo="Quando fare pausa e quando andare subito avanti"
            freccia
            onClick={() => setRegoleAperte(true)}
          />
          <Riga
            icona={CalendarCheck}
            coloreIcona="var(--c-allenamento)"
            titolo="Calendar"
            sottotitolo="Days you trained and your streak"
            freccia
            onClick={() => nav.apri(Calendario)}
          />
          <Riga icona={Scale} coloreIcona="var(--blue)" titolo="Weight" sottotitolo={testoPeso(storicoPeso(giorni))} freccia onClick={() => nav.apri(Peso)} />
        </Lista>
      </Sezione>

      <Sezione titolo="La tua giornata">
        <Card class="kb-note">
          <p class="t-subheadline">
            <Clock size={16} /> {KB.routine}
          </p>
          <p class="t-subheadline" style={{ marginTop: 10 }}>
            <Beef size={16} /> {KB.nutrizione}
          </p>
        </Card>
      </Sezione>

      <Foglio aperto={regoleAperte} onChiudi={() => setRegoleAperte(false)} titolo="Come funziona">
        <div class="sezione">
          <Card class="t-body">
            <ComeFunziona settimana={settimana} giri={KB.allenamenti[lettera]?.giri || regole.giri} recupero={regole.recupero} />
          </Card>
        </div>
      </Foglio>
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
        <CardTesta icona={CalendarCheck} titolo="Data di inizio" />
        <p class="t-body">Quando inizi il metodo 4044? Le settimane (giri, pause, progressione) si contano da questo giorno.</p>
        <div class="kb-riga" style={{ marginTop: 12 }}>
          <input type="date" class="campo-ora" value={data} onInput={(e) => e.currentTarget.value && setData(e.currentTarget.value)} />
          <button class="pulsante piccolo pieno" onClick={() => (vibra(), aggiornaImpostazioni({ inizioKettlebell: data }))}>
            Salva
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
            <CardTesta icona={Trophy} titolo="È ora del 16 kg" />
            <p class="t-body">Sei arrivato a 12 ripetizioni su tutto. Passa al kettlebell da 16 kg e torna a 8 ripetizioni.</p>
            <button class="pulsante pieno" style={{ marginTop: 12 }} onClick={() => (passaA16(), mostraMessaggio('Ora 16 kg, 8 ripetizioni'))}>
              Passa a 16 kg
            </button>
          </Card>
        </div>
      )}
      {scambio && (
        <div class="sezione tint-blue">
          <Card>
            <CardTesta icona={RefreshCw} titolo="È ora di cambiare qualche esercizio" />
            <p class="t-body">Sei settimane fatte. Dallo stesso metodo puoi inserire:</p>
            <p class="t-subheadline c-label-2" style={{ marginTop: 6 }}>
              {KB.scambi.join(' · ')}
            </p>
            <button class="pulsante grigio" style={{ marginTop: 12 }} onClick={() => scriviMeta('kbScambioVisto', settimana)}>
              Ok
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
  const inCorso = seduta?.stato === 'in-corso'

  if (!seduta && (tipo === 'riposo' || tipo === 'rinviato')) {
    return (
      <div class="sezione tint-pausa">
        <Card>
          <div class="kb-oggi">
            <span class="kb-lettera riposo">
              <Bed size={30} />
            </span>
            <div>
              <p class="titolo">{tipo === 'rinviato' ? 'Spostato a domani' : 'Giorno di riposo'}</p>
              <p class="t-subheadline c-label-2">
                {tipo === 'rinviato' ? `${lettera} · ${nomeAllenamentoIt(lettera)} ti aspetta domani` : 'Una camminata o un giro in bici leggero'}
              </p>
            </div>
          </div>
          {tipo === 'rinviato' ? (
            <button class="pulsante grigio" style={{ marginTop: 16 }} onClick={() => rinvia(oggi, false)}>
              Annulla: mi alleno oggi
            </button>
          ) : (
            <button class="pulsante grigio" style={{ marginTop: 16 }} onClick={() => (sbloccaAudio(), vibra(), apriGuida(oggi))}>
              Allenati lo stesso: {lettera} · {nomeAllenamentoIt(lettera)}
            </button>
          )}
        </Card>
      </div>
    )
  }

  const secondi = !seduta ? 0 : fatta ? seduta.secondiAttivi : seduta.guida ? secondiGuida(seduta, adesso) : (adesso - Date.parse(seduta.inizio)) / 1000
  const minuti = Math.floor(secondi / 60)

  return (
    <div class="sezione tint-allenamento">
      <Card>
        <div class="kb-oggi">
          <span class={`kb-lettera${fatta ? ' fatta' : ''}`}>{fatta ? <Check size={32} strokeWidth={3} /> : lettera === 'O' ? '+' : lettera}</span>
          <div>
            <p class="t-footnote c-label-2">{fatta ? 'FATTO OGGI' : inCorso ? 'IN CORSO' : tipo === 'opzionale' ? 'OGGI · FACOLTATIVO' : 'OGGI'}</p>
            <p class="titolo">{nomeAllenamentoIt(lettera)}</p>
            <p class="t-subheadline c-label-2">
              {fatta
                ? `${minuti} min · prossimo: ${prossimo} · ${nomeAllenamentoIt(prossimo)}`
                : inCorso
                  ? `${minuti} min finora`
                  : tipo === 'opzionale'
                    ? 'Oppure riposo: decidi tu'
                    : 'Circa 40 minuti'}
            </p>
          </div>
        </div>
        <InizioGuida g={g} oggi={oggi} />
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Anteprima: cosa farai oggi, nell'ordine (solo da leggere)
// ---------------------------------------------------------------------------

const testoEsercizio = (id, seduta) => {
  const e = esercizioKb(id)
  if (e.secondi) return `${e.secondi} secondi`
  const n = seduta?.obiettivo?.[id] ?? statoEsercizio(id).ripetizioni
  return `${n} ripetizioni${e.lato ? ` ${LATI_IT[e.lato] || ''}` : ''}`
}

function Anteprima({ g, oggi }) {
  const { lettera, seduta, regole, tipo } = g
  const { eserciziMiei } = useDati()
  const allenamento = KB.allenamenti[lettera]
  const coppie = coppieDi(lettera, regole)
  const recupero = seduta?.recupero ?? regole.recupero

  const rimanda = async () => {
    if (seduta) {
      const ok = await chiediConferma({
        titolo: 'Spostare a domani?',
        testo: 'L’allenamento iniziato oggi viene tolto. Domani ritrovi lo stesso allenamento.',
        conferma: 'Sposta',
        distruttiva: true,
      })
      if (!ok) return
      annullaSeduta(seduta.id)
    }
    rinvia(oggi)
    mostraMessaggio(`${lettera} spostato a domani`)
  }

  const terminaAdesso = async () => {
    const ok = await chiediConferma({
      titolo: 'Finire adesso?',
      testo: 'L’allenamento conta come fatto e la prossima volta trovi quello dopo.',
      conferma: 'Finisci',
    })
    if (!ok) return
    vibra()
    terminaSeduta(seduta.id, seduta.guida ? secondiGuida(seduta) : undefined)
    mostraMessaggio('Allenamento fatto. Bravo!')
  }

  const annulla = async () => {
    const ok = await chiediConferma({
      titolo: 'Annullare l’allenamento?',
      testo: 'Quello che hai fatto oggi viene tolto. Puoi ricominciare da capo.',
      conferma: 'Annulla allenamento',
      annulla: 'Indietro',
      distruttiva: true,
    })
    if (ok) annullaSeduta(seduta.id)
  }

  return (
    <>
      <Sezione titolo="Riscaldamento · senza pause" piede={`Poi pausa ${PAUSE.fineRiscaldamento} s: bevi un sorso d’acqua.`}>
        <Lista>
          {KB.riscaldamento.map((r) => (
            <Riga key={r.nome} titolo={r.nome} valore={`${r.ripetizioni}×`} />
          ))}
        </Lista>
      </Sezione>

      {coppie.map((c, i) => (
        <Sezione
          key={i}
          titolo={`${coppie.length > 1 ? `Coppia ${i + 1}` : 'Circuito'} · ${c.giri} giri`}
          piede={`Gli esercizi uno dopo l’altro, senza pausa. Pausa ${recupero} s dopo ogni giro${
            i < coppie.length - 1 ? `, ${testoSecondi(PAUSE.traCoppie)} alla fine della coppia` : ''
          }.`}
        >
          <Card class="kb-coppia">
            {c.ids.map((id, k) => {
              const e = esercizioKb(id)
              const kg = seduta?.kg?.[id] ?? statoEsercizio(id, eserciziMiei).kg
              return (
                <div key={id} class="kb-esercizio">
                  <div class="kb-esercizio-testa">
                    <span class="kb-numero">{k + 1}</span>
                    <span class="kb-nome">
                      <span class="t-headline">{e.nome}</span>
                      <span class="t-subheadline c-label-2">{testoEsercizio(id, seduta)}</span>
                    </span>
                    {e.kg && (
                      <span class="kb-kg" role="group" aria-label="Peso del kettlebell">
                        {KB.pesi.map((p) => (
                          <button
                            key={p}
                            class={p === kg ? 'attivo' : ''}
                            onClick={() => {
                              vibra()
                              cambiaKg(seduta?.id, id, p)
                            }}
                          >
                            {p} kg
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </Card>
        </Sezione>
      ))}

      {allenamento.extra && (
        <Sezione titolo="Poi">
          <Lista>
            {allenamento.extra.map((x) => (
              <Riga key={x.nome} titolo={x.it || x.nome} valore={x.quanto} />
            ))}
          </Lista>
        </Sezione>
      )}

      <Sezione titolo="Defaticamento · senza pause" piede={`Prima del defaticamento: pausa ${testoSecondi(PAUSE.primaDefaticamento)}.`}>
        <Lista>
          {KB.defaticamento.map((d) => (
            <Riga key={d.nome} titolo={d.it || d.nome} valore={d.quanto} />
          ))}
        </Lista>
      </Sezione>

      <p class="kb-ritmo">Ogni ripetizione: 2–3 secondi giù, 1 secondo su. Meglio fatto bene che veloce.</p>

      <div class="spesa-azioni">
        {tipo !== 'opzionale' && (
          <button class="pulsante grigio" onClick={rimanda}>
            Salta · fallo domani
          </button>
        )}
        {seduta?.stato === 'in-corso' && (
          <>
            <button class="pulsante grigio" style={{ marginTop: 10 }} onClick={terminaAdesso}>
              Finisci adesso
            </button>
            <button class="collegamento" style={{ marginTop: 14, color: 'var(--red)' }} onClick={annulla}>
              Annulla l’allenamento
            </button>
          </>
        )}
      </div>
    </>
  )
}
