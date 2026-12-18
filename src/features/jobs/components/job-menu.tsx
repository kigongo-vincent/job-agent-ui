import { Buildings, DotsThree, EnvelopeSimple, Flag, Link as LinkIcon, LinkedinLogo, Prohibit, ShareNetwork, ThumbsDown, WhatsappLogo, XLogo, ArrowSquareOut } from '@phosphor-icons/react'
import { Button, Menu, MenuItem, MenuLabel, MenuSeparator, MenuSub } from '@/shared/ui'
import type { Job } from '../api/types'
import { copyText, jobLink, shareTo, useJobActions } from '../model/use-job-actions'

const REASONS = ['Wrong role', 'Too junior or senior', 'Salary too low', 'Wrong location', 'Not my industry']

/** Overflow menu for a job: share, not interested (with a reason), block, report. */
export function JobMenu({ job, website }: { job: Job; website?: string | null }) {
  const a = useJobActions(job)
  return (
    <Menu
      label={`More actions for ${job.title}`}
      trigger={
        <Button size="icon" variant="ghost" aria-label="More actions">
          <DotsThree weight="bold" className="size-5" />
        </Button>
      }
    >
      <MenuSub icon={<ShareNetwork />} label="Share">
        <MenuItem icon={<LinkIcon />} onSelect={() => void copyText(jobLink(job))}>
          Copy link
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<EnvelopeSimple />} onSelect={() => shareTo('email', job)}>
          Email
        </MenuItem>
        <MenuItem icon={<WhatsappLogo />} onSelect={() => shareTo('whatsapp', job)}>
          WhatsApp
        </MenuItem>
        <MenuItem icon={<LinkedinLogo />} onSelect={() => shareTo('linkedin', job)}>
          LinkedIn
        </MenuItem>
        <MenuItem icon={<XLogo />} onSelect={() => shareTo('x', job)}>
          X
        </MenuItem>
      </MenuSub>
      {website && (
        <MenuItem icon={<ArrowSquareOut />} onSelect={() => window.open(website, '_blank', 'noopener,noreferrer')}>
          Company website
        </MenuItem>
      )}
      {job.state !== 'applied' && job.state !== 'skipped' && (
        <MenuSub icon={<ThumbsDown />} label="Not interested">
          <MenuLabel>Why? It tunes your matches</MenuLabel>
          {REASONS.map((r) => (
            <MenuItem key={r} onSelect={() => a.notInterested(r)}>
              {r}
            </MenuItem>
          ))}
        </MenuSub>
      )}
      <MenuSeparator />
      <MenuItem icon={<Buildings />} onSelect={() => void a.blockCompany()}>
        Never apply to {job.company}
      </MenuItem>
      <MenuItem icon={job.flags.length ? <Prohibit /> : <Flag />} danger onSelect={() => void a.reportScam()}>
        Report as scam
      </MenuItem>
    </Menu>
  )
}
