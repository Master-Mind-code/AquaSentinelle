import { ArrowRight, ExternalLink, MapPinOff, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { formaterDateHeure, formaterDepuis, formaterJourIso, formaterNombre } from '@/lib/format'
import { LIBELLE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import { cn } from '@/lib/utils'
import { libelleSource } from '@/lib/sources'
import type {
  Capteur,
  Carte,
  DemandeAide,
  HistoriqueInondations,
  LieuSur,
  PointControle,
  Riviere,
  SignalementCarte,
  Zone,
} from './api'
import {
  LIBELLE_ETAT_POINT,
  LIBELLE_STATUT_AIDE,
  LIBELLE_STATUT_SIGNALEMENT,
  NIVEAU_ETAT_POINT,
  etatPoint,
  idRiviere,
  libelleTypeLieu,
  niveauCapteur,
  niveauZone,
  valeurZone,
  type Selection,
} from './modele'

/* ------------------------------------------------------------------ */
/* Briques                                                             */
/* ------------------------------------------------------------------ */

/** Une ligne libellé / valeur. Valeur absente : tiret gris, jamais une case vide. */
function Ligne({ libelle, children }: { libelle: string; children: ReactNode }) {
  const vide = children === null || children === undefined || children === ''
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-sm text-muted-foreground">{libelle}</dt>
      <dd className={cn('chiffres min-w-0 text-right text-sm break-words', vide ? 'text-muted-foreground' : 'text-foreground')}>
        {vide ? '—' : children}
      </dd>
    </div>
  )
}

function Fiche({ children }: { children: ReactNode }) {
  return <dl className="divide-y">{children}</dl>
}

/** Date lisible, avec l'ancienneté en clair (« il y a 2 heures »). */
function Quand({ iso }: { iso: string | null }) {
  if (!iso) return null
  return (
    <time dateTime={iso} title={formaterDateHeure(iso)}>
      {formaterDateHeure(iso)} <span className="text-muted-foreground">({formaterDepuis(iso)})</span>
    </time>
  )
}

function Photo({ src, alt }: { src: string | null; alt: string }) {
  if (!src) return null
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      width={640}
      height={360}
      className="aspect-video w-full rounded-md border bg-surface-2 object-cover"
    />
  )
}

function Texte({ children }: { children: string | null | undefined }) {
  if (!children) return null
  return <p className="text-sm text-foreground">{children}</p>
}

function Demo() {
  return (
    <span className="rounded-sm border bg-surface-2 px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
      Donnée de démonstration
    </span>
  )
}

/** Lien vers l'écran qui traite l'objet. */
function Action({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" className="h-10 w-full justify-between">
      <Link to={to}>
        {children}
        <ArrowRight aria-hidden />
      </Link>
    </Button>
  )
}

const COULEUR_TEXTE_NIVEAU: Record<NiveauOuInconnu, string> = {
  vert: 'text-foreground',
  orange: 'text-niveau-orange-texte',
  rouge: 'text-niveau-rouge-texte',
  inconnu: 'text-muted-foreground',
}

/* ------------------------------------------------------------------ */
/* Contenus par type                                                   */
/* ------------------------------------------------------------------ */

interface Contenu {
  categorie: string
  titre: string
  corps: ReactNode
}

