import { LogOut, Moon, Sun } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useTheme } from '@/app/theme'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { RoleOperateur } from '@/features/auth/api'
import { useDeconnexion, useSession } from '@/features/auth/hooks'

const LIBELLE_ROLE: Record<RoleOperateur, string> = {
  operateur: 'Opérateur',
  admin: 'Administrateur',
}

function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]?.toUpperCase())
    .join('')
}

export function MenuProfil() {
  const { data: session } = useSession()
  const deconnexion = useDeconnexion()
  const navigate = useNavigate()
  const { theme, basculer } = useTheme()
  const operateur = session?.operateur
  if (!operateur) return null

  const seDeconnecter = () =>
    deconnexion.mutate(undefined, {
      onSettled: () => {
        toast.success('Vous êtes déconnecté.')
        navigate('/connexion', { replace: true })
      },
    })

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 px-1.5 sm:px-2" aria-label={`Profil : ${operateur.nom}`}>
          <span className="hidden flex-col items-end leading-tight sm:flex">
            <span className="text-[0.8125rem] font-semibold text-foreground">{operateur.nom}</span>
            <span className="text-xs text-muted-foreground">
              {LIBELLE_ROLE[operateur.role] ?? operateur.role}
            </span>
          </span>
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
              {initiales(operateur.nom)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col">
          <span className="font-semibold text-foreground">{operateur.nom}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {operateur.identifiant} · {LIBELLE_ROLE[operateur.role] ?? operateur.role}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={basculer}>
          {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
          {theme === 'dark' ? 'Thème clair' : 'Thème sombre'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={seDeconnecter} disabled={deconnexion.isPending}>
          <LogOut aria-hidden />
          Se déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
