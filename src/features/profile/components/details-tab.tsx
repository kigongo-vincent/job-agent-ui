import { Briefcase, DotsThree, FileText, GraduationCap, LinkSimple, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react'
import { useState } from 'react'
import type { Education, Experience } from '@/features/onboarding'
import { confirm } from '@/shared/lib/confirm'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, Field, Input, Menu, MenuItem, Modal, Skeleton, TagInput, Textarea } from '@/shared/ui'
import { useProfile, useReadCv, useSaveProfile } from '../api/queries'
import type { Profile } from '../api/types'
import { SaveBar } from './save-bar'
import { Section } from './section'

const ym = (v: string | null) => (v ? new Date(`${v}-01`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'Present')
const newId = () => crypto.randomUUID().slice(0, 8)

export function DetailsTab() {
  const { data, isPending, isError, error } = useProfile()
  if (isPending) return <Skeleton className="h-96 rounded-xl" />
  if (isError) return <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
  // Re-mount the editor when the saved profile changes, so "Discard" and saves reset cleanly.
  return <Editor key={JSON.stringify(data)} saved={data} />
}

function Editor({ saved }: { saved: Profile }) {
  const [p, setP] = useState(saved)
  const save = useSaveProfile()
  const readCv = useReadCv()
  const dirty = JSON.stringify(p) !== JSON.stringify(saved)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }))
  const [editingExp, setEditingExp] = useState<Experience | null>(null)
  const [editingEdu, setEditingEdu] = useState<Education | null>(null)

  const fillFromCv = () =>
    readCv.mutate(undefined, {
      onSuccess: (read) => {
        setP({ ...read, summary: read.summary.slice(0, 600) })
        toast.success('Filled in from your CV', { body: 'Check the details below, then save.' })
      },
      onError: (e) => toast.error('Couldn’t read your CV', { body: e.message }),
    })

  const onSave = () => {
    if (p.fullName.trim().length < 2) return void toast.error('Add your name', { body: 'Employers need it on every application.' })
    save.mutate(p, { onSuccess: () => toast.success('Profile saved', { body: 'The agent uses it from the next application.' }), onError: (e) => toast.error('Couldn’t save', { body: e.message }) })
  }

  const removeItem = async <T extends { id: string }>(what: string, list: T[], item: T, key: 'experience' | 'education') => {
    if (!(await confirm({ title: `Remove ${what}?`, body: 'It disappears when you save.', confirmLabel: 'Remove', danger: true }))) return
    set(key, list.filter((x) => x.id !== item.id) as never)
  }

  return (
    <>
      <Section
        title="About you"
        sub="Shown at the top of applications and used to write cover notes."
        aside={
          <Button size="sm" variant="secondary" leading={<FileText />} loading={readCv.isPending} onClick={fillFromCv}>
            Fill from my CV
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Full name">
            <Input value={p.fullName} onChange={(e) => set('fullName', e.target.value)} autoComplete="name" />
          </Field>
          <Field label="Headline" hint="One line, e.g. “Backend engineer, Go and payments”.">
            <Input value={p.headline} onChange={(e) => set('headline', e.target.value)} />
          </Field>
        </div>
        <Field label="Summary" hint={`${p.summary.length}/600`} optional>
          <Textarea value={p.summary} maxLength={600} onChange={(e) => set('summary', e.target.value)} placeholder="Two or three sentences about what you do best." />
        </Field>
      </Section>

      <Section title="Contact" sub="Employers reply to these. Your email is the one you sign in with.">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Email">
            <Input type="email" value={p.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
          </Field>
          <Field label="Phone">
            <Input type="tel" value={p.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" placeholder="+256 7…" />
          </Field>
          <Field label="City">
            <Input value={p.city} onChange={(e) => set('city', e.target.value)} autoComplete="address-level2" />
          </Field>
        </div>
      </Section>

      <Section title="Skills" sub="The agent matches jobs on these. Put your strongest first.">
        <TagInput
          value={p.skills.map((s) => s.name)}
          onChange={(names) =>
            set(
              'skills',
              names.map((name) => p.skills.find((s) => s.name === name) ?? { name, years: null }),
            )
          }
          placeholder="Add a skill and press Enter"
        />
      </Section>

      <Section
        title="Experience"
        sub="Most recent first."
        aside={
          <Button size="sm" variant="secondary" leading={<Plus />} onClick={() => setEditingExp({ id: newId(), title: '', company: '', start: '', end: null, highlights: [] })}>
            Add role
          </Button>
        }
      >
        {p.experience.length === 0 ? (
          <EmptyState icon={<Briefcase />} title="No roles yet" body="Add the jobs, internships or projects you’ve done." />
        ) : (
          <ul className="grid gap-2">
            {p.experience.map((x) => (
              <ItemRow
                key={x.id}
                icon={<Briefcase />}
                title={`${x.title} · ${x.company}`}
                meta={`${ym(x.start)} – ${ym(x.end)}${x.highlights.length ? ` · ${x.highlights.length} highlight${x.highlights.length === 1 ? '' : 's'}` : ''}`}
                onEdit={() => setEditingExp(x)}
                onRemove={() => void removeItem('this role', p.experience, x, 'experience')}
              />
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Education"
        aside={
          <Button size="sm" variant="secondary" leading={<Plus />} onClick={() => setEditingEdu({ id: newId(), school: '', degree: '', start: '', end: null })}>
            Add education
          </Button>
        }
      >
        {p.education.length === 0 ? (
          <EmptyState icon={<GraduationCap />} title="No education yet" body="Add degrees, diplomas or courses." />
        ) : (
          <ul className="grid gap-2">
            {p.education.map((x) => (
              <ItemRow
                key={x.id}
                icon={<GraduationCap />}
                title={`${x.degree} · ${x.school}`}
                meta={`${ym(x.start)} – ${ym(x.end)}`}
                onEdit={() => setEditingEdu(x)}
                onRemove={() => void removeItem('this entry', p.education, x, 'education')}
              />
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Links"
        sub="Portfolio, GitHub, LinkedIn. Added to applications that ask for them."
        aside={
          <Button size="sm" variant="secondary" leading={<Plus />} onClick={() => set('links', [...p.links, { label: '', url: '' }])}>
            Add link
          </Button>
        }
      >
        {p.links.length === 0 ? (
          <p className="text-sm text-fg-muted">No links yet.</p>
        ) : (
          <ul className="grid gap-3">
            {p.links.map((l, i) => (
              <li key={i} className="flex items-center gap-2">
                <Input
                  className="w-36 shrink-0"
                  value={l.label}
                  placeholder="Label"
                  aria-label="Link label"
                  onChange={(e) =>
                    set(
                      'links',
                      p.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                    )
                  }
                />
                <div className="min-w-0 flex-1">
                  <Input
                    value={l.url}
                    placeholder="https://"
                    aria-label="Link address"
                    leading={<LinkSimple className="size-4" />}
                    onChange={(e) =>
                      set(
                        'links',
                        p.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)),
                      )
                    }
                  />
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remove link"
                  onClick={() =>
                    set(
                      'links',
                      p.links.filter((_, j) => j !== i),
                    )
                  }
                >
                  <X weight="regular" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <SaveBar dirty={dirty} saving={save.isPending} onSave={onSave} onDiscard={() => setP(saved)} />

      {editingExp && (
        <ExperienceModal
          value={editingExp}
          onClose={() => setEditingExp(null)}
          onSave={(x) => set('experience', p.experience.some((e) => e.id === x.id) ? p.experience.map((e) => (e.id === x.id ? x : e)) : [x, ...p.experience])}
        />
      )}
      {editingEdu && (
        <EducationModal
          value={editingEdu}
          onClose={() => setEditingEdu(null)}
          onSave={(x) => set('education', p.education.some((e) => e.id === x.id) ? p.education.map((e) => (e.id === x.id ? x : e)) : [x, ...p.education])}
        />
      )}
    </>
  )
}

function ItemRow({ icon, title, meta, onEdit, onRemove }: { icon: React.ReactNode; title: string; meta: string; onEdit: () => void; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 rounded-lg bg-surface-2 px-3.5 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-3 text-fg-muted [&>svg]:size-4.5">{icon}</span>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 rounded-sm text-left">
        <p className="truncate text-sm font-medium text-fg">{title}</p>
        <p className="truncate text-xs text-fg-subtle">{meta}</p>
      </button>
      <Menu
        label={`More for ${title}`}
        trigger={
          <Button size="icon" variant="ghost" aria-label={`More for ${title}`}>
            <DotsThree weight="bold" className="size-5" />
          </Button>
        }
      >
        <MenuItem icon={<PencilSimple />} onSelect={onEdit}>
          Edit
        </MenuItem>
        <MenuItem icon={<Trash />} danger onSelect={onRemove}>
          Remove
        </MenuItem>
      </Menu>
    </li>
  )
}

function Dates({ start, end, onStart, onEnd }: { start: string; end: string | null; onStart: (v: string) => void; onEnd: (v: string | null) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Started">
        <Input type="month" value={start} onChange={(e) => onStart(e.target.value)} />
      </Field>
      <Field label="Ended" hint={end === null ? 'Leave empty if you’re still here.' : undefined}>
        <Input type="month" value={end ?? ''} onChange={(e) => onEnd(e.target.value || null)} />
      </Field>
    </div>
  )
}

function ModalActions({ onCancel, disabled, isNew }: { onCancel: () => void; disabled: boolean; isNew: boolean }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button type="button" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" disabled={disabled}>
        {isNew ? 'Add' : 'Done'}
      </Button>
    </div>
  )
}

function ExperienceModal({ value, onClose, onSave }: { value: Experience; onClose: () => void; onSave: (x: Experience) => void }) {
  const [x, setX] = useState(value)
  const [bullets, setBullets] = useState(value.highlights.join('\n'))
  const isNew = !value.title
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={isNew ? 'Add a role' : 'Edit role'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          onSave({
            ...x,
            highlights: bullets
              .split('\n')
              .map((b) => b.replace(/^[-•]\s*/, '').trim())
              .filter(Boolean),
          })
          onClose()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title">
            <Input value={x.title} onChange={(e) => setX({ ...x, title: e.target.value })} autoFocus />
          </Field>
          <Field label="Company">
            <Input value={x.company} onChange={(e) => setX({ ...x, company: e.target.value })} />
          </Field>
        </div>
        <Dates start={x.start} end={x.end} onStart={(start) => setX({ ...x, start })} onEnd={(end) => setX({ ...x, end })} />
        <Field label="Highlights" hint="One per line. Results and numbers work best." optional>
          <Textarea value={bullets} onChange={(e) => setBullets(e.target.value)} placeholder={'Cut payment failures by 30%\nLed a team of 4'} />
        </Field>
        <ModalActions onCancel={onClose} disabled={!x.title.trim() || !x.company.trim() || !x.start} isNew={isNew} />
      </form>
    </Modal>
  )
}

function EducationModal({ value, onClose, onSave }: { value: Education; onClose: () => void; onSave: (x: Education) => void }) {
  const [x, setX] = useState(value)
  const isNew = !value.school
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={isNew ? 'Add education' : 'Edit education'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(x)
          onClose()
        }}
      >
        <Field label="Qualification">
          <Input value={x.degree} onChange={(e) => setX({ ...x, degree: e.target.value })} placeholder="BSc Computer Science" autoFocus />
        </Field>
        <Field label="School">
          <Input value={x.school} onChange={(e) => setX({ ...x, school: e.target.value })} placeholder="Makerere University" />
        </Field>
        <Dates start={x.start} end={x.end} onStart={(start) => setX({ ...x, start })} onEnd={(end) => setX({ ...x, end })} />
        <ModalActions onCancel={onClose} disabled={!x.degree.trim() || !x.school.trim() || !x.start} isNew={isNew} />
      </form>
    </Modal>
  )
}
