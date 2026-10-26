import { Keyboard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'

const RACCOURCIS: [string[], string][] = [
  [['V'], 'Valider l’élément ouvert (avec la classe choisie)'],
  [['R'], 'Rejeter l’élément ouvert'],
  [['M'], 'Marquer un signalement résolu'],
  [['J', '↓', '→'], 'Élément suivant'],
  [['K', '↑', '←'], 'Élément précédent'],
  [['Z'], 'Agrandir la photo (+ / − / 0 pour zoomer)'],
  [['0'], 'Garder la classe retenue'],
  [['1', '2', '3'], 'Corriger la classe : propre, partiellement bouché, bouché'],
  [['U'], 'Annuler votre dernière décision (2 min au plus)'],
  [['?'], 'Afficher cette aide'],
]

/** Aide des raccourcis : bouton dans l'en-tête, ou touche « ? ». Échap ferme. */
export function AideRaccourcis({ ouvert, onOuvertChange }: { ouvert: boolean; onOuvertChange: (o: boolean) => void }) {
  return (
    <Dialog open={ouvert} onOpenChange={onOuvertChange}>
      <DialogTrigger asChild>
        <Button variant="outline" aria-keyshortcuts="?">
          <Keyboard aria-hidden />
          Raccourcis clavier
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">Raccourcis clavier</DialogTitle>
          <DialogDescription>
            Actifs quand aucun champ n’a le focus. Après une décision, l’élément suivant s’ouvre de lui-même.
          </DialogDescription>
        </DialogHeader>
        <dl className="divide-y text-sm">
          {RACCOURCIS.map(([touches, action]) => (
            <div key={action} className="flex items-center justify-between gap-4 py-2">
              <dt className="flex gap-1">
                {touches.map((t) => (
                  <kbd key={t} className="min-w-6 rounded-sm border bg-surface-2 px-1.5 text-center font-sans text-xs leading-6 font-semibold">
                    {t}
                  </kbd>
                ))}
              </dt>
              <dd className="text-right text-muted-foreground">{action}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
