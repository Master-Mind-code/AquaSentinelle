import { Circle, HelpCircle, Octagon, Triangle, type LucideIcon } from 'lucide-react'
import { createPortal } from 'react-dom'
import { formaterDateHeure, formaterDateLongue, formaterDepuis, formaterHeure, formaterNombre } from '@/lib/format'
import { LIBELLE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import type { TableauDeBord } from '../api'
import { TRI_DEFAUT, formaterValeur, libelleSource, niveauGlobal, niveauOuInconnu, niveauRiviere, trierZones } from '../outils'

/**
 * Rapport de situation (SitRep) imprimable, construit côté client à partir des seules données de l'API.
 * Monté dans <body> par un portail ; la feuille @media print ci-dessous masque la console et n'imprime que lui
 * (« Enregistrer en PDF » du navigateur pour un fichier). Couleurs système (CanvasText / Canvas) : noir sur blanc
 * quel que soit le thème, le niveau étant porté par la forme et le texte, pas par la couleur.
 */
const ID = 'sitrep-commandement'

const STYLE_IMPRESSION = `
#${ID} { display: none; }
@media print {
  @page { size: A4; margin: 14mm 12mm; }
  body > *:not(#${ID}) { display: none !important; }
  #${ID} { display: block; color-scheme: light; color: CanvasText; background: Canvas; font-size: 10.5pt; line-height: 1.4; }
  #${ID} h1 { font-size: 16pt; margin: 0 0 2mm; }
  #${ID} h2 { font-size: 11.5pt; margin: 6mm 0 2mm; break-after: avoid; }
  #${ID} table { width: 100%; border-collapse: collapse; }
  #${ID} th, #${ID} td { text-align: left; padding: 1.2mm 2mm 1.2mm 0; border-bottom: 0.5pt solid GrayText; vertical-align: top; }
  #${ID} th { font-weight: 600; }
  #${ID} .num { text-align: right; font-variant-numeric: tabular-nums; }
  #${ID} tr { break-inside: avoid; }
  #${ID} .niv { display: inline-flex; align-items: center; gap: 1.5mm; font-weight: 600; }
  #${ID} .niv svg { width: 3mm; height: 3mm; }
  #${ID} .note { color: GrayText; font-size: 9pt; }
}
`

const FORME: Record<NiveauOuInconnu, LucideIcon> = { rouge: Octagon, orange: Triangle, vert: Circle, inconnu: HelpCircle }

function Niveau({ niveau }: { niveau: NiveauOuInconnu }) {
  const Forme = FORME[niveau]
  return (
    <span className="niv">
      <Forme aria-hidden fill={niveau === 'rouge' ? 'currentColor' : 'none'} />
      {LIBELLE_NIVEAU[niveau]}
    </span>
  )
}

export function SitRep({ donnees, genereLe }: { donnees: TableauDeBord; genereLe: Date }) {
  const t = donnees
  const global = niveauGlobal(t)
  const zones = trierZones(t.zones, TRI_DEFAUT)
  const sansDonnee = t.zones.length - t.repartition.rouge - t.repartition.orange - t.repartition.vert

  return createPortal(
    <div id={ID} aria-hidden>
      <style>{STYLE_IMPRESSION}</style>

      <h1>AquaSentinelle CI · Rapport de situation</h1>
      <p>
        Généré le {formaterDateLongue(genereLe)} à {formaterHeure(genereLe)} (heure d'Abidjan, UTC+0). Dernière collecte :{' '}
        {t.derniere_collecte ? `${formaterDateHeure(t.derniere_collecte)} (${formaterDepuis(t.derniere_collecte, genereLe)})` : 'jamais effectuée'}.
      </p>

      <h2>Synthèse</h2>
      <p>
        Niveau le plus élevé : <Niveau niveau={global} />. Zones suivies : {t.zones.length} — rouge {t.repartition.rouge}, orange{' '}
        {t.repartition.orange}, vert {t.repartition.vert}
        {sansDonnee > 0 && `, sans donnée ${sansDonnee}`}.
      </p>
      <p>
        Alertes en attente de validation : {t.compteurs.alertes}. Signalements à vérifier : {t.compteurs.signalements}. Demandes
        d'aide ouvertes : {t.compteurs.aide}. Crues prévues sous 7 jours : {t.crues_prevues}. Points de contrôle à jour :{' '}
        {t.points_suivis.a_jour} / {t.points_suivis.total}. Capteurs : {Math.max(t.capteurs.actifs - t.capteurs.muets, 0)} en service sur{' '}
        {t.capteurs.total} ({t.capteurs.muets} muet(s), {t.capteurs.en_alerte} en alerte).
      </p>

      {t.alertes_en_attente.length > 0 && (
        <>
          <h2>Alertes en attente de décision</h2>
          <table>
            <thead>
              <tr>
                <th>Zone</th>
                <th>Niveau</th>
                <th>Statut</th>
                <th>Créée</th>
              </tr>
            </thead>
            <tbody>
              {t.alertes_en_attente.map((a) => (
                <tr key={a.id}>
                  <td>{a.zone}</td>
                  <td>
                    <Niveau niveau={a.niveau} />
                  </td>
                  <td>{a.statut === 'escaladee' ? 'Escaladée' : 'En attente'}</td>
                  <td>{formaterDateHeure(a.cree_le)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>Zones</h2>
      <table>
        <thead>
          <tr>
            <th>Zone</th>
            <th>Niveau</th>
            <th className="num">Valeur retenue</th>
            <th>Source</th>
            <th>Dernier calcul</th>
          </tr>
        </thead>
        <tbody>
          {zones.map((z) => (
            <tr key={z.id}>
              <td>
                {z.nom}
                {z.region ? ` (${z.region})` : ''}
              </td>
              <td>
                <Niveau niveau={niveauOuInconnu(z.niveau)} />
              </td>
              <td className="num">{formaterValeur(z.pluie_24h_mm, z.unite)}</td>
              <td>{libelleSource(z.source)}</td>
              <td>{z.calcule_le ? formaterDateHeure(z.calcule_le) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {t.rivieres.length > 0 && (
        <>
          <h2>Rivières (pic de débit prévu sur 7 jours)</h2>
          <table>
            <thead>
              <tr>
                <th>Rivière</th>
                <th>Niveau</th>
                <th className="num">Pic prévu</th>
                <th className="num">Seuil orange</th>
                <th className="num">Seuil rouge</th>
              </tr>
            </thead>
            <tbody>
              {t.rivieres.map((r) => (
                <tr key={`${r.zone_id}-${r.nom}`}>
                  <td>
                    {r.nom} · {r.ville}
                  </td>
                  <td>
                    <Niveau niveau={niveauRiviere(r)} />
                  </td>
                  <td className="num">{r.pic_prevu !== null ? `${formaterNombre(r.pic_prevu)} m³/s` : '—'}</td>
                  <td className="num">{r.seuil_orange !== null ? formaterNombre(r.seuil_orange) : '—'}</td>
                  <td className="num">{r.seuil_rouge !== null ? formaterNombre(r.seuil_rouge) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {t.a_curer.length > 0 && (
        <>
          <h2>Curage prioritaire</h2>
          <table>
            <thead>
              <tr>
                <th>Zone</th>
                <th className="num">Pluie prévue</th>
                <th>Points bouchés</th>
              </tr>
            </thead>
            <tbody>
              {t.a_curer.map((c) => (
                <tr key={c.zone_id}>
                  <td>{c.nom}</td>
                  <td className="num">{formaterNombre(c.prevu_mm)} mm</td>
                  <td>{c.points.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <p className="note">
        Source : console opérateur AquaSentinelle CI (API /api/v1/op/tableau-de-bord). Valeurs retenues par le score : pluie en mm,
        débit GloFAS en m³/s ou hauteur de capteur en cm selon la source. Document de travail, non diffusé au public.
      </p>
    </div>,
    document.body,
  )
}
