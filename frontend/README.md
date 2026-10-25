# Console opérateur AquaSentinelle CI (`frontend/`)

SPA React + Vite + TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, React Router, React-Leaflet (décision DEC-18).
Servie par FastAPI sous **`/console`** ; l'API est sous **`/api/v1/op/...`** (contrat : `docs/06-CONCEPTION/API_CONSOLE.md`).

## Commandes

```bash
npm install          # Node ≥ 20.19 (testé sous Node 24 / npm 11)
npm run dev          # http://localhost:5173/console/ ; /api relayé vers http://localhost:8000
npm run build        # tsc -b puis vite build → dist/
npm run lint         # ESLint (typescript-eslint, react-hooks, react-refresh)
npm run typecheck    # TypeScript seul
npm run preview      # sert dist/ localement
```

- **Sans l'API** : créez `frontend/.env.local` avec `VITE_SESSION_DEMO=1` pour une session fictive (dev uniquement,
  ignorée en build). Les écrans affichent alors leur état d'erreur tant que l'API ne répond pas : c'est attendu.
- **Chemin contenant `#`** (ex. `…\#CSIA3\…`) : Vite ne sait pas construire un tel projet. `dev`, `build` et `preview`
  passent donc par `scripts/sans-diese.mjs`, qui s'exécute depuis un lecteur `subst` temporaire sous Windows
  (transparent ailleurs). Si un lecteur reste monté après un arrêt brutal : `subst` pour le voir, `subst P: /D` pour le
  libérer. Après une modification de `.env*` ou `vite.config.ts`, relancez `npm run dev` (le redémarrage automatique
  de Vite repasse par le chemin avec `#`).

## Architecture

```
src/
  app/            providers (thème, TanStack Query, infobulles, toasts), router, navigation, query-client
  components/
    ui/           composants shadcn/ui (générés : npx shadcn@latest add <nom>), adaptés aux jetons
    layout/       coquille : AppShell, en-tête, barre latérale, bandeau de vigilance, horloge, profil…
    partages/     NiveauBadge, KpiCard, PageHeader, EtatVide, EtatErreur, EtatsRequete, ChargementPlein
    carte/        CarteBase (React-Leaflet centrée sur Abidjan), MarqueursZones, constantes
  features/<ecran>/
    api.ts        types + fonctions d'appel (api.get/post…) — jamais de fetch direct
    hooks.ts      hooks TanStack Query (useQuery / useMutation) et clés de cache
    Page<Ecran>.tsx   écran routé (export default, chargé à la demande)
  hooks/          hooks transverses (useMaintenant)
  lib/            api.ts (client HTTP), niveaux.ts, format.ts (fuseau Africa/Abidjan), utils.ts (cn)
  pages/          pages transverses (écrans à venir, 404)
```

Écrans : `/connexion`, puis (protégés) `/commandement`, `/cartographie`, `/alertes`, `/verification`,
et `/pluviometrie`, `/rapports`, `/parametres` (« en préparation »).

## Conventions

- **Code en français** (noms de composants, hooks, variables), comme le reste du dépôt. Composants en PascalCase
  (`PageAlertes`, `KpiCard`), hooks `useXxx`, un composant exporté par fichier.
- **Données** : un écran = un dossier `src/features/<ecran>/` (`api.ts` + `hooks.ts`). Clés de cache sous forme
  d'usine (`clesAlertes.liste(filtre)`), invalidées après chaque mutation.
- **Quatre états** pour chaque écran : chargement (Skeleton à la forme du contenu), erreur (`EtatErreur` + Réessayer),
  vide (`EtatVide` qui dit quoi faire), contenu. `EtatsRequete` fait l'aiguillage.
- **API** (`src/lib/api.ts`) : `credentials: 'include'`, en-tête `X-CSRF-Token` sur POST/PUT/PATCH/DELETE (jeton
  `csrf` reçu par `GET /session`, relu et rejoué une fois sur un 403 CSRF), délai max 20 s, erreurs typées `ApiError`
  (message lisible, `detail` FastAPI). Un 401 vide le cache et renvoie vers `/connexion?suivant=…`.
