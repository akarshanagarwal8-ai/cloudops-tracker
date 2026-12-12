import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button.jsx'
import { Dialog } from '@/components/ui/Dialog.jsx'
import { Textarea } from '@/components/ui/FormField.jsx'

const resolutionSchema = z.object({
  resolutionNotes: z.string().trim()
    .min(1, 'Resolution notes are required.')
    .max(2000, 'Resolution notes must be 2,000 characters or fewer.'),
}).strict()

export function ResolutionDialog({ pending, error, onClose, onSubmit }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(resolutionSchema), defaultValues: { resolutionNotes: '' } })

  return (
    <Dialog
      title="Resolve incident"
      description="Add a concise summary of the recovery and verification performed."
      onClose={onClose}
      closeDisabled={pending}
      className="incident-form-dialog"
    >
      <form className="incident-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Textarea
          label="Resolution notes"
          id="resolution-notes"
          rows={5}
          maxLength={2000}
          required
          data-dialog-autofocus
          hint="Required · up to 2,000 characters"
          placeholder="Describe the fix and how service recovery was confirmed."
          error={errors.resolutionNotes?.message}
          {...register('resolutionNotes')}
        />
        {error && <p role="alert" className="incident-form__error">{error}</p>}
        <footer className="incident-dialog-actions">
          <Button variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={pending} disabled={pending}>{pending ? 'Resolving incident' : 'Resolve incident'}</Button>
        </footer>
      </form>
    </Dialog>
  )
}
