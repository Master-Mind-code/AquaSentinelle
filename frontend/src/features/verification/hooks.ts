import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError, messageErreur } from '@/lib/api'
import { envoyerDecision, lireEtatIA, lireFileVerification, type Decision, type FileVerification } from './api'
import { libelleDecision } from './libelles'

export const clesVerification = {
  tout: ['verification'] as const,
  file: () => [...clesVerification.tout, 'file'] as const,
  etatIA: () => [...clesVerification.tout, 'etat-ia'] as const,
}

/**
 * Caches d'autres écrans touchés par une décision (compteurs de la coquille, signalements validés sur la carte).
 * Clés recopiées de features/commandement et features/cartographie (préfixes) : à garder alignées.
 */
const CLES_LIEES = [['tableau-de-bord'], ['cartographie'], ['compteurs']] as const

const CLE_MUTATION = [...clesVerification.tout, 'decision'] as const

export function useFileVerification() {
  return useQuery({
    queryKey: clesVerification.file(),
    queryFn: ({ signal }) => lireFileVerification(signal),
    refetchInterval: 60_000,
  })
}

/**
 * Disponibilité des modèles. Lue à l'ouverture de l'écran seulement (jusqu'à ~4 s si Ollama ne répond pas) ;
 * l'opérateur peut la relancer à la main.
 */
export function useEtatIA() {
  return useQuery({
    queryKey: clesVerification.etatIA(),
    queryFn: ({ signal }) => lireEtatIA(signal),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

const CHAMP: Record<Decision['type'], 'observations' | 'signalements' | 'releves'> = {
  observation: 'observations',
  signalement: 'signalements',
  releve: 'releves',
}

function retirer(f: FileVerification, d: Decision): FileVerification {
  const champ = CHAMP[d.type]
  return { ...f, [champ]: (f[champ] as { id: number }[]).filter((e) => e.id !== d.id) }
}

/**
 * Décision de l'opérateur, optimiste : l'élément quitte la file tout de suite (l'écran passe au suivant),
 * il revient si le serveur refuse. Les caches liés sont invalidés quand plus aucune décision n'est en vol.
 */
export function useDecision() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: CLE_MUTATION,
    mutationFn: (d: Decision & { libelle: string }) => envoyerDecision(d),
    onMutate: async (d) => {
      await client.cancelQueries({ queryKey: clesVerification.file() })
      const avant = client.getQueryData<FileVerification>(clesVerification.file())
      if (avant) client.setQueryData(clesVerification.file(), retirer(avant, d))
      return { avant }
    },
    onSuccess: (_r, d) => {
      toast.success(`${d.libelle} : ${libelleDecision(d)}.`)
    },
    onError: (erreur, d, contexte) => {
      // 404 : déjà traité ailleurs (autre opérateur) — on ne le remet pas dans la file.
      if (erreur instanceof ApiError && erreur.status === 404) {
        toast.info(`${d.libelle} : déjà traité ou supprimé. La file est rechargée.`)
        return
      }
      if (contexte?.avant) {
        client.setQueryData<FileVerification>(clesVerification.file(), (courant) => {
          if (!courant) return contexte.avant
          const champ = CHAMP[d.type]
          type Element = { id: number; recu_le: string }
          const original = (contexte.avant![champ] as Element[]).find((e) => e.id === d.id)
          const liste = courant[champ] as Element[]
          if (!original || liste.some((e) => e.id === d.id)) return courant
          // Même ordre que le serveur (plus ancien d'abord) : l'élément reprend sa place.
          const remise = [...liste, original].sort((a, b) => a.recu_le.localeCompare(b.recu_le))
          return { ...courant, [champ]: remise }
        })
      }
      toast.error(`${d.libelle} : décision non enregistrée. ${messageErreur(erreur)}`)
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey: CLE_MUTATION }) > 1) return
      void client.invalidateQueries({ queryKey: clesVerification.file() })
      for (const cle of CLES_LIEES) void client.invalidateQueries({ queryKey: cle })
    },
  })
}
