// Calendario degli allenamenti: i giorni allenati del mese e le settimane di fila con A, B, C e D.
import { useState } from 'preact/hooks'
import { Pagina, PulsanteIndietro } from '../components/Pagina.jsx'
import { Card } from '../components/Card.jsx'
import { Sezione } from '../components/Lista.jsx'
import { ChevronLeft, ChevronRight } from '../components/icone.js'
import { useNav } from '../navigazione.jsx'
import { useDati } from '../db/dati.js'
import { giorniAllenati, seduteNellaSettimana, settimaneDiFila, seduteKbFatte, ORDINE } from '../db/kettlebell.js'
import { useOggi, lunediDi, aggiungiGiorni, daISO, dataISO, INIZIALI_GIORNI } from '../lib/giornata.js'
import './kettlebell.css'

/** I giorni da mostrare per un mese: dal lunedì prima del primo al giorno dopo l'ultimo */
function giorniDelMese(anno, mese) {
  const primo = dataISO(new Date(anno, mese, 1, 12))
  const ultimo = dataISO(new Date(anno, mese + 1, 0, 12))
  const out = []
  for (let d = lunediDi(primo); d <= ultimo; d = aggiungiGiorni(d, 1)) out.push(d)
  return { primo, out }
}

export function Calendario() {
  const nav = useNav()
  const { sedute } = useDati()
  const oggi = useOggi()
  const [scarto, setScarto] = useState(0)
  const base = daISO(oggi)
  const riferimento = new Date(base.getFullYear(), base.getMonth() + scarto, 1, 12)
  const { primo, out } = giorniDelMese(riferimento.getFullYear(), riferimento.getMonth())
  const allenati = giorniAllenati(sedute)
  const meseDi = (d) => d.slice(0, 7)
  const questaSettimana = seduteNellaSettimana(sedute, lunediDi(oggi))
  const fila = settimaneDiFila(sedute, oggi)
  const totale = seduteKbFatte(sedute).filter((s) => ORDINE.includes(s.allenamento)).length
  const nelMese = out.filter((d) => meseDi(d) === meseDi(primo) && allenati.has(d)).length

  return (
    <Pagina titolo="Calendar" sinistra={<PulsanteIndietro etichetta="Training" onClick={nav.indietro} />}>
      <div class="tint-allenamento">
        <div class="sezione">
          <div class="tessere">
            <div class="tessera">
              <span class="num">
                {questaSettimana}
                <span class="t-headline c-label-2"> / 4</span>
              </span>
              <span class="t-footnote">workouts this week</span>
            </div>
            <div class="tessera">
              <span class="num">{fila}</span>
              <span class="t-footnote">{fila === 1 ? 'week' : 'weeks'} in a row with all 4</span>
            </div>
          </div>
        </div>

        <Sezione titolo={riferimento.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} piede={`${nelMese} training ${nelMese === 1 ? 'day' : 'days'} this month · ${totale} kettlebell ${totale === 1 ? 'workout' : 'workouts'} in total`}>
          <Card>
            <div class="settimana-testa">
              <button class="settimana-freccia" aria-label="Previous month" onClick={() => setScarto(scarto - 1)}>
                <ChevronLeft size={22} strokeWidth={2.4} />
              </button>
              <span class="settimana-nome">{riferimento.toLocaleDateString('en-GB', { month: 'long' })}</span>
              <button class="settimana-freccia" aria-label="Next month" onClick={() => setScarto(scarto + 1)}>
                <ChevronRight size={22} strokeWidth={2.4} />
              </button>
            </div>
            <div class="kb-mese">
              {INIZIALI_GIORNI.map((g, i) => (
                <span key={i} class="kb-mese-iniziale">
                  {g}
                </span>
              ))}
              {out.map((d) =>
                meseDi(d) !== meseDi(primo) ? (
                  <span key={d} />
                ) : (
                  <span
                    key={d}
                    class={`kb-mese-giorno num${allenati.has(d) ? ' allenato' : ''}${d === oggi ? ' oggi' : ''}${d > oggi ? ' futuro' : ''}`}
                    aria-label={`${d}${allenati.has(d) ? ', trained' : ''}`}
                  >
                    {daISO(d).getDate()}
                  </span>
                ),
              )}
            </div>
          </Card>
        </Sezione>
      </div>
    </Pagina>
  )
}
