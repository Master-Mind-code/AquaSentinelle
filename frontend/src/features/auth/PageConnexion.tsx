import { AlertCircle, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { useTheme } from '@/app/theme'
import { BasculeTheme } from '@/components/layout/BasculeTheme'
import { Logo } from '@/components/layout/Logo'
import { ChargementPlein } from '@/components/partages/ChargementPlein'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'
import { useConnexion, useSession } from './hooks'

const BASE = import.meta.env.BASE_URL

/** N'accepte qu'un chemin interne à la console (pas de redirection ouverte). */
function cheminSuivant(brut: string | null): string {
  if (!brut || !brut.startsWith('/') || brut.startsWith('//') || brut.startsWith('/connexion')) return '/commandement'
  return brut
}

function messageConnexion(erreur: unknown): string {
  if (erreur instanceof ApiError) {
    if (erreur.status === 401 || erreur.status === 400 || erreur.status === 422) return 'Identifiant ou mot de passe incorrect.'
    if (erreur.status === 429) return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'
    return erreur.message
  }
  return 'Connexion impossible pour le moment.'
}

export default function PageConnexion() {
  const { data: session, isPending } = useSession()
  const connexion = useConnexion()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { theme } = useTheme()
  const [voirMotDePasse, setVoirMotDePasse] = useState(false)
  const champIdentifiant = useRef<HTMLInputElement>(null)
  const idErreur = useId()
  const suivant = cheminSuivant(params.get('suivant'))

  if (isPending) return <ChargementPlein libelle="Vérification de la session…" />
  if (session?.connecte) return <Navigate to={suivant} replace />

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const donnees = new FormData(e.currentTarget)
    connexion.mutate(
      {
        identifiant: String(donnees.get('identifiant') ?? '').trim(),
        mot_de_passe: String(donnees.get('mot_de_passe') ?? ''),
      },
      {
        onSuccess: () => navigate(suivant, { replace: true }),
        onError: () => champIdentifiant.current?.focus(),
      },
    )
  }

  const erreur = connexion.isError ? messageConnexion(connexion.error) : null

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Panneau institutionnel (masqué sur mobile) */}
      <aside className="relative hidden overflow-hidden bg-[#0b1120] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <span aria-hidden />

        <div className="relative max-w-lg space-y-6">
          <p className="text-sm font-semibold tracking-wide text-[#9dcaff] uppercase">Console opérateur</p>
          <p className="text-4xl leading-tight font-extrabold tracking-tight">
            Anticiper. Alerter. Protéger.
          </p>
          <p className="text-base text-white/80">
            Surveillance hydrométéorologique et gestion des alertes inondation pour les équipes de l'ONPC, de la
            SODEXAM et du District d'Abidjan.
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Niveaux d'alerte">
            <li>
              <NiveauBadge niveau="vert" variante="plein" libelle="Normal" />
            </li>
            <li>
              <NiveauBadge niveau="orange" variante="plein" libelle="Vigilance" />
            </li>
            <li>
              <NiveauBadge niveau="rouge" variante="plein" libelle="Danger" />
            </li>
          </ul>
        </div>

        <p className="relative text-xs text-white/60">République de Côte d'Ivoire · Accès réservé au personnel habilité</p>
      </aside>

      {/* Formulaire */}
      <main className="flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <span className={theme === 'light' ? 'lg:invisible' : undefined}>
            <Logo />
          </span>
          <BasculeTheme />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {theme === 'light' && (
            <img
              src={`${BASE}logo-complet.png`}
              alt="AquaSentinelle CI : Anticiper, Alerter, Protéger"
              className="mb-8 hidden h-auto w-56 lg:block"
            />
          )}
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-bold">Connexion à la console</h1>
            <p className="text-sm text-muted-foreground">Identifiez-vous avec votre compte opérateur.</p>
          </div>

          {erreur && (
            <div
              id={idErreur}
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-md border border-niveau-rouge/40 bg-niveau-rouge-fond px-3 py-2.5 text-sm text-niveau-rouge-encre"
            >
              <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{erreur}</span>
            </div>
          )}

          <form onSubmit={soumettre} className="space-y-4" aria-describedby={erreur ? idErreur : undefined}>
            <div className="space-y-1.5">
              <Label htmlFor="identifiant">Identifiant</Label>
              <Input
                ref={champIdentifiant}
                id="identifiant"
                name="identifiant"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                aria-invalid={erreur ? true : undefined}
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mot_de_passe">Mot de passe</Label>
              <div className="relative">
                <Input
                  id="mot_de_passe"
                  name="mot_de_passe"
                  type={voirMotDePasse ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  aria-invalid={erreur ? true : undefined}
                  className="h-11 pr-11"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-1 right-1"
                  onClick={() => setVoirMotDePasse((v) => !v)}
                  aria-label={voirMotDePasse ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-pressed={voirMotDePasse}
                >
                  {voirMotDePasse ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </Button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={connexion.isPending}>
              {connexion.isPending ? <Loader2 aria-hidden className="animate-spin" /> : <LockKeyhole aria-hidden />}
              {connexion.isPending ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>

          <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden className="mt-px size-4 shrink-0 text-primary" />
            Accès journalisé. En cas d'oubli du mot de passe, contactez l'administrateur de la plateforme.
          </p>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          <a href="/" className="underline underline-offset-2 hover:text-foreground">
            Retour au portail public
          </a>
        </p>
      </main>
    </div>
  )
}
