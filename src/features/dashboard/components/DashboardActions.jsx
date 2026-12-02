import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { RefreshCw, Download, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../../components/ui/Button'
import useCan from '../../../hooks/useCan'
import { cn } from '../../../lib/utils'
import { downloadCSV, todayStamp } from '../../../lib/csv'
import {
  metaConnection, useDatePreset, useFbStatus, useFbSyncStatus, useTriggerFbSync,
} from '../../../hooks/queries/useOwnAds'
import {
  REPORTS, loadRecentReports, makeRecentEntry, saveRecentReports,
} from '../../reports/reportDefinitions'

/** "Sync Data" (pulls fresh Meta data) and "Export" (same CSVs as the Reports page). */
export default function DashboardActions() {
  const preset = useDatePreset()
  const queryClient = useQueryClient()
  const statusQ = useFbStatus()
  const syncQ = useFbSyncStatus()
  const sync = useTriggerFbSync()
  const [exporting, setExporting] = useState(null)
  const canExport = useCan('reports.export')

  const connected = metaConnection(statusQ).status === 'connected'
  const running = syncQ.data?.current?.status === 'running' || syncQ.data?.current?.running === true || sync.isPending

  const exportReport = async (def) => {
    setExporting(def.id)
    try {
      const { columns, rows, periodText } = await def.build({ queryClient, preset })
      downloadCSV(`${def.id}-report-${todayStamp()}.csv`, columns, rows)
      saveRecentReports([makeRecentEntry(def, preset, periodText, rows.length), ...loadRecentReports()])
      toast.success(`${def.title} downloaded`)
    } catch (e) {
      toast.error(e?.message || 'Export failed')
    } finally {
      setExporting(null)
    }
  }

  return (
    <>
      <Button
        size="lg"
        icon={RefreshCw}
        onClick={() => sync.mutate()}
        disabled={!connected || running}
        title={connected ? 'Pull the latest data from your Meta ad account' : 'Connect your Meta ad account on Integrations first'}
        className={cn('px-5', running && '[&_svg]:animate-spin')}
      >
        {running ? 'Syncing…' : 'Sync Data'}
      </Button>

      {canExport && (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button size="lg" variant="outline" icon={Download} trailingIcon={ChevronDown} loading={!!exporting}>
            Export
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            sideOffset={8}
            align="end"
            className="z-50 min-w-[230px] overflow-hidden rounded-xl border border-border-default bg-bg-card p-1 shadow-card-hover"
          >
            <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">Download CSV</p>
            {REPORTS.map((def) => {
              const Icon = def.icon
              return (
                <DropdownMenu.Item
                  key={def.id}
                  disabled={!!exporting}
                  onSelect={() => exportReport(def)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-text-primary outline-none hover:bg-bg-app focus:bg-bg-app data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
                >
                  <Icon size={14} className="shrink-0 text-text-secondary" aria-hidden="true" />
                  {def.title}
                </DropdownMenu.Item>
              )
            })}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      )}
    </>
  )
}
