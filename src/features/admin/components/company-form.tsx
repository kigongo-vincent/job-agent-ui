import { useState } from 'react'
import { Button, Drawer, Field, Input, Switch, Textarea } from '@/shared/ui'
import { toast } from '@/shared/lib/toast'
import { useSaveCompany } from '../api/queries'
import type { AdminCompany, CompanyInput } from '../api/types'
import { fieldErrors } from '../model/labels'

const blank: CompanyInput = { name: '', logo: null, tagline: '', about: '', industry: '', size: '', founded: null, headquarters: '', website: null, verified: false }

export function CompanyForm({ company, open, onClose }: { company: AdminCompany | null; open: boolean; onClose: () => void }) {
  const save = useSaveCompany()
  // A fresh opening shouldn't show the last attempt's errors.
  const close = () => (save.reset(), onClose())
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => !o && close()}
      title={company ? 'Edit company' : 'Add a company'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="company-form" loading={save.isPending}>
            {company ? 'Save changes' : 'Add company'}
          </Button>
        </div>
      }
    >
      {open && <CompanyFields key={company?.id ?? 'new'} company={company} save={save} onDone={close} />}
    </Drawer>
  )
}

function CompanyFields({ company, save, onDone }: { company: AdminCompany | null; save: ReturnType<typeof useSaveCompany>; onDone: () => void }) {
  const [form, setForm] = useState<CompanyInput>(() => company ?? blank)
  const set = <K extends keyof CompanyInput>(k: K, v: CompanyInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const errors = fieldErrors(save.error)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    save.mutate(
      { ...form, id: company?.id },
      { onSuccess: () => (toast.success(company ? 'Company updated' : 'Company added'), onDone()), onError: (err) => toast.error("Couldn't save the company", { body: err.message }) },
    )
  }

  return (
      <form id="company-form" onSubmit={submit} className="space-y-4">
        <Field label="Name" error={errors.name}>
          <Input value={form.name} onChange={(e) => set('name', e.target.value)} required />
        </Field>
        <Field label="Tagline" optional error={errors.tagline}>
          <Input value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Payments for East Africa" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Industry" optional error={errors.industry}>
            <Input value={form.industry} onChange={(e) => set('industry', e.target.value)} />
          </Field>
          <Field label="Size" optional error={errors.size}>
            <Input value={form.size} onChange={(e) => set('size', e.target.value)} placeholder="51–200" />
          </Field>
          <Field label="Headquarters" optional error={errors.headquarters}>
            <Input value={form.headquarters} onChange={(e) => set('headquarters', e.target.value)} placeholder="Kampala" />
          </Field>
          <Field label="Founded" optional error={errors.founded}>
            <Input type="number" inputMode="numeric" value={form.founded ?? ''} onChange={(e) => set('founded', e.target.value ? Number(e.target.value) : null)} />
          </Field>
        </div>
        <Field label="Website" optional error={errors.website}>
          <Input type="url" value={form.website ?? ''} onChange={(e) => set('website', e.target.value || null)} placeholder="https://…" />
        </Field>
        <Field label="Logo URL" optional error={errors.logo}>
          <Input type="url" value={form.logo ?? ''} onChange={(e) => set('logo', e.target.value || null)} placeholder="https://…/logo.png" />
        </Field>
        <Field label="About" optional error={errors.about}>
          <Textarea rows={4} value={form.about} onChange={(e) => set('about', e.target.value)} />
        </Field>
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md bg-surface-2 px-3.5 py-3">
          <span>
            <span className="block text-sm font-medium text-fg">Verified employer</span>
            <span className="block text-xs text-fg-muted">Shown with a check, so people know it's checked.</span>
          </span>
          <Switch checked={form.verified} onCheckedChange={(v) => set('verified', v)} label="Verified employer" />
        </label>
      </form>
  )
}
