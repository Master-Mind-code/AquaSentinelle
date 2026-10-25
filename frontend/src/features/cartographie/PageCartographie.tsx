import { MapPinOff } from 'lucide-react'
import { CarteBase } from '@/components/carte/CarteBase'
import { MarqueursZones } from '@/components/carte/MarqueursZones'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { PageHeader } from '@/components/partages/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { LIBELLE_NIVEAU } from '@/lib/niveaux'
import { useZonesRisque } from './hooks'

function Legende() {
  return (
    <div className="verre absolute right-3 bottom-8 z-[500] rounded-lg border p-3 shadow-niveau-2">
      <p className="mb-2 text-label font-bold tracking-wide text-muted-foreground uppercase">Niveau de risque</p>
      <ul className="flex flex-col gap-1.5">
        {(['rouge', 'orange', 'vert', 'inconnu'] as const).map((n) => (
          <li key={n}>
            <NiveauBadge niveau={n} taille="sm" libelle={LIBELLE_NIVEAU[n]} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Cartographie du risque — SQUELETTE. Couches, filtres et panneau de détail à réaliser. */
export default function PageCartographie() {
  const requete = useZonesRisque()

  return (
    <>
      <PageHeader
        titre="Cartographie du risque"
        description="Zones exposées, capteurs limnimétriques et signalements citoyens géolocalisés."
      />
      <EtatsRequete
        requete={requete}
        titreErreur="Carte indisponible"
        squelette={<Skeleton className="h-[min(70dvh,40rem)] rounded-xl" />}
        estVide={(zones) => zones.length === 0}
        vide={
          <EtatVide
            icone={MapPinOff}
            titre="Aucune zone à afficher"
            description="Aucune zone de surveillance n'est encore configurée. Ajoutez-en depuis Paramètres & seuils."
          />
        }
      >
        {(zones) => (
          <CarteBase className="h-[min(70dvh,40rem)]" superposition={<Legende />} libelle="Carte du risque d'inondation">
            <MarqueursZones zones={zones} />
          </CarteBase>
        )}
      </EtatsRequete>
    </>
  )
}
