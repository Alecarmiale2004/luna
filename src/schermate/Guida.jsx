// Allenamento guidato (metodo 4044), con l'aspetto di sempre dell'app: un passo alla volta.
// Ogni schermata dice cosa fare ADESSO e cosa viene DOPO: "subito, senza pausa" (verde)
// oppure "pausa" (arancione). Le pause sono schermate a parte con l'anello che si svuota.
// La logica (sequenza, pause, dove sono arrivato) è in db/guida.js.
import { useEffect, useRef, useState } from 'preact/hooks'
import { createPortal } from 'preact/compat'
import { Anello } from '../components/Anello.jsx'
import { Foglio } from '../components/Foglio.jsx'
import { Card } from '../components/Card.jsx'
import { Sezione } from '../components/Lista.jsx'
import { X, ChevronLeft, Info, Pause, Play, Trophy, CircleHelp } from '../components/icone.js'
import { useDati } from '../db/dati.js'
import { useSegnale } from '../lib/segnale.js'
import {
  guidaAperta,
  guidaFinita,
  chiudiGuida,
  passiSeduta,
  secondiGuida,
  restanteGuida,
  avanza,
  indietro,
  ricominciaPasso,
  aggiungi15,
  pausaExtra,
  tecnicaIt,
  testoSecondi,
  nomeAllenamentoIt,
  PAUSE,
  apriGuida,
  testoRegole,
} from '../db/guida.js'
import { bip, bipBreve, mmss, schermoAcceso, sbloccaAudio } from '../lib/suoni.js'
import { vibra } from '../lib/tocco.js'
import { useAdesso } from './allenamentoComune.jsx'
import './guida.css'

const CONSIGLIO = 'Se sei troppo stanco, fermati qualche secondo: meglio un movimento fatto bene che veloce.'

/** Dimensione dell'anello, più piccola sugli schermi bassi */
const dimensioneAnello = (massima) => Math.round(Math.min(massima, window.innerWidth * 0.6, window.innerHeight * 0.3))

export function Guida() {
  const id = useSegnale(guidaAperta)
  if (!id) return null
  return createPortal(<GuidaAperta id={id} />, document.body)
}

