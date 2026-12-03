// Impostazioni → Storico → Allenamenti: tutte le sedute, per mese.
import { Pagina, PulsanteIndietro } from '../components/Pagina.jsx'
import { Sezione, Lista, Riga } from '../components/Lista.jsx'
import { useNav } from '../navigazione.jsx'
import { useDati } from '../db/dati.js'
import { seduteFatte, minutiSeduta } from '../db/allenamento.js'
import { daISO, formatoGiorno } from '../lib/giornata.js'
import { INFO_TIPO, nomeTipo } from './allenamentoComune.jsx'
import { nomeAllenamento } from '../db/kettlebell.js'

/** Riga dello storico: sedute del metodo 4044 e quelle del programma di prima */
const descrivi = (s) => {
  if (s.tipo === 'kb') return `${s.allenamento === 'O' ? 'Optional' : s.allenamento} · ${nomeAllenamento(s.allenamento)}`
  if (s.tipo === 'pausa') return 'Rest'
  return `${nomeTipo(s.tipo)} · ${new Set(s.registrazioni.filter((r) => !r.saltato).map((r) => r.esercizio)).size} exercises`
}

const meseDi = (iso) => daISO(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

export function StoricoAllenamenti() {
  const nav = useNav()
  const { sedute } = useDati()
  const elenco = seduteFatte(sedute).reverse()
  const mesi = []
  for (const s of elenco) {
    const m = meseDi(s.data)
    if (mesi.at(-1)?.mese !== m) mesi.push({ mese: m, sedute: [] })
    mesi.at(-1).sedute.push(s)
  }

  return (
    <Pagina titolo="Workouts" sinistra={<PulsanteIndietro etichetta="Settings" onClick={nav.indietro} />}>
      {elenco.length === 0 && (
        <p class="t-body c-label-2" style={{ padding: '24px 32px', textAlign: 'center' }}>
          Your completed workouts will appear here.
        </p>
      )}
      {mesi.map(({ mese, sedute: lista }) => (
        <Sezione key={mese} titolo={mese}>
          <Lista>
            {lista.map((s) => {
              return (
                <Riga
                  key={s.id}
                  icona={INFO_TIPO[s.tipo].icona}
                  coloreIcona={s.tipo === 'kb' ? 'var(--c-allenamento)' : `var(--c-${s.tipo})`}
                  titolo={formatoGiorno(s.data)}
                  sottotitolo={descrivi(s)}
                  valore={s.tipo === 'pausa' ? undefined : `${minutiSeduta(s)} min`}
                />
              )
            })}
          </Lista>
        </Sezione>
      ))}
    </Pagina>
  )
}
