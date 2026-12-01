import { Compass } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** Adresse inconnue : un titre de page (h1), ce qui s'est passé et le chemin du retour. */
export default function PageIntrouvable() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4">
      <div className="flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-10 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-surface-2 text-muted-foreground">
          <Compass aria-hidden className="size-5" />
        </span>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-foreground">Page introuvable</h1>
          <p className="max-w-md text-sm text-muted-foreground">L'adresse demandée n'existe pas dans la console opérateur.</p>
        </div>
        <Button asChild>
          <Link to="/commandement">Retour au centre de commandement</Link>
        </Button>
      </div>
    </main>
  )
}
