import { Bell, BellRing, LifeBuoy, ScanSearch } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useEtatSysteme } from '@/features/systeme/hooks'

/**
 * Cloche de l'en-tête : ce qui attend une décision humaine (compteurs du tableau de bord),
 * avec un accès direct à l'écran concerné.
 */
export function Notifications() {
  const { data } = useEtatSysteme()
  const a = data?.a_traiter
  const nombre = a ? a.alertes + a.signalements + a.aide : 0
  const libelle =
    nombre > 0 ? `Notifications : ${nombre} élément${nombre > 1 ? 's' : ''} en attente de décision` : 'Notifications'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={libelle} className="relative">
          <Bell aria-hidden />
          {nombre > 0 && (
            <span
              aria-hidden
              className="chiffres absolute top-1 right-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-niveau-rouge px-1 text-xs leading-none font-bold text-white"
            >
              {nombre > 99 ? '99+' : nombre}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {a && a.alertes > 0 && (
          <DropdownMenuItem asChild>
            <Link to="/alertes">
              <BellRing aria-hidden className="text-niveau-rouge-texte" />
              {a.alertes} alerte{a.alertes > 1 ? 's' : ''} à valider
            </Link>
          </DropdownMenuItem>
        )}
        {a && a.signalements > 0 && (
          <DropdownMenuItem asChild>
            <Link to="/verification">
              <ScanSearch aria-hidden />
              {a.signalements} signalement{a.signalements > 1 ? 's' : ''} à vérifier
            </Link>
          </DropdownMenuItem>
        )}
        {a && a.aide > 0 && (
          <DropdownMenuItem asChild>
            <a href="/operateur/aide">
              <LifeBuoy aria-hidden />
              {a.aide} demande{a.aide > 1 ? 's' : ''} d'aide
            </a>
          </DropdownMenuItem>
        )}
        {nombre === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Rien en attente de décision.</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
