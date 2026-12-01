import { CircleCheck, CircleHelp, Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { messageErreur } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useEtatIA } from './hooks'

type Ton = 'ok' | 'partiel' | 'ko' | 'inconnu'

const STYLE: Record<Ton, string> = {
  // IA en ligne : rien à signaler, le bandeau reste neutre (la couleur est réservée à ce qui demande attention).
  ok: 'border-border bg-card text-foreground',
  inconnu: 'border-border bg-card text-foreground',
  partiel: 'border-niveau-orange/45 bg-niveau-orange-fond text-niveau-orange-encre',
  ko: 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre',
}

/**
 * État des deux modèles (MobileNet embarqué, vision Ollama). Appel séparé et lent : l'écran ne l'attend pas.
 * Indisponible = on le dit clairement ; les avis déjà calculés restent affichés, la décision reste humaine.
 */
export function BandeauIA() {
  const { data, isPending, isError, error, isFetching, refetch } = useEtatIA()

  let ton: Ton = 'inconnu'
  let titre = "Vérification de l'état de l'IA…"
  let detail = 'Les éléments à vérifier restent utilisables pendant ce temps.'

  if (isError) {
    titre = "État de l'IA inconnu"
    detail = `${messageErreur(error)} Les avis déjà calculés restent affichés à titre indicatif.`
  } else if (data) {
    const vision = `vision ${data.modele_vision}`
    if (data.mobilenet && data.vision) {
      ton = 'ok'
      titre = 'IA disponible'
      detail = `MobileNet embarqué et ${vision} en ligne. Leurs avis sont une aide : la décision reste la vôtre.`
    } else if (data.mobilenet || data.vision) {
      ton = 'partiel'
      titre = 'IA partiellement disponible'
      detail = data.mobilenet
        ? `MobileNet en ligne ; ${vision} injoignable (Ollama). Les nouvelles photos n'ont pas de second regard.`
        : `${vision} en ligne ; MobileNet non chargé (models/caniveaux.onnx absent).`
    } else {
      ton = 'ko'
      titre = 'IA indisponible'
      detail = `Ni MobileNet ni ${vision} ne répondent. Les nouvelles photos n'auront pas d'avis IA : vérifiez-les entièrement à l'œil.`
    }
  }

  const Icone = isPending ? Loader2 : ton === 'ok' ? CircleCheck : ton === 'inconnu' ? CircleHelp : TriangleAlert

  return (
    <section
      aria-label="État de l'intelligence artificielle"
      aria-live="polite"
      aria-busy={isPending || isFetching}
      className={cn('flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center', STYLE[ton])}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icone
          aria-hidden
          className={cn(
            'mt-0.5 size-4 shrink-0',
            isPending && 'animate-spin text-muted-foreground',
            ton === 'ok' && 'text-niveau-vert-texte',
          )}
        />
        <div className="min-w-0">
          <p className="font-semibold">{titre}</p>
          <p className={cn('text-sm', ton === 'ok' || ton === 'inconnu' ? 'text-muted-foreground' : '')}>{detail}</p>
        </div>
      </div>
      {!isPending && (
        <Button
          variant="outline"
          size="sm"
          className="h-9 self-start sm:self-center"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw aria-hidden className={cn(isFetching && 'animate-spin')} />
          {isFetching ? 'Vérification…' : 'Revérifier'}
        </Button>
      )}
    </section>
  )
}