- **Contrat** : `docs/06-CONCEPTION/API_CONSOLE.md`, schéma exact sur `/api/docs`. Les types de `features/*/api.ts`
  recopient les modèles Pydantic de `app/routes_api_op.py` : les tenir alignés (ou générer avec `openapi-typescript`).
- `GET /tableau-de-bord` alimente à la fois l'écran Centre de commandement et la coquille (bandeau de vigilance,
  état des capteurs, cloche) via la même clé de cache : une seule requête par minute.
- **Accessibilité** : focus toujours visible, cibles ≥ 36 px (44 px sur les formulaires), un `h1` par écran, icônes
  `aria-hidden` ou boutons avec `aria-label`, niveau d'alerte jamais porté par la seule couleur (forme + texte),
  `prefers-reduced-motion` et `prefers-reduced-transparency` respectés.
- Pas de couleur en dur dans les écrans : utiliser les classes issues des jetons (`bg-card`, `text-muted-foreground`,
  `bg-niveau-rouge-fond`…). Icônes : `lucide-react` uniquement, jamais d'émoji.

## Jetons de conception (`src/index.css`)

Tailwind v4 : pas de `tailwind.config.js`, les jetons sont des variables CSS exposées par `@theme`. Thème piloté par
`data-theme="light|dark"` sur `<html>`, mémorisé sous la clé `aqua-theme` (partagée avec le portail), sinon réglage
du système. Variante Tailwind : `dark:`.

| Rôle | Clair | Sombre | Classe |
|---|---|---|---|
| Fond (papier) | `#EFF3F7` | `#070B14` | `bg-background` |
| Surface (cartes) | `#FFFFFF` | `#101827` | `bg-card` |
| Texte | `#0B1120` | `#EEF2F7` | `text-foreground` |
| Texte secondaire | `#4B5A6E` (6,3:1) | `#9AA9BE` (7,4:1) | `text-muted-foreground` |
| Primaire (bleu d'eau) | `#1769AA` (5,8:1) | `#6CB6EF` | `bg-primary`, `text-primary` |
| Hydrométrie | `#0E7490` / `#27B7C5` | `#5FD4E0` | `text-hydro`, `bg-hydro-vif` |
| Bordure / champ | `#DFE7EF` / `#8492A6` (3,2:1) | `#23304C` / `#5B6B86` | `border-border`, `border-input` |

**Niveaux d'alerte** (identiques au portail ; le champ plein ne change pas de thème, il porte le message) :

| Niveau | Champ plein | Étiquette (fond / encre) | Forme | Classes |
|---|---|---|---|---|
| Vert | `#22C55E` (encre nuit 8,3:1) | `#DCFCE7` / `#14532D` | rond | `bg-niveau-vert`, `bg-niveau-vert-fond`, `text-niveau-vert-encre` |
| Orange | `#F77F00` (encre nuit 7,2:1) | `#FFEDD5` / `#7C2D12` | triangle | `…-orange…` |
| Rouge | `#C62828` (encre blanche 5,6:1) | `#FEE2E2` / `#7F1D1D` | octogone | `…-rouge…` |
| Indéterminé | `#64748B` | `#E2E8F0` / `#334155` | point d'interrogation | `…-gris…` |

Typographie : **Plus Jakarta Sans** variable (auto-hébergée, pas de CDN), corps 15 px, `text-label` 12 px,
`text-metric` 28 px, chiffres tabulaires via la classe `chiffres`. Rayons : `--radius` 6 px (boutons, champs ≈ 5 px,
cartes ≈ 8 px). Élévation : `shadow-niveau-1/2/3` (bordure + ombre ambiante, pas de lueur). Verre (classe `verre`)
réservé à ce qui flotte : en-tête collant, légendes posées sur la carte.
