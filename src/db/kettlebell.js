// Metodo 4044 con un kettlebell: cosa fare oggi, giri, recupero, progressione.
//
// seduta (archivio "sedute", tipo "kb") = {
//   id, data, tipo: "kb", allenamento: "A" | "B" | "C" | "D" | "O" (opzionale del sabato),
//   settimana, giri (3 o 4), recupero (secondi), stato: "in-corso" | "fatta",
//   inizio, fine, secondiAttivi,
//   fatti: { "r0": true, "d2": true, "x0": true } (riscaldamento, defaticamento, extra spuntati),
//   giriFatti: [[true, true, false], …] (per coppia, per giro),
//   ripetizioni: { press: [8, 8, 7] } (fatte in ogni giro), kg: { press: 12 },
//   riposoFine (fine del recupero, timestamp ISO), registrazioni: [] (formato delle sedute vecchie)
// }
// stato di ogni esercizio (archivio "esercizi", id "kb.<esercizio>") = { id, kg, ripetizioni }
//
// Regola: conta l'ORDINE A → B → C → D, non il giorno della settimana. Se salto un giorno,
// il prossimo giorno di allenamento ripropone lo stesso allenamento.
import PROGRAMMA from '../data/kettlebell.json'
import { useDati, datiCorrenti, modificaStato, scrivi, aggiornaGiorno } from './dati.js'
import { nuovoId } from '../lib/id.js'
import { aggiungiGiorni, giorniTra, daISO, lunediDi } from '../lib/giornata.js'

export const KB = PROGRAMMA
export const ORDINE = PROGRAMMA.ordine
export const MAX_RIPETIZIONI = 12
const RIPETIZIONI_DOPO_CAMBIO = 8
const SETTIMANE_SCAMBIO = 6

export const esercizioKb = (id) => PROGRAMMA.esercizi[id] || { nome: id }
export const tecnicaDi = (id) => {
  const e = esercizioKb(id)
  return [PROGRAMMA.tecnica[e.tecnica], e.nota].filter(Boolean)
}
export const nomeAllenamento = (lettera) => PROGRAMMA.allenamenti[lettera]?.nome || lettera
export const eSedutaKb = (s) => s.tipo === 'kb'

// ---------------------------------------------------------------------------
// Settimana e progressione
// ---------------------------------------------------------------------------

/** Settimana del programma (1, 2, …) dalla data di inizio; 1 se non è ancora impostata */
export function settimanaDi(oggi, inizio = datiCorrenti().impostazioni.inizioKettlebell) {
  if (!inizio) return 1
  return Math.max(1, Math.floor(giorniTra(inizio, oggi) / 7) + 1)
}

/** Giri per coppia e secondi di recupero della settimana */
export function regoleSettimana(settimana) {
  if (settimana <= 2) return { giri: 3, recupero: 60, testo: 'Focus on technique' }
  if (settimana <= 4) return { giri: 4, recupero: 45, testo: '4 rounds, shorter rest' }
  if (settimana <= 6) return { giri: 4, recupero: 30, testo: '4 rounds, shorter rest' }
  return { giri: 4, recupero: 30, testo: '+2 reps when all 4 rounds feel clean' }
}

/** È la settimana in cui ricordare di cambiare qualche esercizio (7, 13, 19, …) */
export const settimanaDiScambio = (settimana) => settimana > SETTIMANE_SCAMBIO && (settimana - 1) % SETTIMANE_SCAMBIO === 0

/** Peso e ripetizioni attuali di un esercizio (le mie, oppure quelle di partenza) */
export function statoEsercizio(id, eserciziMiei = datiCorrenti().eserciziMiei) {
  const e = esercizioKb(id)
  const mio = eserciziMiei[`kb.${id}`] || {}
  return { kg: mio.kg ?? PROGRAMMA.pesi[0], ripetizioni: mio.ripetizioni ?? e.ripetizioni, secondi: e.secondi }
}

function salvaStato(id, modifiche) {
  const chiave = `kb.${id}`
  const record = { ...datiCorrenti().eserciziMiei[chiave], ...modifiche, id: chiave }
  modificaStato((s) => ({ ...s, eserciziMiei: { ...s.eserciziMiei, [chiave]: record } }))
  return scrivi((db) => db.put('esercizi', record))
}

/** Esercizi a ripetizioni dei 4 allenamenti (non il plank, non l'opzionale) */
export const eserciziProgressione = () =>
  [...new Set(ORDINE.flatMap((l) => PROGRAMMA.allenamenti[l].coppie.flat()))].filter((id) => esercizioKb(id).ripetizioni)

/** Tutti a 12 ripetizioni con il kettlebell da 12 kg: è ora di passare al 16 */
export function prontoPer16(eserciziMiei = datiCorrenti().eserciziMiei) {
  const ids = eserciziProgressione().filter((id) => esercizioKb(id).kg)
  return ids.every((id) => {
    const s = statoEsercizio(id, eserciziMiei)
    return s.kg < PROGRAMMA.pesi[1] && s.ripetizioni >= MAX_RIPETIZIONI
  })
}

