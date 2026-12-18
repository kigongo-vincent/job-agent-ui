import { Briefcase, ChatCircleText, Columns, EnvelopeSimple, GoogleLogo as GoogleIcon, Handshake, UserCheck, Users } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Avatar, BarList, ColumnChart, Segmented, Skeleton } from '@/shared/ui'
import { relativeTime, shortDate } from '@/shared/lib/format'
import { useOverview } from '../api/queries'
import type { DayCount, LabelCount } from '../api/types'
import { PageHeader, Panel, StatTile, StatusBadge } from '../components/kit'
import { CHANNEL_LABELS, count, STAGE_LABELS } from '../model/labels'

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const

type Range = (typeof RANGES)[number]['value']

const columns = (data: DayCount[], noun: string) =>
  data.map((d) => ({
    key: d.day,
    // Day of month only: thirty columns leave no room for more under each bar.
    label: String(new Date(d.day).getDate()),
    value: d.count,
    tooltip: [
      { label: 'Date', value: shortDate(d.day) },
      { label: noun, value: count(d.count), strong: true },
    ],
  }))

const bars = (data: LabelCount[], labels: Record<string, string> = {}, noun = 'Applications') =>
  data.map((d) => ({ label: labels[d.label] ?? d.label, value: d.count, display: count(d.count), tooltip: [{ label: noun, value: count(d.count), strong: true }] }))

export function OverviewPage() {
  const [range, setRange] = useState<Range>('30')
  const { data, isPending } = useOverview(Number(range))
  const t = data?.totals
  const sum = (d?: DayCount[]) => (d ?? []).reduce((n, x) => n + x.count, 0)

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" sub="How Njia is doing across every account." actions={<Segmented label="Period" value={range} onChange={setRange} options={[...RANGES]} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Users" icon={<Users />} value={t ? count(t.users) : <Skeleton className="h-7 w-16" />} hint={t && `${count(t.newUsers7d)} new this week · ${count(t.pending)} not activated`} />
        <StatTile label="Active this week" icon={<UserCheck />} value={t ? count(t.activeUsers7d) : <Skeleton className="h-7 w-16" />} hint={t && `${count(t.onboarded)} finished onboarding`} />
        <StatTile label="Applications" icon={<Columns />} value={t ? count(t.applications) : <Skeleton className="h-7 w-16" />} hint={t && `${count(t.applicationsSent)} sent · ${count(t.interviews)} at interview`} />
        <StatTile label="Open jobs" icon={<Briefcase />} value={t ? count(t.openJobs) : <Skeleton className="h-7 w-16" />} hint={t && `${count(t.jobs)} total from ${count(t.companies)} companies`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Sign-ups" sub={data ? `${count(sum(data.signups))} in the last ${range} days` : ' '}>
          {data ? <ColumnChart caption="Sign-ups per day" valueHeading="Sign-ups" data={columns(data.signups, 'Sign-ups')} /> : <Skeleton className="h-44 w-full" />}
        </Panel>
        <Panel title="Applications started" sub={data ? `${count(sum(data.applications))} in the last ${range} days` : ' '}>
          {data ? <ColumnChart caption="Applications per day" valueHeading="Applications" data={columns(data.applications, 'Applications')} /> : <Skeleton className="h-44 w-full" />}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Pipeline" sub="Applications by stage">
          {isPending ? <Skeleton className="h-40 w-full" /> : data?.stages.length ? <BarList caption="Applications by stage" data={bars(data.stages, STAGE_LABELS)} /> : <Empty text="No applications yet." />}
        </Panel>
        <Panel title="How people apply" sub="Applications by channel">
          {isPending ? <Skeleton className="h-40 w-full" /> : data?.channels.length ? <BarList caption="Applications by channel" data={bars(data.channels, CHANNEL_LABELS)} /> : <Empty text="No applications yet." />}
        </Panel>
        <Panel title="Most applied-to companies">
          {isPending ? <Skeleton className="h-40 w-full" /> : data?.topCompanies.length ? <BarList caption="Applications per company" data={bars(data.topCompanies)} /> : <Empty text="No applications yet." />}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Newest accounts"
          aside={
            <Link to="/admin/users" className="text-sm font-medium text-primary-ink hover:underline">
              All users
            </Link>
          }
        >
          <ul className="space-y-1">
            {data?.recentUsers.map((u) => (
              <li key={u.id}>
                <Link to="/admin/users" search={{ user: u.id }} className="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-surface-2">
                  <Avatar name={u.name} src={u.avatarUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{u.name}</span>
                    <span className="block truncate text-xs text-fg-subtle">{u.email}</span>
                  </span>
                  {u.provider === 'google' && <GoogleIcon weight="bold" aria-label="Signed up with Google" className="size-4 text-fg-subtle" />}
                  <StatusBadge status={u.status} />
                  <span className="hidden w-20 text-right text-xs text-fg-subtle sm:block">{relativeTime(u.createdAt)}</span>
                </Link>
              </li>
            )) ?? <Skeleton className="h-48 w-full" />}
          </ul>
        </Panel>
        <Panel
          title="Latest feedback"
          sub={t ? `${count(t.feedbackThisWeek)} this week` : undefined}
          aside={
            <Link to="/admin/feedback" className="text-sm font-medium text-primary-ink hover:underline">
              All feedback
            </Link>
          }
        >
          {data && data.recentFeedback.length === 0 && <Empty text="Nothing yet." />}
          <ul className="space-y-2">
            {data?.recentFeedback.map((f) => (
              <li key={f.id} className="space-y-1 rounded-md bg-surface-2 p-3">
                <p className="line-clamp-2 text-sm text-fg">{f.message}</p>
                <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
                  <ChatCircleText className="size-3.5" /> {f.kind} · {f.userEmail ?? 'Signed out'} · {relativeTime(f.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {t && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Google connected" icon={<EnvelopeSimple />} value={count(t.googleConnected)} hint={`${Math.round((t.googleConnected / Math.max(1, t.users)) * 100)}% of users`} />
          <StatTile label="Offers" icon={<Handshake />} value={count(t.offers)} />
          <StatTile label="Suspended" icon={<Users />} value={count(t.suspended)} />
          <StatTile label="Feedback" icon={<ChatCircleText />} value={count(t.feedback)} />
        </div>
      )}
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-sm text-fg-subtle">{text}</p>
}
