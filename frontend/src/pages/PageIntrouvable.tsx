import { Compass } from 'lucide-react'
import { Link } from 'react-router'
import { EtatVide } from '@/components/partages/EtatVide'
import { Button } from '@/components/ui/button'

export default function PageIntrouvable() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <EtatVide
        icone={Compass}
        titre="Page introuvable"
        description="L'adresse demandée n'existe pas dans la console opérateur."
        action={
          <Button asChild>
            <Link to="/commandement">Retour au centre de commandement</Link>
          </Button>
        }
        className="w-full max-w-lg"
      />
    </main>
  )
}
