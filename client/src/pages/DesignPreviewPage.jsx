import { motion, MotionConfig, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Check, CircleHelp, LayoutDashboard, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/Badge.jsx'
import { Button } from '@/components/ui/Button.jsx'
import { Card, CardHeader } from '@/components/ui/Card.jsx'
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/Feedback.jsx'
import { Input, Select, Textarea } from '@/components/ui/FormField.jsx'

const statuses = [
  { label: 'Open', tone: 'open' },
  { label: 'In Progress', tone: 'progress' },
  { label: 'Resolved', tone: 'resolved' },
]

const priorities = [
  { label: 'Low', tone: 'low' },
  { label: 'Medium', tone: 'medium' },
  { label: 'High', tone: 'high' },
  { label: 'Critical', tone: 'critical' },
]

export function DesignPreviewPage() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="preview-page"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      >
        <div className="page-heading">
          <div>
            <div className="page-heading__eyebrow"><span />Phase 3 · Task 3.1</div>
            <h1>Foundation for focused operations.</h1>
            <p className="page-heading__description">
              A calm, accessible interface foundation for CloudOps Tracker.
              This development preview demonstrates the visual system and reusable UI states.
            </p>
          </div>
          <div className="page-heading__aside">
            <Badge tone="info" dot>Development only</Badge>
            <span>No live incident data</span>
          </div>
        </div>

        <div className="preview-grid">
          <Card className="showcase-card showcase-card--wide">
            <CardHeader
              eyebrow="01 · Interaction"
              title="A considered control set"
              description="Clear hierarchy, deliberate states, and keyboard-visible focus."
              action={<span className="card-header-icon"><LayoutDashboard size={17} /></span>}
            />
            <div className="control-showcase">
              <div className="control-showcase__group">
                <span className="showcase-label">Actions</span>
                <div className="button-row">
                  <Button><Check size={16} />Primary action</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Quiet</Button>
                </div>
              </div>
              <div className="control-showcase__group">
                <span className="showcase-label">States</span>
                <div className="button-row button-row--states">
                  <Button variant="danger">Destructive</Button>
                  <Button loading>Saving</Button>
                  <Button disabled>Unavailable</Button>
                  <div className="inline-loading"><Spinner label="Loading preview" /><span>Loading state</span></div>
                </div>
              </div>
            </div>
          </Card>

          <Card className="showcase-card">
            <CardHeader
              eyebrow="02 · Semantics"
              title="Incident tokens"
              description="Status and priority colours are distinct in both themes."
              action={<CircleHelp size={17} className="subtle-icon" aria-hidden="true" />}
            />
            <div className="token-section">
              <span className="showcase-label">Status</span>
              <div className="badge-row">
                {statuses.map(({ label, tone }) => <Badge key={label} tone={tone} dot>{label}</Badge>)}
              </div>
            </div>
            <div className="token-section">
              <span className="showcase-label">Priority</span>
              <div className="badge-row">
                {priorities.map(({ label, tone }) => <Badge key={label} tone={tone}>{label}</Badge>)}
              </div>
            </div>
            <div className="surface-note"><ShieldCheck size={16} /><span>Semantic color is paired with readable text.</span></div>
          </Card>

          <Card className="showcase-card showcase-card--form">
            <CardHeader
              eyebrow="03 · Forms"
              title="Accessible field patterns"
              description="Labels, helper text, and validation messages stay connected."
            />
            <div className="field-preview-grid">
              <Input
                id="workspace-label"
                label="Workspace label"
                hint="Shown to your team in the workspace switcher."
                placeholder="e.g. Platform operations"
              />
              <Select id="severity-example" label="Priority example" defaultValue="High">
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Critical</option>
              </Select>
              <Textarea
                id="validation-example"
                label="Validation state"
                error="Add a short description before continuing."
                placeholder="Describe the operational context…"
                rows={3}
              />
            </div>
          </Card>

          <Card className="showcase-card showcase-card--states">
            <CardHeader
              eyebrow="04 · Feedback"
              title="Useful system states"
              description="Empty and error states explain what the user can do next."
            />
            <div className="state-preview-grid">
              <EmptyState
                title="Your workspace is ready"
                description="Incident data will appear here when this feature is connected."
              />
              <ErrorState
                title="Connection example"
                description="A clear recovery action belongs beside an actionable error."
              />
            </div>
            <div className="skeleton-preview" aria-label="Loading skeleton example">
              <Skeleton width="36%" height={12} />
              <Skeleton width="74%" height={10} />
              <Skeleton width="58%" height={10} />
            </div>
          </Card>

          <Card className="preview-footnote" as="aside">
            <span className="preview-footnote__icon"><ArrowUpRight size={17} /></span>
            <p>
              <strong>Foundation preview, not an operational dashboard.</strong>
              {' '}Authentication, analytics, and incident workflows are intentionally reserved for later tasks.
            </p>
          </Card>
        </div>
      </motion.div>
    </MotionConfig>
  )
}
