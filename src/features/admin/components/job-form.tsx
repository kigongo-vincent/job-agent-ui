import { useState } from 'react'
import { Button, Drawer, Field, Input, Segmented, TagInput, Textarea } from '@/shared/ui'
import { toast } from '@/shared/lib/toast'
import { useCompanies, useSaveJob } from '../api/queries'
import type { AdminJob, JobInput } from '../api/types'
import { Select } from './kit'
import { fieldErrors } from '../model/labels'

const blank: JobInput = {
  companyId: '',
  title: '',
  location: '',
  workMode: 'onsite',
  salary: null,
  source: 'Added by admin',
  channel: 'email',
  applyEmail: null,
  applyUrl: null,
  deadline: null,
  summary: '',
  skills: [],
  requirements: [],
  responsibilities: [],
  benefits: [],
}

const LIST_LABELS = { requirements: 'Requirements', responsibilities: 'Responsibilities', benefits: 'Benefits' } as const
const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)
const toDate = (iso: string | null) => (iso ? iso.slice(0, 10) : '')

/** Add or edit a posting. Saving rescores it for every user. */
export function JobForm({ job, open, onClose }: { job: AdminJob | null; open: boolean; onClose: () => void }) {
  const save = useSaveJob()
  // A fresh opening shouldn't show the last attempt's errors.
  const close = () => (save.reset(), onClose())
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => !o && close()}
      size="lg"
      title={job ? 'Edit job' : 'Add a job'}
      description="People whose profile fits see it in their jobs list right away."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="job-form" loading={save.isPending}>
            {job ? 'Save changes' : 'Add job'}
          </Button>
        </div>
      }
    >
      {/* Keyed, so each opening starts from the posting as it is now. */}
      {open && <JobFields key={job?.id ?? 'new'} job={job} save={save} onDone={close} />}
    </Drawer>
  )
}

function JobFields({ job, save, onDone }: { job: AdminJob | null; save: ReturnType<typeof useSaveJob>; onDone: () => void }) {
  const companies = useCompanies({ q: '', page: 1 })
  const [form, setForm] = useState<JobInput>(() => job ?? blank)
  const [text, setText] = useState(() => ({
    requirements: (job?.requirements ?? []).join('\n'),
    responsibilities: (job?.responsibilities ?? []).join('\n'),
    benefits: (job?.benefits ?? []).join('\n'),
  }))
  const companyId = form.companyId || companies.data?.items[0]?.id || ''

  const set = <K extends keyof JobInput>(k: K, v: JobInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const errors = fieldErrors(save.error)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    save.mutate(
      {
        ...form,
        companyId,
        id: job?.id,
        requirements: lines(text.requirements),
        responsibilities: lines(text.responsibilities),
        benefits: lines(text.benefits),
        deadline: form.deadline ? new Date(`${form.deadline.slice(0, 10)}T23:59:00`).toISOString() : null,
      },
      {
        onSuccess: (saved) => (toast.success(job ? 'Job updated' : 'Job added', { body: `Matched against ${saved.matches} people` }), onDone()),
        onError: (err) => toast.error("Couldn't save the job", { body: err.message }),
      },
    )
  }

  return (
      <form id="job-form" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" error={errors.title}>
            <Input value={form.title} onChange={(e) => set('title', e.target.value)} required />
          </Field>
          <Field label="Company" error={errors.companyId} hint={companies.data?.items.length === 0 ? 'Add a company first.' : undefined}>
            <Select value={companyId} onChange={(v) => set('companyId', v)} options={(companies.data?.items ?? []).map((c) => ({ value: c.id, label: c.name }))} />
          </Field>
          <Field label="Location" error={errors.location}>
            <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Kampala" required />
          </Field>
          <Field label="Salary" optional error={errors.salary}>
            <Input value={form.salary ?? ''} onChange={(e) => set('salary', e.target.value || null)} placeholder="UGX 3M–4M / month" />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-fg">Work mode</p>
            <Segmented
              label="Work mode"
              value={form.workMode}
              onChange={(v) => set('workMode', v)}
              options={[
                { value: 'onsite', label: 'On-site' },
                { value: 'hybrid', label: 'Hybrid' },
                { value: 'remote', label: 'Remote' },
              ]}
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-fg">How to apply</p>
            <Segmented
              label="How to apply"
              value={form.channel}
              onChange={(v) => set('channel', v)}
              options={[
                { value: 'email', label: 'Email' },
                { value: 'form', label: 'Web form' },
                { value: 'ats', label: 'ATS' },
              ]}
            />
          </div>
          {form.channel === 'email' ? (
            <Field label="Apply to email" error={errors.applyEmail}>
              <Input type="email" value={form.applyEmail ?? ''} onChange={(e) => set('applyEmail', e.target.value || null)} placeholder="careers@company.com" />
            </Field>
          ) : (
            <Field label="Apply link" error={errors.applyUrl}>
              <Input type="url" value={form.applyUrl ?? ''} onChange={(e) => set('applyUrl', e.target.value || null)} placeholder="https://…" />
            </Field>
          )}
          <Field label="Deadline" optional error={errors.deadline}>
            <Input type="date" value={toDate(form.deadline)} onChange={(e) => set('deadline', e.target.value || null)} />
          </Field>
          <Field label="Source" error={errors.source}>
            <Input value={form.source} onChange={(e) => set('source', e.target.value)} placeholder="Company careers page" required />
          </Field>
        </div>

        <Field label="Summary" error={errors.summary}>
          <Textarea rows={3} value={form.summary} onChange={(e) => set('summary', e.target.value)} />
        </Field>
        <Field label="Skills" hint="Used to match the job to people. Enter or comma adds one." error={errors.skills}>
          <TagInput value={form.skills} onChange={(v) => set('skills', v)} placeholder="Go, React…" />
        </Field>
        {(['requirements', 'responsibilities', 'benefits'] as const).map((k) => (
          <Field key={k} label={LIST_LABELS[k]} optional hint="One per line." error={errors[k]}>
            <Textarea rows={3} value={text[k]} onChange={(e) => setText((t) => ({ ...t, [k]: e.target.value }))} />
          </Field>
        ))}
      </form>
  )
}
