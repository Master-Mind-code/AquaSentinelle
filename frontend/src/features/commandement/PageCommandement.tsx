import { Activity, BellRing, CloudRain, FileDown, LayoutDashboard, OctagonAlert, ScanSearch, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { CarteBase } from '@/components/carte/CarteBase'
import { MarqueursZones } from '@/components/carte/MarqueursZones'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { KpiCard, KpiCardSquelette } from '@/components/partages/KpiCard'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { PageHeader } from '@/components/partages/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formaterDepuis } from '@/lib/format'
import { useTableauDeBord } from './hooks'

/**
 * Centre de commandement — SQUELETTE. Gabarit posé d'après Stitch : rangée de KPI,
 * carte (3/5) + alertes en attente (2/5). Reste à faire : graphiques, rivières, zones à curer, actions.
 */
export default function PageCommandement() {
  const requete = useTableauDeBord()

  return (
    <>
      <PageHeader
        contexte="Grand Abidjan · Poste de commandement hydrométéorologique"
        titre="Centre de commandement"
        description="Situation consolidée des zones, des capteurs, des signalements citoyens et des alertes en attente."
        actions={
          <>
            <Button variant="outline" disabled>
              <FileDown aria-hidden />
              Exporter le SitRep
            </Button>
            <Button asChild>
              <Link to="/alertes">
                <BellRing aria-hidden />
                Centre d'alertes
              </Link>
            </Button>
          </>
        }
      />

      <EtatsRequete
        requete={requete}
        titreErreur="Tableau de bord indisponible"
        estVide={(t) => t.zones.length === 0}
        vide={
          <EtatVide
            icone={LayoutDashboard}
            titre="Aucune zone suivie"
            description="Le tableau de bord se remplira dès qu'une zone de surveillance sera configurée et calculée."
          />
        }
        squelette={
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => (
                <KpiCardSquelette key={i} />
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-5">
              <Skeleton className="h-[28rem] rounded-xl xl:col-span-3" />
              <Skeleton className="h-[28rem] rounded-xl xl:col-span-2" />
            </div>
          </div>
        }
      >
        {(t) => (
          <div className="flex flex-col gap-4">
            <section aria-label="Indicateurs clés" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <KpiCard
                libelle="Zones en rouge"
                valeur={t.repartition.rouge}
                icone={OctagonAlert}
                accent={t.repartition.rouge > 0 ? 'rouge' : 'neutre'}
                detail={`sur ${t.zones.length} zones suivies`}
              />
              <KpiCard
                libelle="Zones en orange"
                valeur={t.repartition.orange}
                icone={TriangleAlert}
                accent={t.repartition.orange > 0 ? 'orange' : 'neutre'}
                detail={`${t.repartition.vert} en vert`}
              />
              <KpiCard
                libelle="Alertes à valider"
                valeur={t.compteurs.alertes}
                icone={BellRing}
                accent={t.compteurs.alertes > 0 ? 'orange' : 'neutre'}
                detail={`${t.crues_prevues} crue(s) prévue(s)`}
              />
              <KpiCard
                libelle="Signalements"
                valeur={t.compteurs.signalements}
                icone={ScanSearch}
                accent="hydro"
                detail="à vérifier"
              />
              <KpiCard
                libelle="Capteurs"
                valeur={`${t.capteurs.actifs - t.capteurs.muets} / ${t.capteurs.total}`}
                icone={Activity}
                accent="hydro"
                detail={`${t.capteurs.muets} muet(s) · ${t.capteurs.en_alerte} en alerte`}
                pied={
                  <span className="flex items-center gap-1.5">
                    <CloudRain aria-hidden className="size-3.5" />
                    Collecte {t.derniere_collecte ? formaterDepuis(t.derniere_collecte) : 'jamais effectuée'}
                  </span>
                }
              />
            </section>

            <div className="grid gap-4 xl:grid-cols-5">
              <CarteBase className="h-[28rem] xl:col-span-3" libelle="Carte de situation des zones suivies">
                <MarqueursZones zones={t.zones} />
              </CarteBase>

              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base font-semibold">Alertes en attente de décision</CardTitle>
                </CardHeader>
                <CardContent>
                  {t.alertes_en_attente.length === 0 ? (
                    <EtatVide titre="Aucune alerte en attente" className="border-0 py-6" />
                  ) : (
                    <ul className="divide-y">
                      {t.alertes_en_attente.map((a) => (
                        <li key={a.id} className="flex items-start justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{a.zone}</p>
                            <p className="line-clamp-2 text-sm text-muted-foreground">{a.texte}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {a.statut === 'escaladee' ? 'Escaladée · ' : ''}
                              {formaterDepuis(a.cree_le)}
                            </p>
                          </div>
                          <NiveauBadge niveau={a.niveau} taille="sm" />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </EtatsRequete>
    </>
  )
}
