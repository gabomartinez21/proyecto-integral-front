import { useState } from 'react'
import { Button, Field, FormActions, FormError, Input, Modal, Notice } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { useKitchenStore } from '@/stores/kitchen.store'
import { toast } from '@/stores/toast.store'

const MAX_PROOF_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png']

interface DeliveryDialogProps {
  orderId: string
  title: string
  onClose: () => void
  onDelivered: () => void
}

/** HU025: confirmar entrega con foto (JPG/PNG, máx. 5 MB) o nombre del receptor. */
export function DeliveryDialog({ orderId, title, onClose, onDelivered }: DeliveryDialogProps) {
  const deliverOrder = useKitchenStore((s) => s.deliverOrder)
  const pending = useKitchenStore((s) => s.busy)
  const [receiver, setReceiver] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pickFile = (picked: File | null) => {
    if (preview) URL.revokeObjectURL(preview)
    setError(null)
    if (!picked) {
      setFile(null)
      setPreview(null)
      return
    }
    if (!ALLOWED_TYPES.includes(picked.type)) {
      setError('Formato no permitido: la evidencia debe ser JPG o PNG.')
      setFile(null)
      setPreview(null)
      return
    }
    if (picked.size > MAX_PROOF_BYTES) {
      setError('La evidencia supera el máximo de 5 MB.')
      setFile(null)
      setPreview(null)
      return
    }
    setFile(picked)
    setPreview(URL.createObjectURL(picked))
  }

  const submit = async () => {
    if (!file && !receiver.trim()) {
      setError('Adjunta una foto de evidencia (JPG/PNG) o ingresa el nombre del receptor.')
      return
    }
    setError(null)
    try {
      await deliverOrder(orderId, receiver, file)
      toast('Entrega confirmada con respaldo')
      onDelivered()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Modal open title={title} onClose={onClose}>
      <Notice>
        Al confirmar la entrega el pedido quedará bloqueado contra ediciones y cancelaciones.
      </Notice>
      <div className="mt-4 grid gap-4">
        <Field label="Foto de evidencia (JPG o PNG, máx. 5 MB)">
          <Input
            type="file"
            accept="image/jpeg,image/png"
            capture="environment"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        {preview && (
          <img
            src={preview}
            alt="Vista previa de la evidencia de entrega"
            className="max-h-48 rounded-[7px]"
          />
        )}
        <Field label="Nombre del receptor">
          <Input
            value={receiver}
            maxLength={150}
            placeholder="Ej. María Gómez"
            onChange={(e) => setReceiver(e.target.value)}
          />
        </Field>
      </div>
      <FormError message={error} />
      <FormActions>
        <Button onClick={onClose}>Volver</Button>
        <Button variant="primary" disabled={pending} onClick={() => void submit()}>
          Confirmar entrega
        </Button>
      </FormActions>
    </Modal>
  )
}