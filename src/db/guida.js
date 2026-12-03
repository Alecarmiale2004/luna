// Modalità guidata del metodo 4044: un passo alla volta, con le pause al posto giusto.
//
// La sequenza si costruisce dalla seduta (allenamento, giri, recupero, ripetizioni previste):
//   riscaldamento (senza pause) → PAUSA 30 s → coppia 1 (giri, PAUSA di recupero dopo ogni giro)
//   → PAUSA 2 min → coppia 2 → PAUSA 1 min → defaticamento (senza pause) → fine.
// Gli esercizi "per braccio / per gamba / per lato" diventano due passi (SINISTRO, poi DESTRO)
// senza pausa in mezzo. Gli esercizi a tempo (plank, stretching, respiro) hanno il conto alla rovescia.
//
// Dove sono arrivato sta nella seduta stessa (seduta.guida), così se chiudo l'app riprendo da lì:
// guida = { passo, fine (ms: fine del conto alla rovescia del passo), pausaDa (ms: "Pausa extra"
// attiva da), msPausa (ms passati in "Pausa extra", non contano nel tempo dell'allenamento) }
import { creaSegnale } from '../lib/segnale.js'
import { datiCorrenti } from './dati.js'
import { KB, esercizioKb, giornataKb, iniziaSeduta, salva, sedutaDaId, terminaSeduta, prossimoAllenamento } from './kettlebell.js'

/** Pause fisse (secondi) */
export const PAUSE = { fineRiscaldamento: 30, traCoppie: 120, primaDefaticamento: 60 }

/** id della seduta aperta in modalità guidata (null = chiusa) */
export const guidaAperta = creaSegnale(null)
/** Schermata finale: { secondi, messaggi, prossimo } */
export const guidaFinita = creaSegnale(null)

const LATI = {
  'per arm': ['braccio SINISTRO', 'braccio DESTRO'],
  'per leg': ['gamba SINISTRA', 'gamba DESTRA'],
  'per side': ['lato SINISTRO', 'lato DESTRO'],
  'each direction': ['senso ORARIO', 'senso ANTIORARIO'],
}

export const nomeAllenamentoIt = (lettera) => KB.allenamenti[lettera]?.nomeIt || KB.allenamenti[lettera]?.nome || lettera

/** Testi di tecnica in italiano per il pulsante ⓘ */
export function tecnicaIt(passo) {
  if (!passo.id) return [passo.nota].filter(Boolean)
  const e = esercizioKb(passo.id)
  return [KB.tecnicaIt[e.tecnica], e.notaIt].filter(Boolean)
}

/** Giri e pausa di una seduta, per la riga "Settimana 1 · 3 giri · pausa 60 s" */
export function testoRegole(settimana, regole, lettera) {
  const giri = KB.allenamenti[lettera]?.giri || regole.giri
  return `Settimana ${settimana} · ${giri} giri · pausa ${regole.recupero} s`
}

