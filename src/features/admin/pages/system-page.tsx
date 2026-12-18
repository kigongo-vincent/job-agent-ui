import { ArrowsClockwise, CheckCircle, Cloud, Database, EnvelopeSimple, FileText, Queue, WarningCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Badge, Button, Skeleton } from '@/shared/ui'
import { dateTime } from '@/shared/lib/format'
import { useSystem } from '../api/queries'
import { PageHeader, Panel, StatTile } from '../components/kit'

const STORAGE: Record<string, string> = { local: 'This server’s disk', r2: 'Cloudflare R2', cloudinary: 'Cloudinary' }
const megabytes = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`

export function SystemPage() {
  const { data, isPending, refetch, isFetching } = useSystem()

  return (
    <div className="space-y-6">
      <PageHeader
        title="System"
        sub={data ? `Checked ${dateTime(data.checkedAt)}` : 'How the server is set up.'}
        actions={
          <Button variant="secondary" leading={<ArrowsClockwise className="size-4" />} loading={isFetching} onClick={() => void refetch()}>
            Check again
          </Button>
        }
      />

      {isPending || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Queued jobs" icon={<Queue />} value={data.queue.pending} hint="Emails and background work waiting" />
            <StatTile label="Failed jobs" icon={<WarningCircle />} value={data.queue.failed} hint={data.queue.failed ? 'Run queue:retry on the server' : 'Nothing failed'} />
            <StatTile label="Database" icon={<Database />} value={megabytes(data.database.sizeBytes)} hint={`${data.database.migrations} migrations run`} />
            <StatTile label="Environment" icon={<Cloud />} value={<span className="capitalize">{data.environment}</span>} hint={`Laravel for Go ${data.version}`} />
          </div>

          <Panel title="Services" sub="What's switched on. Settings live in the API's .env file.">
            <ul className="space-y-2">
              <Service icon={<EnvelopeSimple />} name="Google sign-in, Gmail and Calendar" on={data.google} detail={data.google ? 'GOOGLE_CLIENT_ID is set' : 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET'} />
              <Service icon={<FileText />} name="CV reading" on={data.cvParsing} detail={data.cvParsing ? 'ANTHROPIC_API_KEY is set' : 'Set ANTHROPIC_API_KEY; until then people fill their profile in by hand'} />
              <Service icon={<Cloud />} name="File storage" on detail={`${STORAGE[data.storage] ?? data.storage} (STORAGE_DRIVER=${data.storage})`} />
              <Service icon={<ArrowsClockwise />} name="Web app address" on detail={data.frontendUrl} />
            </ul>
          </Panel>
        </>
      )}
    </div>
  )
}

function Service({ icon, name, on, detail }: { icon: ReactNode; name: string; on: boolean; detail: string }) {
  return (
    <li className="flex items-center gap-3 rounded-md bg-surface-2 px-3.5 py-3">
      <span className="grid size-9 place-items-center rounded-md bg-surface-1 text-fg-muted [&>svg]:size-4.5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-fg">{name}</span>
        <span className="block truncate text-xs text-fg-muted">{detail}</span>
      </span>
      {on ? (
        <Badge tone="success">
          <CheckCircle className="size-3.5" /> On
        </Badge>
      ) : (
        <Badge tone="warning">Off</Badge>
      )}
    </li>
  )
}