function GuidaAperta({ id }) {
  const { sedute } = useDati()
  const finita = useSegnale(guidaFinita)
  const s = sedute.find((x) => x.id === id)
  const adesso = useAdesso(200)
  const [foglio, setFoglio] = useState(null) // "tecnica" | "regole"

  // Schermo sempre acceso (iOS lo rilascia quando l'app va in background: lo richiedo al ritorno)
  useEffect(() => {
    schermoAcceso(true)
    const torna = () => document.visibilityState === 'visible' && schermoAcceso(true)
    document.addEventListener('visibilitychange', torna)
    return () => {
      document.removeEventListener('visibilitychange', torna)
      schermoAcceso(false)
    }
  }, [])

  // Bip a 3 secondi dalla fine e a 0; a 0 si passa da soli al passo dopo
  const avvisato = useRef(null)
  const scaduto = useRef(null)
  const g = s?.guida
  const passi = s ? passiSeduta(s) : []
  const p = g ? passi[g.passo] : null
  const restante = s ? restanteGuida(s, adesso) : null
  useEffect(() => {
    if (!s || s.stato !== 'in-corso' || restante === null || g.pausaDa) return
    const chiave = `${g.passo}-${g.fine}`
    if (restante <= 3.05 && restante > 0.3 && avvisato.current !== chiave) {
      avvisato.current = chiave
      bipBreve()
    }
    if (restante <= 0 && scaduto.current !== chiave) {
      scaduto.current = chiave
      bip()
      avanza(s.id)
    }
  }, [adesso])

  if (finita) return <Fine finita={finita} />
  if (!s || !g || !p) return null

  const prossimo = passi[g.passo + 1]
  const tocca = (fn) => () => {
    sbloccaAudio()
    vibra()
    fn()
  }
  const inPausa = p.tipo === 'pausa'

  return (
    <div class={`guidato guida-app ${inPausa ? 'tint-oggi' : 'tint-allenamento'}`} role="dialog" aria-modal="true" aria-label="Allenamento">
      <div class="guidato-barra">
        <span class="guidato-sinistra">
          <button class="pulsante-tondo" aria-label="Chiudi" onClick={chiudiGuida}>
            <X size={16} strokeWidth={2.8} />
          </button>
          {g.passo > 0 && (
            <button class="indietro" aria-label="Passo precedente" onClick={tocca(() => indietro(s.id))}>
              <ChevronLeft size={20} strokeWidth={2.6} />
              Indietro
            </button>
          )}
        </span>
        <div class="centro" />
        <span class="tempo num">{mmss(secondiGuida(s, adesso))}</span>
      </div>
      <div class="avanzamento" aria-label={`Passo ${g.passo + 1} di ${passi.length}`}>
        <span style={{ width: `${(g.passo / passi.length) * 100}%` }} />
      </div>
      <p class="guida-contatore">
        <span>
          {s.allenamento === 'O' ? 'Opzionale' : s.allenamento} · {nomeAllenamentoIt(s.allenamento)}
        </span>
        <span class="num">
          Passo {g.passo + 1} di {passi.length}
        </span>
      </p>

      {inPausa ? (
        <PassoPausa p={p} prossimo={prossimo} restante={restante} />
      ) : (
        <PassoEsercizio p={p} restante={restante} onTecnica={() => setFoglio('tecnica')} onRicomincia={tocca(() => ricominciaPasso(s.id))} />
      )}

      <div class="guidato-piede">
        {inPausa ? (
          <div class="riga-azioni">
            <button class="pulsante grigio grande" onClick={tocca(() => aggiungi15(s.id))}>
              +15 s
            </button>
            <button class="pulsante pieno grande" onClick={tocca(() => avanza(s.id))}>
              Salta pausa
            </button>
          </div>
        ) : (
          <>
            <Dopo prossimo={prossimo} />
            <button class="pulsante pieno grande guida-fatto" onClick={tocca(() => avanza(s.id))}>
              Fatto ✓
            </button>
          </>
        )}
        <div class="guidato-collegamenti">
          <button class="collegamento" onClick={tocca(() => pausaExtra(s.id, true))}>
            <Pause size={14} fill="currentColor" /> Pausa extra
          </button>
          <button class="collegamento" onClick={() => setFoglio('regole')}>
            <CircleHelp size={15} /> Come funziona
          </button>
        </div>
      </div>

      {g.pausaDa && (
        <div class="guida-ferma tint-oggi">
          <span class="tipo-icona">
            <Pause size={28} fill="currentColor" />
          </span>
          <p class="t-title1">In pausa</p>
          <p class="t-body c-label-2">Riposa quanto ti serve: il tempo è fermo.</p>
          <button class="pulsante pieno grande" style={{ marginTop: 24 }} onClick={tocca(() => pausaExtra(s.id, false))}>
            <Play size={22} fill="currentColor" /> Continua
          </button>
        </div>
      )}

      <Foglio aperto={foglio === 'tecnica'} onChiudi={() => setFoglio(null)} titolo={p.nome}>
        <div class="tint-allenamento">
          <Sezione titolo="Tecnica">
            <Card>
              {tecnicaIt(p).map((t, i) => (
                <p key={i} class="t-body" style={{ marginTop: i ? 10 : 0 }}>
                  {t}
                </p>
              ))}
              {p.id && (
                <p class="t-subheadline c-label-2" style={{ marginTop: 12 }}>
                  Ogni ripetizione: 2–3 secondi giù, 1 secondo su.
                </p>
              )}
            </Card>
          </Sezione>
        </div>
      </Foglio>
      <Foglio aperto={foglio === 'regole'} onChiudi={() => setFoglio(null)} titolo="Come funziona">
        <div class="sezione">
          <Card class="t-body">
            <ComeFunziona settimana={s.settimana} giri={s.giri[0]} recupero={s.recupero} />
          </Card>
        </div>
      </Foglio>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Un esercizio
// ---------------------------------------------------------------------------

function PassoEsercizio({ p, restante, onTecnica, onRicomincia }) {
  const aTempo = restante !== null
  return (
    <div class="guidato-corpo guida-corpo">
      <span class="guidato-blocco">{p.parte}</span>
      <h1 class="guida-nome">{p.nome}</h1>
      {p.lato && <p class="guida-lato">{p.lato}</p>}

      <div class="guidato-azione">
        {aTempo ? (
          <button class="anello-tocco" onClick={onRicomincia} aria-label="Ricomincia il tempo">
            <Anello valore={Math.max(0, restante) / p.secondi} dimensione={dimensioneAnello(210)} spessore={16} etichetta={`${Math.ceil(restante)} secondi`}>
              <span class="anello-testi">
                <span class="timer-testo num">{mmss(Math.min(restante, p.secondi))}</span>
                <span class="timer-sotto">tocca per ricominciare</span>
              </span>
            </Anello>
          </button>
        ) : (
          <>
            <p class="contatore-valore num">{parseInt(p.quanto, 10)}</p>
            <p class="guidato-obiettivo">ripetizioni{p.kg ? ` · ${p.kg} kg` : ''}</p>
          </>
        )}
        {(p.id || p.nota) && (
          <button class="pulsante piccolo grigio" onClick={onTecnica}>
            <Info size={18} /> Tecnica
          </button>
        )}
      </div>

      {p.consiglio && (
        <Card class="guida-consiglio">
          <p class="t-subheadline c-label-2">{CONSIGLIO}</p>
        </Card>
      )}
    </div>
  )
}

/** Cosa viene dopo: verde = subito, arancione = pausa */
function Dopo({ prossimo }) {
  if (!prossimo) return <p class="guida-dopo">🏁 Dopo: fine allenamento</p>
  if (prossimo.tipo === 'pausa')
    return (
      <p class="guida-dopo pausa">
        ⏸ Dopo: <strong>PAUSA {testoSecondi(prossimo.secondi)}</strong>
      </p>
    )
  return (
    <p class="guida-dopo subito">
      ➜ Dopo: <strong>SUBITO, senza pausa</strong> · {nomeBreve(prossimo)}
    </p>
  )
}

const nomeBreve = (p) => (p.lato ? `${p.nome} (${p.lato.toLowerCase()})` : p.nome)

// ---------------------------------------------------------------------------
// Una pausa
// ---------------------------------------------------------------------------

function PassoPausa({ p, prossimo, restante }) {
  return (
    <div class="guidato-corpo">
      <div class="recupero">
        <p class="t-title1 guida-pausa-titolo">Pausa</p>
        <Anello valore={Math.max(0, restante) / p.secondi} dimensione={dimensioneAnello(240)} spessore={18} etichetta={`${Math.ceil(restante)} secondi di pausa`}>
          <span class="anello-testi">
            <span class="timer-testo num">{mmss(Math.min(restante, p.secondi))}</span>
            <span class="timer-sotto">{testoSecondi(p.secondi)}</span>
          </span>
        </Anello>
        {p.nota && <p class="t-headline">{p.nota}</p>}
        {prossimo && (
          <p class="t-body c-label-2">
            Prossimo: <strong class="c-label">{nomeBreve(prossimo)}</strong>
            <br />
            {prossimo.parte}
          </p>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Fine
// ---------------------------------------------------------------------------

function Fine({ finita }) {
  return (
    <div class="guidato guida-app tint-allenamento" role="dialog" aria-modal="true" aria-label="Allenamento completato">
      <div class="guidato-corpo">
        <div style={{ textAlign: 'center', marginTop: 40 }}>
          <span class="tipo-icona" style={{ margin: '0 auto 12px' }}>
            <Trophy size={28} />
          </span>
          <p class="t-title1">Allenamento completato 💪</p>
          <p class="t-subheadline c-label-2">{nomeAllenamentoIt(finita.lettera)}</p>
        </div>
        <div class="riepilogo-numeri" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div>
            <span class="num">{Math.max(1, Math.round(finita.secondi / 60))}</span>
            <span>minuti</span>
          </div>
          <div>
            <span class="num">{finita.prossimo}</span>
            <span>prossimo: {nomeAllenamentoIt(finita.prossimo)}</span>
          </div>
        </div>
        {finita.messaggi.map((m) => (
          <p key={m.esercizio} class="t-subheadline c-label-2" style={{ textAlign: 'center' }}>
            {m.testo}
          </p>
        ))}
      </div>
      <div class="guidato-piede">
        <button class="pulsante pieno grande" onClick={chiudiGuida}>
          Fine
        </button>
      </div>
    </div>
  )
}

/** Le regole delle pause: si vedono anche dalla sezione Training */
export function ComeFunziona({ settimana, giri, recupero }) {
  const righe = [
    ['Riscaldamento, tra un esercizio e l’altro', 'NO pausa (solo il tempo di cambiare)'],
    ['Fine del riscaldamento', `${PAUSE.fineRiscaldamento} s · bevi un sorso d’acqua`],
    ['Tra i 2 esercizi della stessa coppia', 'NO pausa → vai subito'],
    ['Tra lato sinistro e destro', 'NO pausa'],
    ['Dopo ogni giro (dopo il 2° esercizio)', `Pausa del giro (${recupero} s questa settimana)`],
    ['Tra Coppia 1 e Coppia 2', testoSecondi(PAUSE.traCoppie)],
    ['Prima del defaticamento', testoSecondi(PAUSE.primaDefaticamento)],
    ['Defaticamento', 'NO pausa'],
  ]
  const settimane = [
    ['Settimane 1–2', '3 giri', '60 s', settimana <= 2],
    ['Settimane 3–6', '4 giri', '45 s', settimana >= 3 && settimana <= 6],
    ['Dalla settimana 7', '4 giri', '30 s', settimana >= 7],
  ]
  return (
    <div class="come-funziona">
      <p>
        Sei nella <strong>settimana {settimana}</strong>: {giri} giri, pausa {recupero} s dopo ogni giro.
      </p>
      <table>
        <thead>
          <tr>
            <th>Momento</th>
            <th>Pausa</th>
          </tr>
        </thead>
        <tbody>
          {righe.map(([a, b]) => (
            <tr key={a}>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th>Settimana</th>
            <th>Giri</th>
            <th>Pausa dopo ogni giro</th>
          </tr>
        </thead>
        <tbody>
          {settimane.map(([a, b, c, attuale]) => (
            <tr key={a} class={attuale ? 'attuale' : ''}>
              <td>{a}</td>
              <td>{b}</td>
              <td>{c}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="c-tenue">L’app ti dice a ogni passo cosa viene dopo: ➡️ verde = vai subito, ⏸️ arancione = pausa.</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// "▶︎ Inizia allenamento" (schermate Today e Training)
// ---------------------------------------------------------------------------

/** Il pulsante grande con la riga "Settimana 1 · 3 giri · pausa 60 s" (solo nei giorni di allenamento) */
export function InizioGuida({ g, oggi, conTitolo = false }) {
  const { tipo, lettera, seduta, settimana, regole } = g
  if (seduta?.stato === 'fatta' || !(tipo === 'allenamento' || tipo === 'opzionale' || seduta)) return null
  const riprendi = seduta?.guida && seduta.stato === 'in-corso'
  return (
    <div class="inizio-guida">
      {conTitolo && (
        <p class="t-headline">
          {lettera === 'O' ? 'Opzionale' : lettera} · {nomeAllenamentoIt(lettera)}
        </p>
      )}
      <p class="t-subheadline c-label-2 num">{testoRegole(settimana, regole, lettera)}</p>
      <button
        class="pulsante pieno grande inizio-guida-pulsante"
        onClick={() => {
          sbloccaAudio()
          vibra()
          apriGuida(oggi)
        }}
      >
        ▶︎ {riprendi ? 'Riprendi allenamento' : 'Inizia allenamento'}
      </button>
    </div>
  )
}
