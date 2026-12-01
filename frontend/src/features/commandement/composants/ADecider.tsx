import { ArrowRight, BellRing } from 'lucide-react'
import { Link } from 'react-router'
import { EtatVide } from '@/components/partages/EtatVide'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { formaterDateHeure, formaterDepuis } from '@/lib/format'
import type { AlerteEnAttente, Compteurs } from '../api'

const MAX_LIGNES = 4

/**
 * Ce qui attend une décision humaine. Une alerte rouge n'est jamais diffusée sans validation (DEC-10) :
 * chaque ligne mène au Centre d'alertes, où se prend la décision.
 */
export function ADecider({ alertes, compteurs }: { alertes: AlerteEnAttente[]; compteurs: Compteurs }) {
  // Les plus anciennes d'abord : ce sont celles qui attendent le plus.
  const triees = alertes.toSorted((a, b) => Date.parse(a.cree_le) - Date.parse(b.cree_le))
  const visibles = triees.slice(0, MAX_LIGNES)

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          <h2>À décider</h2>
        </CardTitle>
        <CardDescription>Alertes en attente de validation humaine, les plus anciennes d'abord.</CardDescription>
        <CardAction className="chiffres text-sm text-muted-foreground">{alertes.length}</CardAction>
      </CardHeader>
      <CardContent>
        {visibles.length === 0 ? (
          <EtatVide
            icone={BellRing}
            titre="Aucune alerte en attente"
            description="Les alertes orange et les retours au vert partent automatiquement ; seules les rouges attendent une validation."
            className="py-6"
          />
        ) : (
          <ul className="flex flex-col divide-y">
            {visibles.map((a) => (
              <li key={a.id} className="flex flex-col gap-1.5 py-3 first:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">{a.zone}</p>
                  <NiveauBadge niveau={a.niveau} variante={a.niveau === 'rouge' ? 'plein' : 'etiquette'} taille="sm" />
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground">{a.texte}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="chiffres text-xs text-muted-foreground">
                    <time dateTime={a.cree_le} title={formaterDateHeure(a.cree_le)}>
                      Créée {formaterDepuis(a.cree_le)}
                    </time>
                    {a.statut === 'escaladee' && (
                      <strong className="ml-1 font-semibold text-niveau-rouge-texte">
                        · escaladée{a.escaladee_le ? ` ${formaterDepuis(a.escaladee_le)}` : ''}
                      </strong>
                    )}
                  </p>
                  <Button asChild size="sm" variant={a.niveau === 'rouge' ? 'urgence' : 'outline'} className="h-9">
                    <Link to={`/alertes?alerte=${a.id}`} aria-label={`Décider de l'alerte ${a.niveau} de ${a.zone}`}>
                      Décider
                      <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {alertes.length > MAX_LIGNES && (
          <p className="mt-2 text-sm">
            <Link to="/alertes" className="font-semibold text-primary underline-offset-4 hover:underline">
              Voir les {alertes.length} alertes en attente
            </Link>
          </p>
        )}
      </CardContent>
      <CardFooter className="flex-wrap gap-x-5 gap-y-1 bg-transparent py-3 text-sm">
        <Link to="/verification" className="rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Signalements à vérifier <strong className="chiffres font-semibold text-foreground">{compteurs.signalements}</strong>
        </Link>
        <span className="text-muted-foreground">
          Demandes d'aide ouvertes <strong className="chiffres font-semibold text-foreground">{compteurs.aide}</strong>
        </span>
      </CardFooter>
    </Card>
  )
}
