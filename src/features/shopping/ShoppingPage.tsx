import { useEffect, useMemo, useState } from 'react'
import { PageHeader, WeekToolbar } from '@/components/layout'
import { Button, Footnote, Panel, PanelHeader, StatCard, StatGrid } from '@/components/ui'
import { shoppingList, type ShoppingItem } from '@/domain'
import { addDays } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { formatMoney, formatQuantity, formatShortDate } from '@/lib/format'
import { kitchenApi } from '@/services/api'
import { useIsOwner } from '@/stores/auth.store'
import { useKitchenData } from '@/stores/kitchen.store'
import { toast } from '@/stores/toast.store'
import { useWeekStore } from '@/stores/week.store'
import { PurchaseDialog } from './components/PurchaseDialog'
import { ShoppingTable } from './components/ShoppingTable'

export function ShoppingPage() {
  const state = useKitchenData()
  const isOwner = useIsOwner()
  const start = useWeekStore((s) => s.start)
  const end = addDays(start, 6)
  const localItems = useMemo(() => shoppingList(state, start, end), [state, start, end])
  const [remote, setRemote] = useState<kitchenApi.ShoppingListResult | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    kitchenApi
      .fetchShoppingList(start, end)
      .then((result) => {
        if (cancelled) return
        setRemote(result)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setRemote(null)
        setLoadError(errorMessage(error))
      })
    return () => {
      cancelled = true
    }
  }, [start, end, state])

  const items = remote?.items ?? localItems
  const budget = remote?.budget ?? items.reduce((sum, i) => sum + i.buy * i.cost, 0)
  const [buying, setBuying] = useState<ShoppingItem | null>(null)

  const copyForWhatsApp = async () => {
    const toBuy = items.filter((i) => i.buy > 0)
    if (!toBuy.length) {
      toast('Stock suficiente para los pedidos de la semana.')
      return
    }
    const text = [
      '*LISTA DE COMPRAS — SABORES DE BARBARITA*',
      `Período: ${formatShortDate(start)} – ${formatShortDate(end)}`,
      '--------------------------------',
      ...toBuy.map(
        (i) =>
          `• *${i.name}*: ${formatQuantity(i.buy)} ${i.unit} (Est. ${formatMoney(i.buy * i.cost)})`,
      ),
      '--------------------------------',
      `*Presupuesto estimado:* ${formatMoney(budget)}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(text)
      toast('Lista copiada para WhatsApp')
    } catch {
      toast('No se pudo copiar al portapapeles')
    }
  }

  return (
    <>
      <PageHeader
        title="Lista de compras"
        subtitle="Estos son los ingredientes que necesitas para tus pedidos."
      />
      <WeekToolbar />
      {loadError && (
        <p role="alert" className="mb-3 text-[13px] text-error print:hidden">
          No se pudo leer la lista del servidor ({loadError}). Se muestra un cálculo local.
        </p>
      )}
      <StatGrid>
        <StatCard
          label="Insumos por comprar"
          value={items.filter((i) => i.buy > 0).length}
          hint="Para los pedidos de esta semana"
        />
        <StatCard
          label="Presupuesto estimado"
          value={formatMoney(budget)}
          hint="Total aproximado de la compra"
        />
      </StatGrid>
      <Panel>
        <PanelHeader title="Lista de compras semanal">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void copyForWhatsApp()}>Copiar para WhatsApp</Button>
            <Button variant="primary" onClick={() => window.print()}>
              Descargar PDF
            </Button>
          </div>
        </PanelHeader>

        {/* Encabezado limpio visible solo al descargar/imprimir PDF (HU027) */}
        <div className="mb-4 hidden border-b border-line pb-3 print:block">
          <h1 className="font-serif text-2xl">Sabores de Barbarita · Lista de Compras</h1>
          <p className="text-xs text-muted">
            Período: {formatShortDate(start)} – {formatShortDate(end)} · Presupuesto estimado:{' '}
            <strong>{formatMoney(budget)}</strong>
          </p>
        </div>

        <ShoppingTable items={items} onBuy={isOwner ? setBuying : undefined} />
      </Panel>
      <Footnote>
        {isOwner
          ? 'Cuando recibas tu compra, márcala como comprada para sumarla al almacén.'
          : 'Cuando recibas tu compra, avisa al dueño para que actualice el almacén.'}
      </Footnote>
      <PurchaseDialog item={buying} onClose={() => setBuying(null)} />
    </>
  )
}