#!/usr/bin/env node
/**
 * Vite (Rolldown) ne sait pas construire un projet dont le chemin contient « # »
 * (ex. …\#CSIA3\…) : index.html et les images importées deviennent illisibles.
 *
 * Ce lanceur exécute `npm run <script>` :
 * - tel quel si le chemin ne contient pas « # » (CI, Docker, autres postes) ;
 * - sous Windows, sinon, depuis un lecteur virtuel (`subst`) qui pointe sur le dossier parent
 *   du « # », puis libère le lecteur à la fin (y compris sur Ctrl+C).
 *
 * Usage : node scripts/sans-diese.mjs <script-npm> [arguments…]
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const [script, ...args] = process.argv.slice(2)
if (!script) {
  console.error('Usage : node scripts/sans-diese.mjs <script-npm> [arguments…]')
  process.exit(2)
}

const ici = process.cwd()
const commande = ['npm', 'run', script, ...(args.length ? ['--', ...args] : [])]
  .map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))
  .join(' ')

function lancer(dossier, surFin) {
  // Une seule chaîne de commande : npm est un script .cmd sous Windows, il lui faut un shell.
  const enfant = spawn(commande, { cwd: dossier, stdio: 'inherit', shell: true })
  const arreter = () => enfant.kill('SIGINT')
  process.on('SIGINT', arreter)
  process.on('SIGTERM', arreter)
  enfant.on('exit', (code) => {
    surFin?.()
    process.exit(code ?? 1)
  })
}

if (!ici.includes('#')) {
  lancer(ici)
} else if (process.platform !== 'win32') {
  console.error(`Le chemin du projet contient « # » (${ici}) : Vite ne peut pas le construire.`)
  console.error('Déplacez ou renommez le dossier, ou créez un lien symbolique sans « # ».')
  process.exit(1)
} else {
  // Racine à substituer : le dossier qui contient le premier segment avec « # ».
  const segments = ici.split(path.sep)
  const indice = segments.findIndex((s) => s.includes('#'))
  const racine = segments.slice(0, indice + 1).join(path.sep)
  const reste = segments.slice(indice + 1).join(path.sep)

  // Réutilise un lecteur déjà substitué vers la même racine (session précédente interrompue, autre terminal).
  const existants = execFileSync('subst', { encoding: 'utf8' })
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z]:)\\: => (.+)$/i))
    .filter(Boolean)
  const dejaLa = existants.find((m) => m[2].toLowerCase() === racine.toLowerCase())

  let lecteur
  let liberer
  if (dejaLa) {
    lecteur = dejaLa[1].toUpperCase()
  } else {
    const lettre = 'PQRSTUVWXYZ'.split('').find((l) => !existsSync(`${l}:\\`))
    if (!lettre) {
      console.error('Aucune lettre de lecteur libre pour contourner le « # » du chemin.')
      process.exit(1)
    }
    lecteur = `${lettre}:`
    execFileSync('subst', [lecteur, racine])
    liberer = () => {
      try {
        execFileSync('subst', [lecteur, '/D'])
      } catch {
        /* déjà libéré */
      }
    }
  }
  console.log(`[sans-diese] « # » dans le chemin : exécution depuis ${lecteur}\\${reste}`)
  lancer(`${lecteur}\\${reste}`, liberer)
}
