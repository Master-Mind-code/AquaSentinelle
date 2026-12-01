

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Tableau dans un conteneur défilant horizontalement. Quand le tableau déborde, le conteneur devient une région
 * nommée et focalisable (`libelleDefilement`) : on peut le faire défiler au clavier (axe scrollable-region-focusable).
 */
function Table({
  className,
  libelleDefilement,
  ...props
}: React.ComponentProps<"table"> & { libelleDefilement?: string }) {
  const refConteneur = React.useRef<HTMLDivElement>(null)
  const [deborde, setDeborde] = React.useState(false)

  React.useEffect(() => {
    const conteneur = refConteneur.current
    if (!conteneur) return
    const mesurer = () => setDeborde(conteneur.scrollWidth > conteneur.clientWidth + 1)
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(conteneur)
    if (conteneur.firstElementChild) observateur.observe(conteneur.firstElementChild)
    return () => observateur.disconnect()
  }, [])

  const focalisable = deborde && Boolean(libelleDefilement)
  return (
    <div
      ref={refConteneur}
      data-slot="table-container"
      className="relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      role={focalisable ? "region" : undefined}
      aria-label={focalisable ? libelleDefilement : undefined}
      tabIndex={focalisable ? 0 : undefined}
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
