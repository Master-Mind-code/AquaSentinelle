import { ImageOff } from 'lucide-react'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { PageHeader } from '@/components/partages/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formaterDepuis } from '@/lib/format'
import type { Classe } from './api'
import { useFileVerification } from './hooks'

const GRILLE = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'

const LIBELLE_CLASSE: Record<Classe, string> = {
  propre: 'Propre',
  partiel: 'Partiellement obstrué',
  bouche: 'Bouché',
}

/**
 * Vérification photos & IA — SQUELETTE (photos des points de contrôle, avec l'avis du modèle).
 * Reste à faire : signalements libres et relevés, comparaison, décision, étiquetage.
 */
export default function PageVerification() {
  const requete = useFileVerification()

  return (
    <>
      <PageHeader
        titre="Vérification photos & IA"
        description="Photos envoyées par les relais et les citoyens, avec l'avis du modèle. La décision revient toujours à l'opérateur."
      />
      <EtatsRequete
        requete={requete}
        titreErreur="File de vérification indisponible"
        squelette={
          <div className={GRILLE}>
            {Array.from({ length: 6 }, (_, i) => (
              <Card key={i} className="gap-3 pt-0" aria-hidden>
                <Skeleton className="aspect-[4/3] rounded-none" />
                <div className="space-y-2 px-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </Card>
            ))}
          </div>
        }
        estVide={(f) => f.observations.length + f.signalements.length + f.releves.length === 0}
        vide={
          <EtatVide
            icone={ImageOff}
            titre="Rien à vérifier"
            description="Toutes les photos, signalements et relevés reçus ont été traités. Les nouveaux arriveront ici."
          />
        }
      >
        {(f) =>
          f.observations.length === 0 ? (
            <EtatVide
              icone={ImageOff}
              titre="Aucune photo de point de contrôle à vérifier"
              description={`${f.signalements.length} signalement(s) et ${f.releves.length} relevé(s) attendent une décision.`}
            />
          ) : (
          <ul className={GRILLE} aria-label="Photos à vérifier">
            {f.observations.map((o) => (
              <li key={o.id}>
                <Card className="gap-3 pt-0">
                  {o.photo ? (
                    <img
                      src={o.photo}
                      alt={`Photo du point ${o.point_id}`}
                      loading="lazy"
                      className="aspect-[4/3] w-full bg-surface-2 object-cover"
                    />
                  ) : (
                    <div className="grid aspect-[4/3] place-items-center bg-surface-2 text-muted-foreground">
                      <ImageOff aria-hidden className="size-6" />
                      <span className="sr-only">Pas de photo</span>
                    </div>
                  )}
                  <CardContent className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">Point {o.point_id}</p>
                      <p className="text-xs text-muted-foreground">Reçue {formaterDepuis(o.recu_le)}</p>
                    </div>
                    {o.ia.classe && (
                      <Badge variant="secondary" className="chiffres">
                        IA : {LIBELLE_CLASSE[o.ia.classe]}
                        {o.ia.confiance != null ? ` · ${Math.round(o.ia.confiance * 100)} %` : ''}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          )
        }
      </EtatsRequete>
    </>
  )
}
