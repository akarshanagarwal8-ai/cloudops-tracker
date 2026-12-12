import { ClipboardList } from 'lucide-react'
import { EmptyState } from '@/components/ui/Feedback.jsx'

export function IncidentsPlaceholder() {
  return (
    <section className="incidents-placeholder" aria-label="Incidents feature preview">
      <EmptyState
        icon={ClipboardList}
        title="Incident management is coming soon"
        description="This workspace is reserved for incident tracking and response workflows in Task 3.5."
      />
      <p className="incidents-placeholder__note">No incident data or actions are available in this preview.</p>
    </section>
  )
}