export function passaA16() {
  for (const id of eserciziProgressione()) {
    salvaStato(id, { kg: esercizioKb(id).kg ? PROGRAMMA.pesi[1] : undefined, ripetizioni: RIPETIZIONI_DOPO_CAMBIO })
  }
}

// ---------------------------------------------------------------------------
// Cosa fare oggi
// ---------------------------------------------------------------------------

export const seduteKbFatte = (sedute) =>
  sedute.filter((s) => eSedutaKb(s) && s.stato === 'fatta').sort((a, b) => (a.fine || '').localeCompare(b.fine || ''))

/** Il prossimo allenamento della sequenza (dopo l'ultimo fatto) */
export function prossimoAllenamento(sedute) {
  const ultimo = seduteKbFatte(sedute).filter((s) => ORDINE.includes(s.allenamento)).at(-1)
  return ultimo ? ORDINE[(ORDINE.indexOf(ultimo.allenamento) + 1) % ORDINE.length] : ORDINE[0]
}

/**
 * La giornata di oggi:
 * { tipo: "allenamento" | "riposo" | "opzionale" | "rinviato", lettera, seduta, settimana, regole, recupero }
 * - una seduta di oggi (in corso o fatta) vince su tutto;
 * - "Skip / do tomorrow" ieri → oggi è giorno di allenamento anche se sarebbe di riposo.
 */
export function giornataKb(oggi, dati = datiCorrenti()) {
  const { sedute, giorni, impostazioni } = dati
  const settimana = settimanaDi(oggi, impostazioni.inizioKettlebell)
  const regole = regoleSettimana(settimana)
  const lettera = prossimoAllenamento(sedute)
  const diOggi = sedute.filter((s) => eSedutaKb(s) && s.data === oggi)
  const seduta = diOggi.find((s) => s.stato === 'in-corso') || diOggi.at(-1) || null
  const base = { lettera, seduta, settimana, regole }
  if (seduta) return { ...base, tipo: seduta.allenamento === 'O' ? 'opzionale' : 'allenamento', lettera: seduta.allenamento }
  if (giorni[oggi]?.kbRinviato) return { ...base, tipo: 'rinviato' }
  if (giorni[aggiungiGiorni(oggi, -1)]?.kbRinviato) return { ...base, tipo: 'allenamento' }
  let tipo = PROGRAMMA.settimana[(daISO(oggi).getDay() + 6) % 7]
  if (tipo === 'opzionale' && settimana < PROGRAMMA.opzionaleDallaSettimana) tipo = 'riposo'
  return { ...base, tipo, lettera: tipo === 'opzionale' ? 'O' : lettera }
}

export function useGiornataKb(oggi) {
  return giornataKb(oggi, useDati())
}

/** "Skip / do tomorrow": l'allenamento passa al giorno dopo (la sequenza non avanza) */
export function rinvia(oggi, rinviato = true) {
  return aggiornaGiorno(oggi, (g) => {
    if (rinviato) g.kbRinviato = true
    else delete g.kbRinviato
    return g
  })
}

// ---------------------------------------------------------------------------
// Seduta di oggi
// ---------------------------------------------------------------------------

function salva(seduta) {
  modificaStato((s) => ({ ...s, sedute: [...s.sedute.filter((x) => x.id !== seduta.id), seduta] }))
  return scrivi((db) => db.put('sedute', seduta))
}

const sedutaDaId = (id) => datiCorrenti().sedute.find((s) => s.id === id)

/** Le coppie di un allenamento con giri e ripetizioni di adesso */
export function coppieDi(lettera, regole) {
  const a = PROGRAMMA.allenamenti[lettera]
  return a.coppie.map((ids) => ({ ids, giri: a.giri || regole.giri }))
}

export function iniziaSeduta(lettera, oggi) {
  const { impostazioni } = datiCorrenti()
  const settimana = settimanaDi(oggi, impostazioni.inizioKettlebell)
  const regole = regoleSettimana(settimana)
  const coppie = coppieDi(lettera, regole)
  const ids = coppie.flatMap((c) => c.ids)
  const seduta = {
    id: nuovoId(),
    data: oggi,
    tipo: 'kb',
    allenamento: lettera,
    settimana,
    giri: coppie.map((c) => c.giri),
    recupero: regole.recupero,
    stato: 'in-corso',
    inizio: new Date().toISOString(),
    fine: null,
    secondiAttivi: 0,
    fatti: {},
    giriFatti: coppie.map((c) => Array(c.giri).fill(false)),
    ripetizioni: Object.fromEntries(ids.map((id) => [id, []])),
    kg: Object.fromEntries(ids.filter((id) => esercizioKb(id).kg).map((id) => [id, statoEsercizio(id).kg])),
    obiettivo: Object.fromEntries(ids.map((id) => [id, statoEsercizio(id).ripetizioni ?? null])),
    riposoFine: null,
    registrazioni: [],
  }
  salva(seduta)
  rinvia(oggi, false)
  return seduta
}

