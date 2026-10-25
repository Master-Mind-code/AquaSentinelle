import { Menu } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { TOUTE_LA_NAVIGATION } from '@/app/navigation'
import { ChargementPlein } from '@/components/partages/ChargementPlein'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { BandeauVigilance } from './BandeauVigilance'
import { BarreLaterale } from './BarreLaterale'
import { BasculeTheme } from './BasculeTheme'
import { EtatCapteurs } from './EtatCapteurs'
import { Logo } from './Logo'
import { MenuProfil } from './MenuProfil'
import { Notifications } from './Notifications'

/**
 * Coquille de la console (maquette Stitch « centre_de_commandement ») :
 * en-tête collant en verre, barre latérale fixe ≥ 1024 px, tiroir (Sheet) en dessous,
 * bandeau de vigilance au-dessus de chaque écran.
 */
export function AppShell() {
  const [tiroirOuvert, setTiroirOuvert] = useState(false)
  const { pathname } = useLocation()

  // Titre d'onglet par écran (WCAG 2.4.2).
  useEffect(() => {
    const entree = TOUTE_LA_NAVIGATION.find((e) => pathname.startsWith(e.chemin))
    document.title = entree ? `${entree.libelle} · AquaSentinelle CI` : 'Console opérateur · AquaSentinelle CI'
  }, [pathname])

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#contenu"
        className="sr-only z-[60] rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Aller au contenu
      </a>

      <header className="verre sticky top-0 z-40 h-(--hauteur-entete) border-b shadow-niveau-1">
        <div className="flex h-full items-center gap-3 px-3 sm:px-4 lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Ouvrir le menu de navigation"
            aria-expanded={tiroirOuvert}
            aria-controls="tiroir-navigation"
            onClick={() => setTiroirOuvert(true)}
          >
            <Menu aria-hidden />
          </Button>
          <Link to="/commandement" className="min-w-0 rounded-md" aria-label="AquaSentinelle CI, retour au centre de commandement">
            <Logo />
          </Link>
          <span className="hidden rounded-sm border bg-surface-2 px-1.5 py-0.5 text-xs font-bold text-muted-foreground md:inline">
            Console ONPC
          </span>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <EtatCapteurs />
            <Notifications />
            <BasculeTheme />
            <MenuProfil />
          </div>
        </div>
      </header>

      <aside
        aria-label="Barre latérale"
        className="fixed top-(--hauteur-entete) bottom-0 left-0 z-30 hidden w-(--largeur-laterale) border-r bg-sidebar lg:block"
      >
        <BarreLaterale />
      </aside>

      <Sheet open={tiroirOuvert} onOpenChange={setTiroirOuvert}>
        <SheetContent id="tiroir-navigation" side="left" className="w-[min(20rem,88vw)] gap-0 bg-sidebar p-0">
          <SheetHeader className="border-b">
            <SheetTitle asChild>
              <div>
                <Logo />
              </div>
            </SheetTitle>
            <SheetDescription className="sr-only">Navigation de la console opérateur</SheetDescription>
          </SheetHeader>
          <BarreLaterale onNavigate={() => setTiroirOuvert(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-(--largeur-laterale)">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-3 py-4 sm:px-4 lg:px-6 lg:py-6">
          <BandeauVigilance />
          <main id="contenu" tabIndex={-1} className="flex flex-col gap-6 outline-none">
            <Suspense fallback={<ChargementPlein />}>
              <Outlet />
            </Suspense>
          </main>
          <footer className="mt-4 flex flex-col gap-1 border-t pt-4 text-xs text-muted-foreground sm:flex-row sm:justify-between">
            <span>République de Côte d'Ivoire · ONPC · SODEXAM</span>
            <span>AquaSentinelle CI · Anticiper · Alerter · Protéger</span>
          </footer>
        </div>
      </div>
    </div>
  )
}
