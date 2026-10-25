import { BellOff } from 'lucide-react'
import { useState } from 'react'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { PageHeader } from '@/components/partages/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formaterDateHeure } from '@/lib/format'
import type { Niveau } from '@/lib/niveaux'
import type { StatutAlerte } from './api'
import { useCentreAlertes } from './hooks'

type Onglet = 'en_attente' | 'historique'

const LIBELLE_STATUT: Record<StatutAlerte, string> = {
  en_attente: 'En attente',
  escaladee: 'Escaladée',
  envoyee: 'Envoyée',
  rejetee: 'Rejetée',
  annulee: 'Annulée',
}

interface Ligne {
  id: number
  niveau: Niveau
  zone: string
  texte: string
  statut: StatutAlerte
  date: string
}

function TableauSquelette() {
  return (
    <Card className="gap-0 p-0">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-28 sm:block" />
        </div>
      ))}
    </Card>
  )
}

/** Centre d'alertes — SQUELETTE. Reste à faire : détail, explicabilité, valider / rejeter, bilan de diffusion. */
export default function PageAlertes() {
  const [onglet, setOnglet] = useState<Onglet>('en_attente')
  const requete = useCentreAlertes()
  const nbAttente = requete.data?.en_attente.length

  return (
    <>
      <PageHeader
        titre="Centre d'alertes"
        description="Alertes proposées par le calcul de risque : validation humaine avant toute diffusion, puis suivi."
      />

      <Tabs value={onglet} onValueChange={(v) => setOnglet(v as Onglet)}>
        <TabsList aria-label="Filtrer les alertes">
          <TabsTrigger value="en_attente">
            En attente
            {nbAttente ? (
              <Badge variant="secondary" className="chiffres ml-1">
                {nbAttente}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="historique">Historique</TabsTrigger>
        </TabsList>
      </Tabs>

      <EtatsRequete
        requete={requete}
        titreErreur="Alertes indisponibles"
        squelette={<TableauSquelette />}
        estVide={(c) => (onglet === 'en_attente' ? c.en_attente : c.historique).length === 0}
        vide={
          <EtatVide
            icone={BellOff}
            titre={onglet === 'en_attente' ? 'Aucune alerte en attente' : 'Aucune alerte dans l’historique'}
            description={
              onglet === 'en_attente'
                ? 'Les alertes proposées par le calcul de risque apparaîtront ici automatiquement.'
                : "L'historique se remplira au fil des décisions."
            }
          />
        }
      >
        {(c) => {
          const lignes: Ligne[] =
            onglet === 'en_attente'
              ? c.en_attente.map((a) => ({ ...a, date: a.cree_le }))
              : c.historique.map((a) => ({ ...a, date: a.envoyee_le ?? a.cree_le }))
          return (
            <Card className="gap-0 p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-surface-2/60">
                    <TableHead>Niveau</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead className="hidden md:table-cell">Message</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lignes.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <NiveauBadge niveau={a.niveau} taille="sm" />
                      </TableCell>
                      <TableCell className="font-medium">{a.zone}</TableCell>
                      <TableCell className="hidden max-w-md truncate text-muted-foreground md:table-cell">{a.texte}</TableCell>
                      <TableCell>{LIBELLE_STATUT[a.statut]}</TableCell>
                      <TableCell className="chiffres text-right">{formaterDateHeure(a.date)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )
        }}
      </EtatsRequete>
    </>
  )
}