export function aggiornaSeduta(id, modifiche) {
  const s = sedutaDaId(id)
  if (s) return salva({ ...s, ...modifiche })
}

/**
 * Spunta (o toglie) un giro di una coppia. Salva le ripetizioni fatte in quel giro e,
 * se non era l'ultimo giro dell'allenamento, fa partire il recupero.
 */
export function segnaGiro(id, coppia, giro, fatto, ripetizioniAdesso) {
  const s = sedutaDaId(id)
  if (!s) return
  const giriFatti = s.giriFatti.map((g, i) => (i === coppia ? g.map((v, j) => (j === giro ? fatto : v)) : g))
  const ripetizioni = { ...s.ripetizioni }
  for (const [ex, n] of Object.entries(ripetizioniAdesso)) {
    const elenco = [...(ripetizioni[ex] || [])]
    elenco[giro] = fatto ? n : null
    ripetizioni[ex] = elenco
  }
  const tuttoFatto = giriFatti.every((g) => g.every(Boolean))
  const riposoFine = fatto && !tuttoFatto ? new Date(Date.now() + s.recupero * 1000).toISOString() : null
  return salva({ ...s, giriFatti, ripetizioni, riposoFine })
}

export function spunta(id, chiave, fatto) {
  const s = sedutaDaId(id)
  if (s) return salva({ ...s, fatti: { ...s.fatti, [chiave]: fatto } })
}

export function cambiaKg(id, esercizio, kg) {
  const s = sedutaDaId(id)
  salvaStato(esercizio, { kg })
  if (s) return salva({ ...s, kg: { ...s.kg, [esercizio]: kg } })
}

/**
 * "Done": chiude la seduta e (dalla settimana 7) applica la progressione:
 * tutti i giri fatti con almeno le ripetizioni previste → +2 ripetizioni (fino a 12).
 * Restituisce i messaggi da mostrare ([{ esercizio, testo }]).
 */
export function terminaSeduta(id) {
  const s = sedutaDaId(id)
  if (!s) return []
  const fine = new Date()
  const secondiAttivi = Math.min(3 * 3600, Math.max(0, (fine - Date.parse(s.inizio)) / 1000))
  salva({ ...s, stato: 'fatta', fine: fine.toISOString(), secondiAttivi, riposoFine: null })
  const messaggi = []
  if (s.allenamento === 'O' || s.settimana < 7) return messaggi
  coppieDi(s.allenamento, regoleSettimana(s.settimana)).forEach((c, i) => {
    const pulito = s.giriFatti[i].every(Boolean)
    for (const ex of c.ids) {
      const obiettivo = s.obiettivo?.[ex]
      if (!obiettivo || !esercizioKb(ex).ripetizioni) continue
      const fatte = s.ripetizioni[ex] || []
      if (pulito && fatte.length >= c.giri && fatte.every((n) => n >= obiettivo) && obiettivo < MAX_RIPETIZIONI) {
        const nuove = Math.min(MAX_RIPETIZIONI, obiettivo + 2)
        salvaStato(ex, { ripetizioni: nuove })
        messaggi.push({ esercizio: ex, testo: `${esercizioKb(ex).nome}: next time ${nuove} reps` })
      }
    }
  })
  return messaggi
}

/** Annulla una seduta iniziata per sbaglio (senza giri fatti) */
export function annullaSeduta(id) {
  modificaStato((st) => ({ ...st, sedute: st.sedute.filter((x) => x.id !== id) }))
  return scrivi((db) => db.delete('sedute', id))
}

// ---------------------------------------------------------------------------
// Calendario
// ---------------------------------------------------------------------------

/** Giorni con un allenamento fatto (anche quelli del programma di prima) */
export const giorniAllenati = (sedute) =>
  new Set(sedute.filter((s) => s.stato === 'fatta' && s.tipo !== 'pausa').map((s) => s.data))

/** Allenamenti A–D fatti nella settimana che inizia di lunedì */
export const seduteNellaSettimana = (sedute, lunedi) =>
  seduteKbFatte(sedute).filter((s) => ORDINE.includes(s.allenamento) && giorniTra(lunedi, s.data) >= 0 && giorniTra(lunedi, s.data) <= 6).length

/** Settimane di fila con tutti e 4 gli allenamenti (quella in corso conta se è già completa) */
export function settimaneDiFila(sedute, oggi) {
  let lunedi = lunediDi(oggi)
  if (seduteNellaSettimana(sedute, lunedi) < ORDINE.length) lunedi = aggiungiGiorni(lunedi, -7)
  let n = 0
  while (seduteNellaSettimana(sedute, lunedi) >= ORDINE.length) {
    n++
    lunedi = aggiungiGiorni(lunedi, -7)
  }
  return n
}
