import { Files, ListChecks, SlidersHorizontal, UserCircle } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useTab } from '@/shared/hooks/use-tab'
import { fadeUp, stagger } from '@/shared/lib/motion'
import { Segmented } from '@/shared/ui'
import { AnswersTab } from '../components/answers-tab'
import { DetailsTab } from '../components/details-tab'
import { DocumentLibrary } from '../components/document-library'
import { PreferencesTab } from '../components/preferences-tab'

type ProfileTab = 'details' | 'documents' | 'answers' | 'preferences'

const TABS: { value: ProfileTab; label: string; icon: ReactNode }[] = [
  { value: 'details', label: 'Details', icon: <UserCircle /> },
  { value: 'documents', label: 'Documents', icon: <Files /> },
  { value: 'answers', label: 'Form answers', icon: <ListChecks /> },
  { value: 'preferences', label: 'Job preferences', icon: <SlidersHorizontal /> },
]

export function ProfilePage() {
  const [tab, setTab] = useTab<ProfileTab>(['details', 'documents', 'answers', 'preferences'], 'details')
  return (
    <motion.div variants={stagger(0.05)} initial="initial" animate="animate" className="grid gap-4">
      <motion.header variants={fadeUp} className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">
          {/* Phones open one section at a time from the You tab, so name that section. */}
          <span className="sm:hidden">{TABS.find((t) => t.value === tab)?.label}</span>
          <span className="max-sm:hidden">Profile</span>
        </h1>
        <p className="max-sm:hidden text-[0.9375rem] text-fg-muted">What the agent knows about you, the documents it can send, and the jobs it looks for.</p>
      </motion.header>

      {/* Desktop: the sidebar sub-menu picks the section, so name it here. */}
      <h2 className="hidden text-lg font-semibold text-fg lg:block">{TABS.find((t) => t.value === tab)?.label}</h2>
      {/* Tablets only. */}
      <motion.div variants={fadeUp} className="max-sm:hidden lg:hidden">
        <Segmented label="Profile section" value={tab} onChange={setTab} options={TABS} />
      </motion.div>

      {tab === 'details' && <DetailsTab />}
      {tab === 'documents' && <DocumentLibrary />}
      {tab === 'answers' && <AnswersTab />}
      {tab === 'preferences' && <PreferencesTab />}
    </motion.div>
  )
}
