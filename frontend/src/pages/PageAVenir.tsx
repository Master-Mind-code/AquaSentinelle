import { Construction } from 'lucide-react'
import { useLocation } from 'react-router'
import { TOUTE_LA_NAVIGATION } from '@/app/navigation'
import { EtatVide } from '@/components/partages/EtatVide'
import { PageHeader } from '@/components/partages/PageHeader'

/** Écrans secondaires pas encore réalisés : la navigation reste complète, sans lien mort. */
export default function PageAVenir() {
  const { pathname } = useLocation()
  const entree = TOUTE_LA_NAVIGATION.find((e) => pathname.startsWith(e.chemin))
  return (
    <>
      <PageHeader titre={entree?.libelle ?? 'Écran en préparation'} description={entree?.description} />
      <EtatVide
        icone={Construction}
        titre="Écran en préparation"
        description="Cette partie de la console sera disponible dans une prochaine version. En attendant, l'ancienne console reste accessible."
        action={
          <a className="text-sm font-semibold text-primary underline underline-offset-2" href="/operateur">
            Ouvrir l'ancienne console
          </a>
        }
      />
    </>
  )
}
