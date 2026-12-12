import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button.jsx'
import { Dialog } from '@/components/ui/Dialog.jsx'
import { Input, Select, Textarea } from '@/components/ui/FormField.jsx'
import { INCIDENT_CATEGORIES, INCIDENT_PRIORITIES } from '@/features/incidents/incidentApi.js'
import { emptyIncidentForm, incidentFormSchema } from '@/features/incidents/incidentFormSchema.js'

export function IncidentFormDialog({ mode, incident, loadingIncident = false, loadError = null, error = null, pending = false, onClose, onSubmit, onRetryLoad }) {
  const editing = mode === 'edit'
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(incidentFormSchema),
    defaultValues: editing && incident ? {
      title: incident.title,
      description: incident.description,
      category: incident.category,
      priority: incident.priority,
    } : emptyIncidentForm,
  })
  const [descriptionLength, setDescriptionLength] = useState(incident?.description.length ?? 0)
  const descriptionRegistration = register('description')

  const submit = handleSubmit(async (values) => onSubmit(values))

  return (
    <Dialog
      title={editing ? 'Edit incident' : 'Create incident'}
      description={editing && incident ? `${incident.referenceId} · Update incident details.` : 'Record a cloud operations issue for your workspace.'}
      onClose={onClose}
      closeDisabled={pending}
      className="incident-form-dialog"
    >
      {loadingIncident ? (
        <div className="incident-dialog-loading" role="status">Loading incident details…</div>
      ) : loadError ? (
        <div className="incident-dialog-error" role="alert">
          <p>{loadError}</p>
          <div className="incident-dialog-actions">
            {onRetryLoad && <Button variant="outline" onClick={onRetryLoad}>Try again</Button>}
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      ) : (incident && editing) || !editing ? (
        <form className="incident-form" onSubmit={submit} noValidate>
          <Input label="Title" id="incident-title" required maxLength={120} data-dialog-autofocus placeholder="e.g. API gateway latency in eu-west" error={errors.title?.message} {...register('title')} />
          <Textarea
            label="Description"
            id="incident-description"
            required
            rows={5}
            maxLength={2000}
            hint={`${descriptionLength} / 2,000 characters`}
            placeholder="Describe the symptoms, affected services and operational impact."
            error={errors.description?.message}
            {...descriptionRegistration}
            onChange={(event) => {
              descriptionRegistration.onChange(event)
              setDescriptionLength(event.target.value.length)
            }}
          />
          <div className="incident-form__choices">
            <Select label="Category" id="incident-form-category" required error={errors.category?.message} {...register('category')}>
              {INCIDENT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
            </Select>
            <Select label="Priority" id="incident-form-priority" required error={errors.priority?.message} {...register('priority')}>
              {INCIDENT_PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
            </Select>
          </div>
          {error && <p className="incident-form__error" role="alert">{error}</p>}
          <p className="incident-form__note">New incidents start in Open status. Ownership, reference and lifecycle history are assigned by the server.</p>
          <footer className="incident-dialog-actions">
            <Button variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={pending} disabled={pending}>
              {pending ? (editing ? 'Saving changes' : 'Creating incident') : (editing ? 'Save changes' : 'Create incident')}
            </Button>
          </footer>
        </form>
      ) : null}
    </Dialog>
  )
}
