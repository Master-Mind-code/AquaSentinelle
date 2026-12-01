import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/app/theme'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** Bascule clair / sombre ; le choix est mémorisé et partagé avec le portail. */
export function BasculeTheme() {
  const { theme, basculer } = useTheme()
  const libelle = theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" onClick={basculer} aria-label={libelle}>
          {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{libelle}</TooltipContent>
    </Tooltip>
  )
}
