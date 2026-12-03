// Modalità guidata a schermo intero: un passo alla volta, sfondo nero, testo enorme
// (si legge con il telefono a terra a 1–2 metri). Verde = "Fatto / subito", arancione = PAUSA.
// La logica (sequenza, pause, dove sono arrivato) è in db/guida.js.
import { useEffect, useRef, useState } from 'preact/hooks'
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

export function Guida() {
  const id = useSegnale(guidaAperta)
  if (!id) return null
  return <GuidaAperta id={id} />
}

function GuidaAperta({ id }) {
  const { sedute } = useDati()
  const finita = useSegnale(guidaFinita)
  const s = sedute.find((x) => x.id === id)
  const adesso = useAdesso(200)
  const [pannello, setPannello] = useState(null) // "info" | "regole"

  // Schermo sempre acceso (il blocco si perde quando l'app va in background: lo richiedo al ritorno)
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
  const totale = secondiGuida(s, adesso)
  const tocca = (fn) => () => {
    sbloccaAudio()
    vibra()
    fn()
  }

  return (
    <div class="guida" role="dialog" aria-label="Allenamento guidato">
      <header class="guida-testa">
        <div class="guida-testa-riga">
          <button class="guida-tondo" aria-label="Chiudi" onClick={chiudiGuida}>
            ✕
          </button>
          <span class="guida-totale num" aria-label="Tempo totale">
            {mmss(totale)}
          </span>
          <button class="guida-tondo" aria-label="Come funziona" onClick={() => setPannello('regole')}>
            ?
          </button>
        </div>
        <div class="guida-barra" aria-label={`Passo ${g.passo + 1} di ${passi.length}`}>
          <span style={{ width: `${(g.passo / passi.length) * 100}%` }} />
        </div>
        <p class="guida-passo num">
          Passo {g.passo + 1} di {passi.length}
        </p>
      </header>

      {p.tipo === 'pausa' ? (
        <Pausa p={p} prossimo={prossimo} restante={restante} onAggiungi={tocca(() => aggiungi15(s.id))} onSalta={tocca(() => avanza(s.id))} />
      ) : (
        <Esercizio
          p={p}
          prossimo={prossimo}
          restante={restante}
          onInfo={() => setPannello('info')}
          onFatto={tocca(() => avanza(s.id))}
          onRicomincia={tocca(() => ricominciaPasso(s.id))}
        />
      )}

      <footer class="guida-piede">
        <button class="guida-secondario" disabled={g.passo === 0} onClick={tocca(() => indietro(s.id))}>
          ‹ Indietro
        </button>
        <button class="guida-secondario" onClick={tocca(() => pausaExtra(s.id, true))}>
          ⏸ Pausa extra
        </button>
      </footer>

      {g.pausaDa && (
        <button class="guida-ferma" onClick={tocca(() => pausaExtra(s.id, false))}>
          <span class="guida-ferma-titolo">IN PAUSA</span>
          <span class="guida-ferma-testo">Riposa quanto ti serve. Il tempo è fermo.</span>
          <span class="guida-fatto">▶︎ Continua</span>
        </button>
      )}

      {pannello && (
        <Pannello onChiudi={() => setPannello(null)} titolo={pannello === 'info' ? p.nome : 'Come funziona'}>
          {pannello === 'info' ? <Tecnica p={p} /> : <ComeFunziona settimana={s.settimana} giri={s.giri[0]} recupero={s.recupero} />}
        </Pannello>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Un esercizio
// ---------------------------------------------------------------------------

function Esercizio({ p, prossimo, restante, onInfo, onFatto, onRicomincia }) {
  const aTempo = restante !== null
  return (
    <main class="guida-corpo">
      <p class="guida-parte">{p.parte}</p>
      <h1 class="guida-nome">{p.nome}</h1>
      {aTempo ? (
        <p class="guida-conto num" role="timer">
          {mmss(Math.min(restante, p.secondi))}
        </p>
      ) : (
        <p class="guida-quanto">{p.quanto}</p>
      )}
      {p.lato && <p class="guida-lato">{p.lato}</p>}
      <div class="guida-info-riga">
        {(tecnicaIt(p).length > 0 || p.id) && (
          <button class="guida-info" onClick={onInfo}>
            ⓘ Tecnica
          </button>
        )}
        {p.kg && <span class="guida-kg">{p.kg} kg</span>}
        {aTempo && (
          <button class="guida-info" onClick={onRicomincia}>
            ↺ Ricomincia
          </button>
        )}
      </div>
      {p.consiglio && <p class="guida-consiglio">{CONSIGLIO}</p>}

      <div class="guida-fondo">
        <Prossimo prossimo={prossimo} />
        <button class="guida-fatto" onClick={onFatto}>
          Fatto ✓
        </button>
      </div>
    </main>
  )
}

function Prossimo({ prossimo }) {
  if (!prossimo) return <p class="guida-poi fine">🏁 Poi: fine allenamento</p>
  if (prossimo.tipo === 'pausa') return <p class="guida-poi pausa">⏸️ Poi: PAUSA {testoSecondi(prossimo.secondi)}</p>
  return (
    <p class="guida-poi subito">
      ➡️ Subito dopo, SENZA pausa: <strong>{nomeBreve(prossimo)}</strong>
    </p>
  )
}

const nomeBreve = (p) => (p.lato ? `${p.nome} · ${p.lato}` : p.nome)

// ---------------------------------------------------------------------------
// Una pausa
// ---------------------------------------------------------------------------

function Pausa({ p, prossimo, restante, onAggiungi, onSalta }) {
  const frazione = Math.max(0, Math.min(1, restante / p.secondi))
  return (
    <main class="guida-corpo pausa">
      <p class="guida-pausa-titolo">⏸️ PAUSA</p>
      <p class="guida-conto num" role="timer">
        {mmss(Math.min(restante, p.secondi))}
      </p>
      <div class="guida-barra pausa">
        <span style={{ width: `${frazione * 100}%` }} />
      </div>
      {p.nota && <p class="guida-nota">{p.nota}</p>}
      {prossimo && (
        <p class="guida-prossimo">
          Prossimo: {prossimo.parte.replace(/^(Coppia \d|Circuito) · /, '')} · {nomeBreve(prossimo)}
        </p>
      )}
      <div class="guida-fondo">
        <div class="guida-due">
          <button class="guida-pulsante" onClick={onAggiungi}>
            +15 s
          </button>
          <button class="guida-pulsante arancione" onClick={onSalta}>
            Salta pausa
          </button>
        </div>
      </div>
    </main>
  )
}

// ---------------------------------------------------------------------------
// Fine
// ---------------------------------------------------------------------------

function Fine({ finita }) {
  return (
    <div class="guida" role="dialog" aria-label="Allenamento completato">
      <main class="guida-corpo fine">
        <p class="guida-emoji" aria-hidden="true">
          💪
        </p>
        <h1 class="guida-nome">Allenamento completato</h1>
        <p class="guida-quanto num">{Math.max(1, Math.round(finita.secondi / 60))} min</p>
        <p class="guida-prossimo">
          Prossimo allenamento: {finita.prossimo} – {nomeAllenamentoIt(finita.prossimo)}
        </p>
        {finita.messaggi.map((m) => (
          <p key={m.esercizio} class="guida-consiglio">
            {m.testo}
          </p>
        ))}
        <div class="guida-fondo">
          <button class="guida-fatto" onClick={chiudiGuida}>
            Chiudi
          </button>
        </div>
      </main>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pannelli: tecnica e "Come funziona"
// ---------------------------------------------------------------------------

function Pannello({ titolo, onChiudi, children }) {
  return (
    <div class="guida-pannello" role="dialog" aria-label={titolo}>
      <div class="guida-pannello-testa">
        <h2>{titolo}</h2>
        <button class="guida-tondo" aria-label="Chiudi" onClick={onChiudi}>
          ✕
        </button>
      </div>
      <div class="guida-pannello-corpo">{children}</div>
    </div>
  )
}

function Tecnica({ p }) {
  return (
    <>
      {tecnicaIt(p).map((t, i) => (
        <p key={i}>{t}</p>
      ))}
      {p.id && <p class="c-tenue">Ogni ripetizione: 2–3 secondi giù, 1 secondo su.</p>}
    </>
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