function contenuZone(z: Zone, carte: Carte): Contenu {
  const niveau = niveauZone(z)
  const ecart = z.niveau_calcule !== null && z.niveau_annonce !== null && z.niveau_calcule !== z.niveau_annonce
  const points = carte.points.filter((p) => p.zone_id === z.id)
  const bouches = points.filter((p) => etatPoint(p) === 'bouche').length
  const signalements = carte.signalements.filter((s) => s.zone === z.nom).length
  const aide = carte.demandes_aide.filter((d) => d.zone === z.nom).length
  const valeur = valeurZone(z)
  return {
    categorie: 'Zone surveillée',
    titre: z.nom,
    corps: (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={niveau} variante="plein" />
          {valeur && <span className={cn('chiffres text-sm font-semibold', COULEUR_TEXTE_NIVEAU[niveau])}>{valeur}</span>}
        </div>
        {ecart && (
          <p className="rounded-md border border-niveau-rouge/40 bg-niveau-rouge-fond px-3 py-2 text-sm text-niveau-rouge-encre">
            Niveau calculé {LIBELLE_NIVEAU[z.niveau_calcule ?? 'vert'].toLowerCase()}, niveau annoncé{' '}
            {LIBELLE_NIVEAU[z.niveau_annonce ?? 'vert'].toLowerCase()} : décision à prendre dans le Centre d'alertes.
          </p>
        )}
        <Fiche>
          <Ligne libelle="Région">{z.region}</Ligne>
          <Ligne libelle="Type">{z.type === 'fluviale' ? 'Fluviale (crue de rivière)' : z.type === 'urbaine' ? 'Urbaine (pluie)' : z.type}</Ligne>
          <Ligne libelle="Niveau annoncé">{z.niveau_annonce ? LIBELLE_NIVEAU[z.niveau_annonce] : null}</Ligne>
          <Ligne libelle="Niveau calculé">{z.niveau_calcule ? LIBELLE_NIVEAU[z.niveau_calcule] : null}</Ligne>
          <Ligne libelle="Source du calcul">{z.source ? libelleSource(z.source) : null}</Ligne>
          <Ligne libelle="Calculé le">
            <Quand iso={z.calcule_le} />
          </Ligne>
        </Fiche>
        <Fiche>
          <Ligne libelle="Caniveaux suivis">{`${points.length}, dont ${bouches} bouché${bouches > 1 ? 's' : ''}`}</Ligne>
          <Ligne libelle="Signalements en cours">{String(signalements)}</Ligne>
          <Ligne libelle="Demandes d'aide ouvertes">{String(aide)}</Ligne>
        </Fiche>
        <HistoriqueZone historique={carte.historique[z.id]} />
        <Action to={`/alertes?zone=${encodeURIComponent(z.id)}`}>Alertes de {z.nom}</Action>
      </>
    ),
  }
}

/** Inondations documentées de la zone (archives : data/events*.csv), les plus récentes d'abord. */
function HistoriqueZone({ historique: h }: { historique: HistoriqueInondations | undefined }) {
  return (
    <section aria-labelledby="titre-historique-zone" className="space-y-2">
      <h3 id="titre-historique-zone" className="text-sm font-semibold text-foreground">
        Inondations documentées
      </h3>
      {!h || h.nombre === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune inondation documentée pour cette zone dans les archives.</p>
      ) : (
        <>
          <p className="chiffres text-sm text-muted-foreground">
            <strong className="font-semibold text-foreground">{formaterNombre(h.nombre)}</strong> épisode{h.nombre > 1 ? 's' : ''}, le
            dernier le {formaterJourIso(h.derniere)}
          </p>
          <ol className="space-y-1.5">
            {h.liste.toReversed().map((e) => (
              <li key={`${e.date}-${e.note}`} className="grid grid-cols-[5.5rem_1fr] gap-2 text-sm">
                <time dateTime={e.date} className="chiffres text-muted-foreground">
                  {formaterJourIso(e.date)}
                </time>
                <span className="min-w-0 break-words text-foreground">{e.note}</span>
              </li>
            ))}
          </ol>
          {h.nombre > h.liste.length && (
            <p className="text-xs text-muted-foreground">Les {h.liste.length} plus récents sont affichés.</p>
          )}
        </>
      )}
    </section>
  )
}

function contenuPoint(p: PointControle): Contenu {
  const etat = etatPoint(p)
  return {
    categorie: 'Point de contrôle',
    titre: p.point_id,
    corps: (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={NIVEAU_ETAT_POINT[etat]} libelle={LIBELLE_ETAT_POINT[etat]} />
          {p.demo && <Demo />}
        </div>
        <Photo src={p.photo} alt={`Dernière photo validée du point ${p.point_id}`} />
        <Texte>{p.description}</Texte>
        <Fiche>
          <Ligne libelle="État relevé">{p.classe ? LIBELLE_ETAT_POINT[p.classe] : null}</Ligne>
          <Ligne libelle="Dernière observation validée">{p.recu_le ? <Quand iso={p.recu_le} /> : 'Jamais'}</Ligne>
          {p.perime && p.classe && <Ligne libelle="Fraîcheur">Observation périmée</Ligne>}
        </Fiche>
        <Action to={`/verification?point=${encodeURIComponent(p.point_id)}`}>Photos à vérifier</Action>
        <Button asChild variant="ghost" className="h-10 w-full justify-between">
          <a href={`/r/${encodeURIComponent(p.point_id)}`} target="_blank" rel="noopener noreferrer">
            Formulaire du relais
            <ExternalLink aria-hidden />
            <span className="sr-only"> (nouvel onglet)</span>
          </a>
        </Button>
      </>
    ),
  }
}

