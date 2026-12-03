// Radice dell'app: avvia i dati, poi mostra le 4 sezioni con la tab bar (Oggi, Spesa, Allenamento, Studio).
import { useEffect, useState } from 'preact/hooks'
import { APP_NAME } from './config.js'
import { Navigazione } from './navigazione.jsx'
import { Avvisi, mostraMessaggio, chiediConferma } from './components/Avvisi.jsx'
import { Sunrise, ShoppingCart, Corsa, BookOpen, RefreshCw } from './components/icone.js'
import { avvia, erroreSalvataggio } from './db/dati.js'
import { guidaInSospeso, apriGuida, passiSeduta } from './db/guida.js'
import { dataISO } from './lib/giornata.js'
import { Guida } from './schermate/Guida.jsx'
import { DatiTroppoNuovi } from './db/migrazioni.js'
import { useSegnale } from './lib/segnale.js'
import { aggiornamentoPronto, aggiornaApp } from './aggiornamenti.js'
import { Oggi } from './schermate/Oggi.jsx'
import { Allenamento } from './schermate/Allenamento.jsx'
import { Spesa } from './schermate/Spesa.jsx'
import { Studio } from './schermate/Studio.jsx'

// Le 4 sezioni della tab bar, nell'ordine in cui compaiono
const TABS = [
  { id: 'oggi', titolo: 'Today', Icona: Sunrise, tinta: 'tint-oggi', Schermata: Oggi },
  { id: 'spesa', titolo: 'Shopping', Icona: ShoppingCart, tinta: 'tint-spesa', Schermata: Spesa },
  { id: 'allenamento', titolo: 'Training', Icona: Corsa, tinta: 'tint-allenamento', Schermata: Allenamento },
  { id: 'studio', titolo: 'Study', Icona: BookOpen, tinta: 'tint-studio', Schermata: Studio },
]

export function App() {
  const [stato, setStato] = useState('caricamento') // "caricamento" | "pronto" | errore
  const errore = useSegnale(erroreSalvataggio)

  useEffect(() => {
    avvia()
      .then(() => {
        setStato('pronto')
        chiediSeRiprendere()
      })
      .catch((e) => {
        console.error(e)
        setStato(e instanceof DatiTroppoNuovi ? 'troppoNuovi' : 'errore')
      })
  }, [])

  useEffect(() => {
    if (errore) {
      mostraMessaggio(errore, { errore: true })
      erroreSalvataggio.set(null)
    }
  }, [errore])

  if (stato === 'caricamento') return <div class="schermata-centrale" />

  if (stato !== 'pronto') {
    return (
      <div class="schermata-centrale">
        <div>
          <p class="t-title2">{stato === 'troppoNuovi' ? 'Update needed' : 'Something went wrong'}</p>
          <p class="t-body c-label-2" style={{ marginTop: 8 }}>
            {stato === 'troppoNuovi'
              ? `Your data was saved by a newer version of ${APP_NAME}. Close and reopen the app to update it: your data is safe.`
              : `${APP_NAME} can’t open your data. Close and reopen the app: your data hasn’t been touched.`}
          </p>
          <button class="pulsante pieno tint-blue" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <Navigazione tabs={TABS} iniziale="oggi" />
      <Guida />
      <BannerAggiornamento />
      <Avvisi />
    </>
  )
}

/** Allenamento guidato lasciato a metà (app chiusa): "Riprendi da dove eri?" */
async function chiediSeRiprendere() {
  const oggi = dataISO(new Date())
  const s = guidaInSospeso(oggi)
  if (!s) return
  const passi = passiSeduta(s)
  const p = passi[Math.min(s.guida.passo, passi.length - 1)]
  const ok = await chiediConferma({
    titolo: 'Riprendi da dove eri?',
    testo: `Allenamento ${s.allenamento} · passo ${s.guida.passo + 1} di ${passi.length}: ${p.tipo === 'pausa' ? 'pausa' : `${p.parte} · ${p.nome}`}`,
    conferma: 'Riprendi',
    annulla: 'Non ora',
  })
  if (ok) apriGuida(oggi)
}

/** Compare quando è pronta una nuova versione dell'app. */
function BannerAggiornamento() {
  const pronto = useSegnale(aggiornamentoPronto)
  if (!pronto) return null
  return (
    <div class="banner tint-blue" role="status">
      <RefreshCw size={22} color="var(--blue)" strokeWidth={2.2} />
      <p class="banner-testo">
        <strong>New version available</strong>Your data stays safe.
      </p>
      <button class="pulsante piccolo pieno" onClick={aggiornaApp}>
        Update
      </button>
    </div>
  )
}
