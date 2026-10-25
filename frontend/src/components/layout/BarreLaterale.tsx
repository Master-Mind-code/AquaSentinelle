import { Phone } from 'lucide-react'
import { NavLink } from 'react-router'
import { NAVIGATION_PRINCIPALE, NAVIGATION_SECONDAIRE, type EntreeNavigation } from '@/app/navigation'
import { cn } from '@/lib/utils'

const URGENCES = [
  { service: 'Pompiers', numero: '180' },
  { service: 'SAMU', numero: '185' },
  { service: 'Police', numero: '170' },
]

function Lien({ entree, onNavigate }: { entree: EntreeNavigation; onNavigate?: () => void }) {
  const Icone = entree.icone
  return (
    <li>
      <NavLink
        to={entree.chemin}
        onClick={onNavigate}
        title={entree.description}
        className={({ isActive }) =>
          cn(
            'group flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150',
            isActive
              ? 'bg-primary text-primary-foreground shadow-niveau-1'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          )
        }
      >
        <Icone aria-hidden className="size-[1.125rem] shrink-0" />
        <span className="truncate">{entree.libelle}</span>
      </NavLink>
    </li>
  )
}

function Section({ titre, entrees, onNavigate }: { titre: string; entrees: EntreeNavigation[]; onNavigate?: () => void }) {
  const id = `nav-${titre.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <div className="space-y-1">
      <h2 id={id} className="px-3 pb-1 text-label font-bold tracking-wide text-muted-foreground uppercase">
        {titre}
      </h2>
      <ul aria-labelledby={id} className="space-y-0.5">
        {entrees.map((e) => (
          <Lien key={e.chemin} entree={e} onNavigate={onNavigate} />
        ))}
      </ul>
    </div>
  )
}

/**
 * Contenu de la barre latérale, partagé entre la colonne fixe (≥ lg) et le tiroir mobile (Sheet).
 * `onNavigate` ferme le tiroir après un choix.
 */
export function BarreLaterale({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-3 py-4">
      <div className="rounded-lg border bg-primary-soft px-3 py-2.5">
        <p className="text-label font-bold tracking-wide text-primary-soft-foreground uppercase">Tutelle institutionnelle</p>
        <p className="mt-0.5 text-xs text-primary-soft-foreground/90">ONPC · SODEXAM · District d'Abidjan</p>
      </div>

      <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-5">
        <Section titre="Opérations" entrees={NAVIGATION_PRINCIPALE} onNavigate={onNavigate} />
        <Section titre="Suivi et administration" entrees={NAVIGATION_SECONDAIRE} onNavigate={onNavigate} />
      </nav>

      <div className="rounded-lg border border-niveau-rouge/30 bg-niveau-rouge-fond px-3 py-2.5 text-niveau-rouge-encre">
        <p className="flex items-center gap-1.5 text-label font-bold tracking-wide uppercase">
          <Phone aria-hidden className="size-3.5" />
          Lignes d'urgence
        </p>
        <ul className="chiffres mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.8125rem] font-semibold">
          {URGENCES.map((u) => (
            <li key={u.numero} className="whitespace-nowrap">
              <a className="rounded-sm underline-offset-2 hover:underline" href={`tel:${u.numero}`}>
                {u.service} {u.numero}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
