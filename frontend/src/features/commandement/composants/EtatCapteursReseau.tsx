import { RadioTower } from 'lucide-react'
import { EtatErreur } from '@/components/partages/EtatErreur'
import { EtatVide } from '@/components/partages/EtatVide'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formaterDepuis, formaterNombre } from '@/lib/format'
import { GRAVITE_NIVEAU } from '@/lib/niveaux'
import type { Capteur, ResumeCapteurs } from '../api'
import { useCapteurs } from '../hooks'
import { niveauOuInconnu } from '../outils'

/** Ordre d'affichage : muets d'abord (panne), puis les plus graves, puis par nom. */
function rangCapteur(c: Capteur) {
  if (!c.actif) return -1
  if (c.muet) return 10
  return GRAVITE_NIVEAU[niveauOuInconnu(c.niveau)]
}

/** Réseau de capteurs de hauteur d'eau : état, dernière mesure face aux seuils, batterie, dernier signal. */
export function EtatCapteursReseau({ resume }: { resume: ResumeCapteurs }) {
  const requete = useCapteurs()
  const enService = Math.max(resume.actifs - resume.muets, 0)

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          <h2>Capteurs</h2>
        </CardTitle>
        <CardDescription>Hauteur d'eau mesurée, comparée aux seuils propres à chaque capteur.</CardDescription>
        <CardAction className="chiffres text-sm text-muted-foreground">
          {enService} en service / {resume.total}
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        {requete.isPending ? (
          <div aria-busy="true" className="flex flex-col gap-2 px-4">
            <span className="sr-only" role="status">
              Chargement des capteurs…
            </span>
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : requete.isError ? (
          <div className="px-4">
            <EtatErreur erreur={requete.error} titre="Liste des capteurs indisponible" onReessayer={() => void requete.refetch()} className="py-6" />
          </div>
        ) : requete.data.length === 0 ? (
          <div className="px-4">
            <EtatVide
              icone={RadioTower}
              titre="Aucun capteur enregistré"
              description="Les capteurs de hauteur d'eau se déclarent depuis l'espace opérateur (pages historiques)."
              className="py-6"
            />
          </div>
        ) : (
          <ListeCapteurs capteurs={requete.data.toSorted((a, b) => rangCapteur(b) - rangCapteur(a) || a.nom.localeCompare(b.nom, 'fr'))} />
        )}
      </CardContent>
    </Card>
  )
}

function Etat({ capteur: c }: { capteur: Capteur }) {
  if (!c.actif) return <NiveauBadge niveau="inconnu" taille="sm" libelle="Inactif" />
  if (c.muet) return <NiveauBadge niveau="inconnu" taille="sm" libelle="Muet" />
  return <NiveauBadge niveau={niveauOuInconnu(c.niveau)} taille="sm" />
}

function ListeCapteurs({ capteurs }: { capteurs: Capteur[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Capteurs de hauteur d'eau, muets et plus graves d'abord</caption>
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th scope="col" className="h-10 px-2 pl-4 text-left font-normal">Capteur</th>
              <th scope="col" className="h-10 px-2 text-left font-normal">État</th>
              <th scope="col" className="h-10 px-2 text-right font-normal">Hauteur</th>
              <th scope="col" className="h-10 px-2 text-right font-normal">Seuils orange / rouge</th>
              <th scope="col" className="h-10 px-2 text-right font-normal">Batterie</th>
              <th scope="col" className="h-10 px-2 pr-4 text-right font-normal">Dernier signal</th>
            </tr>
          </thead>
          <tbody className="chiffres">
            {capteurs.map((c) => (
              <tr key={c.id} className="border-b last:border-0">
                <td className="py-2 pr-2 pl-4">
                  <p className="font-semibold text-foreground">
                    {c.nom}
                    {c.simule && <span className="ml-2 rounded-sm border px-1.5 py-0.5 text-xs font-medium text-muted-foreground">Simulé</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.id} · {c.zone}
                  </p>
                </td>
                <td className="px-2 py-2">
                  <Etat capteur={c} />
                </td>
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  {c.niveau_cm !== null ? (
                    <>
                      <span className="font-semibold text-foreground">{formaterNombre(c.niveau_cm)}</span>
                      <span className="ml-1 text-xs text-muted-foreground">cm</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-2 py-2 text-right whitespace-nowrap text-muted-foreground">
                  {formaterNombre(c.seuil_orange_cm)} / {formaterNombre(c.seuil_rouge_cm)} cm
                </td>
                <td className="px-2 py-2 text-right whitespace-nowrap text-muted-foreground">
                  {c.batterie_v !== null ? `${formaterNombre(c.batterie_v)} V` : '—'}
                </td>
                <td className="px-2 py-2 pr-4 text-right whitespace-nowrap text-muted-foreground">
                  {c.dernier_signal ? formaterDepuis(c.dernier_signal) : 'jamais'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mx-4 divide-y rounded-lg border sm:hidden">
        {capteurs.map((c) => (
          <li key={c.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{c.nom}</p>
              <p className="chiffres text-xs text-muted-foreground">
                {c.niveau_cm !== null ? `${formaterNombre(c.niveau_cm)} cm` : '—'} · seuils {formaterNombre(c.seuil_orange_cm)} /{' '}
                {formaterNombre(c.seuil_rouge_cm)} cm
              </p>
              <p className="chiffres text-xs text-muted-foreground">
                {c.zone} · {c.dernier_signal ? formaterDepuis(c.dernier_signal) : 'jamais'}
                {c.batterie_v !== null && ` · ${formaterNombre(c.batterie_v)} V`}
                {c.simule && ' · simulé'}
              </p>
            </div>
            <Etat capteur={c} />
          </li>
        ))}
      </ul>
    </>
  )
}