function contenuCapteur(c: Capteur): Contenu {
  const niveau = niveauCapteur(c)
  return {
    categorie: c.simule ? 'Capteur de hauteur d’eau (simulé)' : 'Capteur de hauteur d’eau',
    titre: c.nom,
    corps: (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={niveau} />
          {c.muet && <span className="text-sm font-semibold text-niveau-orange-texte">Muet depuis plus d'une heure</span>}
        </div>
        <Fiche>
          <Ligne libelle="Hauteur mesurée">{c.niveau_cm !== null ? `${formaterNombre(c.niveau_cm)}\u00a0cm` : null}</Ligne>
          <Ligne libelle="Seuil orange">{`${formaterNombre(c.seuil_orange_cm)}\u00a0cm`}</Ligne>
          <Ligne libelle="Seuil rouge">{`${formaterNombre(c.seuil_rouge_cm)}\u00a0cm`}</Ligne>
          <Ligne libelle="Mesure du">
            <Quand iso={c.mesure_le} />
          </Ligne>
          <Ligne libelle="Dernier signal">
            <Quand iso={c.dernier_signal} />
          </Ligne>
          <Ligne libelle="Batterie">{c.batterie_v !== null ? `${formaterNombre(c.batterie_v)}\u00a0V` : null}</Ligne>
          <Ligne libelle="Zone">{c.zone}</Ligne>
          <Ligne libelle="Identifiant">{c.id}</Ligne>
        </Fiche>
        <Action to={`/alertes?zone=${encodeURIComponent(c.zone_id)}`}>Alertes de {c.zone}</Action>
      </>
    ),
  }
}

function contenuRiviere(r: Riviere): Contenu {
  const niveau = r.niveau
  const calibree = r.seuil_orange !== null
  return {
    categorie: 'Station de rivière',
    titre: `${r.nom} à ${r.ville}`,
    corps: (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={niveau} libelle={r.en_crue ? 'Crue prévue' : undefined} />
        </div>
        <Fiche>
          <Ligne libelle="Pic prévu sur 7 jours">{r.pic_prevu !== null ? `${formaterNombre(r.pic_prevu)}\u00a0m³/s` : null}</Ligne>
          <Ligne libelle="Jour du pic">{r.pic_prevu !== null && r.jour_pic ? formaterJourIso(r.jour_pic) : null}</Ligne>
          <Ligne libelle="Crue annuelle (orange)">{r.seuil_orange !== null ? `${formaterNombre(r.seuil_orange)}\u00a0m³/s` : null}</Ligne>
          <Ligne libelle="Crue de 5 ans (rouge)">{r.seuil_rouge !== null ? `${formaterNombre(r.seuil_rouge)}\u00a0m³/s` : null}</Ligne>
        </Fiche>
        {!calibree && <p className="text-sm text-muted-foreground">Seuils non calibrés : le niveau ne peut pas être évalué.</p>}
        <Action to={`/alertes?zone=${encodeURIComponent(r.zone_id)}`}>Alertes de {r.ville}</Action>
      </>
    ),
  }
}

function contenuLieu(l: LieuSur): Contenu {
  return {
    categorie: 'Lieu sûr',
    titre: l.nom,
    corps: (
      <>
        {l.demo && <Demo />}
        <Texte>{l.description}</Texte>
        <Fiche>
          <Ligne libelle="Type">{libelleTypeLieu(l.type)}</Ligne>
          <Ligne libelle="Capacité">{l.capacite !== null ? `Environ ${formaterNombre(l.capacite)}\u00a0personnes` : null}</Ligne>
          <Ligne libelle="Zone">{l.zone}</Ligne>
        </Fiche>
      </>
    ),
  }
}

function contenuSignalement(s: SignalementCarte): Contenu {
  return {
    categorie: 'Signalement citoyen',
    titre: s.libelle,
    corps: (
      <>
        <p className={cn('text-sm font-semibold', s.statut === 'a_valider' ? 'text-niveau-orange-texte' : 'text-foreground')}>
          {LIBELLE_STATUT_SIGNALEMENT[s.statut]}
        </p>
        <Photo src={s.photo} alt={`Photo jointe au signalement : ${s.libelle}`} />
        <Texte>{s.description}</Texte>
        <Fiche>
          <Ligne libelle="Zone">{s.zone}</Ligne>
          <Ligne libelle="Reçu le">
            <Quand iso={s.recu_le} />
          </Ligne>
          <Ligne libelle="Expire le">
            <Quand iso={s.expire_le} />
          </Ligne>
        </Fiche>
        {s.statut === 'a_valider' && <Action to={`/verification?signalement=${s.id}`}>Vérifier ce signalement</Action>}
      </>
    ),
  }
}

function contenuAide(d: DemandeAide): Contenu {
  return {
    categorie: "Demande d'aide",
    titre: d.libelle,
    corps: (
      <>
        <p className={cn('text-sm font-semibold', d.statut === 'recue' ? 'text-niveau-rouge-texte' : 'text-foreground')}>
          {LIBELLE_STATUT_AIDE[d.statut]}
        </p>
        <Texte>{d.description}</Texte>
        <Fiche>
          <Ligne libelle="Personnes">{d.nb_personnes !== null ? String(d.nb_personnes) : null}</Ligne>
          <Ligne libelle="Lieu indiqué">{d.lieu_texte}</Ligne>
          <Ligne libelle="Précision de la position">{d.precision_m !== null ? `±\u00a0${formaterNombre(d.precision_m)}\u00a0m` : null}</Ligne>
          <Ligne libelle="Zone">{d.zone}</Ligne>
          <Ligne libelle="Reçue le">
            <Quand iso={d.recu_le} />
          </Ligne>
          <Ligne libelle="Mise à jour">
            <Quand iso={d.maj_le} />
          </Ligne>
          <Ligne libelle="Suivie par">{d.traite_par}</Ligne>
          <Ligne libelle="Note">{d.note}</Ligne>
        </Fiche>
      </>
    ),
  }
}

/** Retrouve l'objet sélectionné dans les données courantes : un rafraîchissement met le détail à jour. */
function contenu(selection: Selection, carte: Carte): Contenu | null {
  switch (selection.type) {
    case 'zone': {
      const z = carte.zones.find((o) => o.id === selection.id)
      return z ? contenuZone(z, carte) : null
    }
    case 'point': {
      const p = carte.points.find((o) => o.point_id === selection.id)
      return p ? contenuPoint(p) : null
    }
    case 'capteur': {
      const c = carte.capteurs.find((o) => o.id === selection.id)
      return c ? contenuCapteur(c) : null
    }
    case 'riviere': {
      const r = carte.rivieres.find((o) => idRiviere(o) === selection.id)
      return r ? contenuRiviere(r) : null
    }
    case 'lieu': {
      const l = carte.lieux.find((o) => o.id === selection.id)
      return l ? contenuLieu(l) : null
    }
    case 'signalement': {
      const s = carte.signalements.find((o) => o.id === selection.id)
      return s ? contenuSignalement(s) : null
    }
    case 'aide': {
      const d = carte.demandes_aide.find((o) => o.id === selection.id)
      return d ? contenuAide(d) : null
    }
  }
}

/* ------------------------------------------------------------------ */
/* Panneau                                                             */
/* ------------------------------------------------------------------ */

interface PropsPanneauDetail {
  selection: Selection
  carte: Carte
  onFermer: () => void
  className?: string
}

/**
 * Détail de l'objet choisi, posé sur la carte. Le focus passe sur son titre à chaque nouvelle sélection
 * (annoncé par les lecteurs d'écran) ; Échap ou le bouton Fermer le referment.
 */
export function PanneauDetail({ selection, carte, onFermer, className }: PropsPanneauDetail) {
  const titreRef = useRef<HTMLHeadingElement>(null)
  const c = contenu(selection, carte)
  const cle = `${selection.type}:${selection.id}`

  useEffect(() => {
    titreRef.current?.focus({ preventScroll: true })
  }, [cle])

  return (
    <section
      aria-labelledby="detail-carte-titre"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onFermer()
        }
      }}
      className={cn('flex flex-col overflow-hidden rounded-lg border bg-card shadow-niveau-3', className)}
    >
      <header className="flex items-start justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{c?.categorie ?? 'Objet'}</p>
          <h2
            id="detail-carte-titre"
            ref={titreRef}
            tabIndex={-1}
            className="text-base font-semibold break-words text-foreground outline-none focus-visible:outline-2"
          >
            {c?.titre ?? 'Objet introuvable'}
          </h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onFermer} aria-label="Fermer le détail" className="-mr-1.5 shrink-0">
          <X aria-hidden />
        </Button>
      </header>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3">
        {c ? (
          c.corps
        ) : (
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <MapPinOff aria-hidden className="mt-0.5 size-4 shrink-0" />
            <p>Cet objet n'est plus sur la carte : il a été traité, a expiré ou n'appartient plus aux couches actives.</p>
          </div>
        )}
      </div>
    </section>
  )
}
