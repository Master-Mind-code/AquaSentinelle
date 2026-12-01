import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { RouteProtegee } from '@/features/auth/RouteProtegee'

// Chaque écran est chargé à la demande : la carte (Leaflet) ne pèse que sur les écrans qui l'utilisent.
const PageConnexion = lazy(() => import('@/features/auth/PageConnexion'))
const PageCommandement = lazy(() => import('@/features/commandement/PageCommandement'))
const PageCartographie = lazy(() => import('@/features/cartographie/PageCartographie'))
const PageAlertes = lazy(() => import('@/features/alertes/PageAlertes'))
const PageVerification = lazy(() => import('@/features/verification/PageVerification'))
const PageAVenir = lazy(() => import('@/pages/PageAVenir'))
const PageIntrouvable = lazy(() => import('@/pages/PageIntrouvable'))

/**
 * Routes de la console, servies sous /console (basename = base Vite).
 * FastAPI doit renvoyer index.html pour toute route /console/* (repli SPA).
 */
export const router = createBrowserRouter(
  [
    { path: '/connexion', element: <PageConnexion /> },
    {
      element: <RouteProtegee />,
      children: [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <Navigate to="/commandement" replace /> },
            { path: 'commandement', element: <PageCommandement /> },
            { path: 'cartographie', element: <PageCartographie /> },
            { path: 'alertes', element: <PageAlertes /> },
            { path: 'verification', element: <PageVerification /> },
            { path: 'pluviometrie', element: <PageAVenir /> },
            { path: 'rapports', element: <PageAVenir /> },
            { path: 'parametres', element: <PageAVenir /> },
          ],
        },
      ],
    },
    { path: '*', element: <PageIntrouvable /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') },
)
