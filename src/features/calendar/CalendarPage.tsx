import { useEffect, useMemo, useState } from 'react'
import { PageHeader, WeekToolbar } from '@/components/layout'
import { Button, Field, FormActions, FormError, Input, Modal } from '@/components/ui'
import type { IsoDate, Order } from '@/domain'
import { OrderDetailDialog } from '@/features/orders'
import { weekDays } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { kitchenApi } from '@/services/api'
import { useIsOwner } from '@/stores/auth.store'
import { useKitchenData } from '@/stores/kitchen.store'
import { toast } from '@/stores/toast.store'
import { useWeekStore } from '@/stores/week.store'
import { DayColumn } from './components/DayColumn'

export function CalendarPage() {
  const { orders } = useKitchenData()
  const isOwner = useIsOwner()
  const start = useWeekStore((s) => s.start)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dailyLimit, setDailyLimit] = useState<number>(35)
  const [openLimit, setOpenLimit] = useState(false)
  const [limitInput, setLimitInput] = useState('35')
  const [limitError, setLimitError] = useState<string | null>(null)
  const [savingLimit, setSavingLimit] = useState(false)
  const days = useMemo(() => weekDays(start), [start])

  useEffect(() => {
    kitchenApi
      .fetchDailyLimit()
      .then((limit) => {
        setDailyLimit(limit)
        setLimitInput(String(limit))
      })
      .catch(() => {})
  }, [])

  const ordersByDay = useMemo(() => {
    const map = new Map<IsoDate, Order[]>()
    for (const o of orders) {
      if (o.status === 'Cancelado') continue
      map.set(o.date, [...(map.get(o.date) ?? []), o])
    }
    return map
  }, [orders])

  const saveLimit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = Number(limitInput)
    if (!Number.isInteger(value) || value < 1 || value > 1000) {
      setLimitError('Ingresa un número entero entre 1 y 1000.')
      return
    }
    setLimitError(null)
    setSavingLimit(true)
    try {
      const saved = await kitchenApi.updateDailyLimit(value)
      setDailyLimit(saved)
      setOpenLimit(false)
      toast(`Tope diario guardado: ${saved} pedidos/día`)
    } catch (err) {
      setLimitError(errorMessage(err))
    } finally {
      setSavingLimit(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Calendario de entregas"
        subtitle={`Revisa los pedidos de cada día. Tope actual: ${dailyLimit} pedidos/día.`}
        action={
          isOwner && (
            <Button onClick={() => setOpenLimit(true)}>
              Tope diario ({dailyLimit})
            </Button>
          )
        }
      />
      <WeekToolbar />
      <div className="overflow-auto">
        <div className="grid min-w-[900px] grid-cols-[repeat(7,minmax(120px,1fr))] gap-2.5">
          {days.map((day) => (
            <DayColumn
              key={day}
              date={day}
              orders={ordersByDay.get(day) ?? []}
              onSelect={(o) => setSelectedId(o.id)}
            />
          ))}
        </div>
      </div>
      <OrderDetailDialog orderId={selectedId} onClose={() => setSelectedId(null)} />

      <Modal open={openLimit} title="Configurar tope diario de pedidos" onClose={() => setOpenLimit(false)}>
        <form className="mt-4" onSubmit={(e) => void saveLimit(e)}>
          <Field label="Máximo de pedidos por día *">
            <Input
              type="number"
              required
              min={1}
              max={1000}
              step={1}
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
            />
          </Field>
          <FormError message={limitError} />
          <FormActions>
            <Button onClick={() => setOpenLimit(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={savingLimit}>
              Guardar tope
            </Button>
          </FormActions>
        </form>
      </Modal>
    </>
  )
}