export const testoSecondi = (s) => (s > 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`)

/** Tutti i passi della seduta, in ordine */
export function passiSeduta(s) {
  const a = KB.allenamenti[s.allenamento]
  const passi = []
  const pausa = (secondi, nota) => passi.push({ tipo: 'pausa', secondi, nota })

  const nr = KB.riscaldamento.length
  KB.riscaldamento.forEach((r, i) =>
    passi.push({
      tipo: 'esercizio',
      parte: `Riscaldamento · ${i + 1} di ${nr}`,
      nome: r.nome,
      quanto: `${r.ripetizioni} ripetizioni`,
      nota: r.notaIt,
      spunta: `r${i}`,
    }),
  )
  pausa(PAUSE.fineRiscaldamento, 'Bevi un sorso d’acqua')

  a.coppie.forEach((ids, c) => {
    const giri = s.giri[c]
    const gruppo = a.coppie.length > 1 ? `Coppia ${c + 1}` : 'Circuito'
    for (let g = 0; g < giri; g++) {
      ids.forEach((id, k) => {
        const e = esercizioKb(id)
        const n = e.secondi || s.obiettivo?.[id] || e.ripetizioni
        const lati = LATI[e.lato] || [null]
        lati.forEach((lato, j) =>
          passi.push({
            tipo: 'esercizio',
            parte: `${gruppo} · Giro ${g + 1} di ${giri}`,
            id,
            nome: e.nome,
            quanto: e.secondi ? null : `${n} ripetizioni`,
            secondi: e.secondi ? n : null,
            lato,
            kg: e.kg ? s.kg?.[id] : null,
            consiglio: g === 0 && k === 0 && j === 0,
            // l'ultimo passo del giro lo segna come fatto
            giro: k === ids.length - 1 && j === lati.length - 1 ? [c, g] : null,
          }),
        )
      })
      if (g < giri - 1) pausa(s.recupero, `Fine giro ${g + 1} di ${giri}`)
      else if (c < a.coppie.length - 1) pausa(PAUSE.traCoppie, `Fine ${gruppo}`)
      else pausa(PAUSE.primaDefaticamento, a.extra ? `Fine ${gruppo}` : 'Ultimo giro fatto: ora il defaticamento')
    }
  })

  if (a.extra) {
    a.extra.forEach((x, i) =>
      passi.push({ tipo: 'esercizio', parte: 'Extra', nome: x.it || x.nome, secondi: x.secondi, spunta: `x${i}` }),
    )
    pausa(PAUSE.primaDefaticamento, 'Ora il defaticamento')
  }

  const nd = KB.defaticamento.length
  KB.defaticamento.forEach((d, i) =>
    passi.push({ tipo: 'esercizio', parte: `Defaticamento · ${i + 1} di ${nd}`, nome: d.it || d.nome, secondi: d.secondi, spunta: `d${i}` }),
  )
  return passi
}

// ---------------------------------------------------------------------------
// Tempo
// ---------------------------------------------------------------------------

/** Secondi di allenamento (senza le "Pause extra") */
export function secondiGuida(s, adesso = Date.now()) {
  const g = s.guida || {}
  return Math.max(0, ((g.pausaDa ?? adesso) - Date.parse(s.inizio) - (g.msPausa || 0)) / 1000)
}

/** Secondi che mancano alla fine del conto alla rovescia del passo (null se il passo non è a tempo) */
export function restanteGuida(s, adesso = Date.now()) {
  const g = s.guida || {}
  return g.fine ? (g.fine - (g.pausaDa ?? adesso)) / 1000 : null
}

function entra(passi, i, guida, adesso = Date.now()) {
  const p = passi[i]
  return { ...guida, passo: i, fine: p?.secondi ? adesso + p.secondi * 1000 : null }
}

// ---------------------------------------------------------------------------
// Azioni
// ---------------------------------------------------------------------------

/** "▶︎ Inizia allenamento" / riprendi: apre la modalità guidata sulla seduta di oggi */
export function apriGuida(oggi) {
  const g = giornataKb(oggi)
  let s = g.seduta?.stato === 'in-corso' ? g.seduta : null
  if (!s) s = iniziaSeduta(g.lettera, oggi)
  const passi = passiSeduta(s)
  if (!s.guida) {
    salva({ ...s, guida: entra(passi, 0, { msPausa: 0, pausaDa: null }) })
  } else if (s.guida.fine && !s.guida.pausaDa) {
    // il conto alla rovescia del passo riparte da capo
    salva({ ...s, guida: entra(passi, Math.min(s.guida.passo, passi.length - 1), s.guida) })
  }
  guidaFinita.set(null)
  guidaAperta.set(s.id)
}

export const chiudiGuida = () => {
  guidaAperta.set(null)
  guidaFinita.set(null)
}

/** "Fatto ✓" (o fine del conto alla rovescia): segna il passo e va al successivo */
export function avanza(id) {
  const s = sedutaDaId(id)
  if (!s?.guida || s.stato !== 'in-corso') return
  const passi = passiSeduta(s)
  const i = s.guida.passo
  const p = passi[i]
  const nuova = { ...s }
  if (p?.spunta) nuova.fatti = { ...s.fatti, [p.spunta]: true }
  if (p?.giro) {
    const [c, g] = p.giro
    nuova.giriFatti = s.giriFatti.map((giri, x) => (x === c ? giri.map((v, y) => (y === g ? true : v)) : giri))
    const ripetizioni = { ...s.ripetizioni }
    for (const ex of KB.allenamenti[s.allenamento].coppie[c]) {
      const elenco = [...(ripetizioni[ex] || [])]
      elenco[g] = esercizioKb(ex).secondi || s.obiettivo?.[ex] || esercizioKb(ex).ripetizioni
      ripetizioni[ex] = elenco
    }
    nuova.ripetizioni = ripetizioni
  }
  if (i < passi.length - 1) return salva({ ...nuova, guida: entra(passi, i + 1, s.guida) })

  // Ultimo passo: allenamento finito, la sequenza avanza (A → B → C → D)
  const secondi = secondiGuida(s)
  salva({ ...nuova, riposoFine: null })
  const messaggi = terminaSeduta(id, secondi)
  guidaFinita.set({ secondi, messaggi, lettera: s.allenamento, prossimo: prossimoAllenamento(datiCorrenti().sedute) })
}

/** "‹ Indietro": torna al passo prima */
export function indietro(id) {
  const s = sedutaDaId(id)
  if (!s?.guida || s.guida.passo === 0) return
  return salva({ ...s, guida: entra(passiSeduta(s), s.guida.passo - 1, s.guida) })
}

/** Ricomincia il conto alla rovescia del passo */
export function ricominciaPasso(id) {
  const s = sedutaDaId(id)
  if (s?.guida) return salva({ ...s, guida: entra(passiSeduta(s), s.guida.passo, s.guida) })
}

/** "+15 s" in pausa */
export function aggiungi15(id) {
  const s = sedutaDaId(id)
  if (s?.guida?.fine) return salva({ ...s, guida: { ...s.guida, fine: s.guida.fine + 15000 } })
}

/** "Pausa extra": ferma tutto (tempo e conto alla rovescia) finché non tocco di nuovo */
export function pausaExtra(id, attiva) {
  const s = sedutaDaId(id)
  if (!s?.guida) return
  const g = s.guida
  const adesso = Date.now()
  if (attiva && !g.pausaDa) return salva({ ...s, guida: { ...g, pausaDa: adesso } })
  if (!attiva && g.pausaDa) {
    const ferma = adesso - g.pausaDa
    return salva({
      ...s,
      guida: { ...g, pausaDa: null, msPausa: (g.msPausa || 0) + ferma, fine: g.fine ? g.fine + ferma : null },
    })
  }
}

/** Seduta di oggi lasciata a metà in modalità guidata (per "Riprendi da dove eri?") */
export function guidaInSospeso(oggi, dati = datiCorrenti()) {
  return dati.sedute.find((s) => s.tipo === 'kb' && s.data === oggi && s.stato === 'in-corso' && s.guida) || null
}
