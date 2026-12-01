import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formaterDepuis, formaterNombre } from '@/lib/format'
import type { ZoneACurer } from '../api'

/** Forte pluie prévue sur des caniveaux signalés bouchés : curage prioritaire. Affiché seulement s'il y en a. */
export function ZonesACurer({ zones }: { zones: ZoneACurer[] }) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          <h2>Curage prioritaire</h2>
        </CardTitle>
        <CardDescription>Forte pluie prévue sur des caniveaux signalés bouchés.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y">
          {zones.map((z) => (
            <li key={z.zone_id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold text-foreground">{z.nom}</p>
                <p className="chiffres text-sm whitespace-nowrap">
                  <span className="font-semibold text-foreground">{formaterNombre(z.prevu_mm)}</span>
                  <span className="ml-1 text-xs text-muted-foreground">mm prévus</span>
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                {z.points.length} point{z.points.length > 1 ? 's' : ''} : {z.points.join(', ')}
                {z.depuis && ` · premier signalé bouché ${formaterDepuis(z.depuis)}`}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
