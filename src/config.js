// Impostazioni fisse dell'app, tutte in un solo punto.
// Per cambiare nome all'app basta modificare APP_NAME (e rigenerare l'icona se serve).
// L'interfaccia è in inglese; i prodotti della spesa hanno anche il nome danese.

export const APP_NAME = 'Daily Life'
export const APP_DESCRIPTION = 'Your day, shopping, training and study in one place.'

// Giorni di lavoro della settimana (lunedì → domenica): null = libero.
// L'inizio cambia (16:00 o 17:00): si sceglie giorno per giorno dalla schermata Oggi.
const SERA = (fine) => ({ inizio: '16:00', fine })

// La giornata tipo (01-profilo/giornata-tipo.md): i blocchi da spuntare nella schermata Oggi.
// quando: "sempre" | "lavoro" (solo nei giorni di lavoro) | "libero" (solo nei giorni liberi)
// azione: collega il blocco a una sezione (lettura, allenamento, inglese); il blocco del lavoro
// non è qui: lo aggiunge l'app dagli orari di lavoro del giorno.
// Mattina dal 3/12/2026: 08:00 sveglia e colazione → 08:30–10:30 inglese → 10:45 allenamento
// → 11:30 doccia → 12:00 pranzo; ricerca lavoro e lettura nel primo pomeriggio.
export const BLOCCHI_MATTINA = [
  { id: 'sveglia', ora: '08:00', nome: 'Wake up and breakfast', nota: 'Eggs, toast, Actimel and your pills', quando: 'sempre' },
  { id: 'inglese', ora: '08:30', nome: 'English · IELTS', nota: 'Until 10:30', quando: 'sempre', azione: 'inglese' },
  { id: 'allenamento', ora: '10:45', nome: 'Training', quando: 'sempre', azione: 'allenamento' },
  { id: 'doccia-mattina', ora: '11:30', nome: 'Shower', quando: 'sempre' },
  { id: 'pranzo', ora: '12:00', nome: 'Lunch', nota: 'With protein: chicken, eggs or fish', quando: 'sempre' },
  { id: 'cerca-lavoro', ora: '13:00', nome: 'Job search', quando: 'sempre' },
  { id: 'lettura', ora: '14:15', nome: 'Read', quando: 'sempre', azione: 'lettura' },
]
/** Blocchi della mattina di prima: la migrazione 8 li sostituisce con BLOCCHI_MATTINA */
export const BLOCCHI_MATTINA_VECCHI = ['sveglia', 'colazione', 'organizza', 'cerca-lavoro', 'lettura', 'allenamento', 'pranzo', 'inglese']

export const BLOCCHI_PREDEFINITI = [
  ...BLOCCHI_MATTINA,
  { id: 'prima-lavoro', ora: '15:00', nome: 'Eat and get ready for work', nota: 'A tuna or ham sandwich and a banana', quando: 'lavoro' },
  { id: 'merenda', ora: '15:00', nome: 'Afternoon snack', nota: 'A banana', quando: 'libero' },
  { id: 'cena-libero', ora: '19:30', nome: 'Dinner', nota: 'Pasta or chicken, with vegetables', quando: 'libero' },
  { id: 'cena', ora: '21:00', nome: 'Dinner', nota: 'Pasta or chicken, with vegetables', quando: 'lavoro' },
  { id: 'doccia', ora: '21:30', nome: 'Shower', quando: 'sempre' },
  { id: 'tempo-libero', ora: '22:00', nome: 'Free time', quando: 'sempre' },
  { id: 'sonno', ora: '23:00', nome: 'Sleep', quando: 'sempre' },
]

// Valori predefiniti delle Impostazioni (usati al primo avvio).
// L'utente li cambia dall'app: i valori salvati hanno sempre la precedenza.
export const IMPOSTAZIONI_PREDEFINITE = {
  // lunedì, martedì liberi; mercoledì, giovedì e domenica fino alle 20; venerdì e sabato fino alle 21
  lavoro: [null, null, SERA('20:00'), SERA('20:00'), SERA('21:00'), SERA('21:00'), SERA('20:00')],
  blocchi: BLOCCHI_PREDEFINITI,
  obiettivoLetturaMinuti: 30,
  inizioKettlebell: null, // data di inizio del metodo 4044 ("2026-11-30"): da qui contano le settimane
  dataIelts: '2027-01-14',
  promemoriaBackupGiorni: 14,
}
