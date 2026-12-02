import { useEffect, useMemo, useRef, useState } from 'react'
import * as RadixTabs from '@radix-ui/react-tabs'
import { useMutation } from '@tanstack/react-query'
import { AlertTriangle, Bell, History, Mail, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import Breadcrumb from '../../components/layout/Breadcrumb'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { cn } from '../../lib/utils'
import useCan from '../../hooks/useCan'
import { apiError } from '../../hooks/queries/useUsers'
import { previewReport } from '../../api/automatedReports'
import {
  useAutomatedReports, useAutomationStatus, useDeleteAutomatedReport, useDeliveries,
  useReportCampaigns, useSaveAutomatedReport, useSendTestReport,
} from '../../hooks/queries/useAutomatedReports'
import ReportForm from './components/ReportForm'
import EmailPreview from './components/EmailPreview'
import AlertRulesTab from './components/AlertRulesTab'
import HistoryTab from './components/HistoryTab'
import { DeliveryViewer, HistoryCard, QuickActions } from './components/SideCards'
import { defaultForm, formFromReport, formProblem, historyTime } from './utils'

const TAB_CLS = cn(
  'inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-[15px] font-medium outline-none transition-colors',
  'focus-visible:ring-2 focus-visible:ring-primary-500',
  'data-[state=active]:bg-primary-600 data-[state=active]:text-white data-[state=active]:shadow-sm',
  'data-[state=inactive]:text-text-primary data-[state=inactive]:hover:bg-slate-50'
)

/** Form state without the saved-report id (what preview/test expect). */
const payload = (form) => {
  const body = { ...form }
  delete body.id
  return body
}

function Banner({ tone = 'amber', children }) {
  return (
    <p className={cn('flex items-start gap-2 rounded-xl px-4 py-3 text-[13px]',
      tone === 'red' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800')}>
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

function Editor({
  report, overrides, reports, canManage, options, campaigns, activeCount,
  onSelect, onNew, onSaved, onDaily, onAlerts, onViewAll, onOpenDelivery,
}) {
  const [form, setForm] = useState(() => (report ? formFromReport(report) : defaultForm(overrides)))
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const preview = useMutation({ mutationFn: previewReport })
  const save = useSaveAutomatedReport()
  const test = useSendTestReport()
  const del = useDeleteAutomatedReport()
  const history = useDeliveries({ limit: 5 })
  const recipientsRef = useRef(null)
  const templateRef = useRef(null)

  const refresh = (f = form) => preview.mutate(payload(f))
  useEffect(() => { refresh() }, []) // eslint-disable-line react-hooks/exhaustive-deps -- first preview only

  const onSave = async () => {
    const problem = formProblem(form, { forSave: true })
    if (problem) { setError(problem); toast.error(problem); return }
    setError('')
    try {
      const saved = await save.mutateAsync(form)
      toast.success(saved.enabled && saved.next_run_at
        ? `Report saved and active. Next email: ${historyTime(saved.next_run_at)}`
        : 'Report saved (not active)')
      if (form.id) refresh()
      else {
        // A new report re-opens (and re-previews) as the saved one.
        setForm((f) => ({ ...f, id: saved.id }))
        onSaved(saved.id)
      }
    } catch (e) {
      const msg = apiError(e, 'Could not save the report')
      setError(msg)
      toast.error(msg)
    }
  }

  const onTest = async () => {
    const problem = formProblem(form, { forTest: true })
    if (problem) { setError(problem); toast.error(problem); return }
    setError('')
    try {
      const d = await test.mutateAsync({ ...payload(form), report_id: form.id })
      if (d.status === 'sent') toast.success(`Test email sent to ${d.recipients.join(', ')}`)
      else if (d.status === 'skipped') toast(d.error || 'Nothing to send yet', { icon: '⏳' })
      else toast.error(d.error || 'The test email could not be sent')
    } catch (e) {
      toast.error(apiError(e, 'Could not send the test email'))
    }
  }

  const focus = (ref) => {
    const el = ref.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }

  const switcher = (reports.length > 0 || form.id) && (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
      <select
        aria-label="Saved reports"
        value={form.id ?? ''}
        onChange={(e) => (e.target.value ? onSelect(e.target.value) : onNew())}
        className="h-8 max-w-[260px] truncate rounded-lg border border-border-default bg-white px-2 text-xs text-text-primary"
      >
        {!form.id && <option value="">New report (not saved)</option>}
        {reports.map((r) => <option key={r.id} value={r.id}>{r.name}{r.enabled ? '' : ' (off)'}</option>)}
      </select>
      {canManage && form.id && (
        <>
          <button type="button" onClick={() => onNew()} className="inline-flex items-center gap-1 font-semibold text-primary-600 hover:text-primary-700">
            <Plus size={13} aria-hidden="true" /> New report
          </button>
          <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1 hover:text-red-600">
            <Trash2 size={13} aria-hidden="true" /> Delete
          </button>
        </>
      )}
      {report?.enabled && report.next_run_at && <span>· Next email {historyTime(report.next_run_at)}</span>}
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)_290px]">
      <ReportForm
        form={form}
        setForm={(u) => { setError(''); setForm(u) }}
        options={options}
        campaigns={campaigns}
        activeCount={activeCount}
        canManage={canManage}
        onSave={onSave}
        onTest={onTest}
        saving={save.isPending}
        testing={test.isPending}
        recipientsRef={recipientsRef}
        templateRef={templateRef}
        switcher={switcher}
        error={error}
      />
      <EmailPreview
        report={preview.data}
        loading={preview.isPending}
        error={preview.error ? apiError(preview.error, 'Could not build the preview') : null}
        frequency={form.frequency}
        onRefresh={() => refresh()}
      />
      <div className="grid content-start gap-5 md:grid-cols-2 xl:col-span-2 2xl:col-span-1 2xl:grid-cols-1">
        <HistoryCard
          items={history.data?.items ?? []}
          loading={history.isLoading}
          onOpen={onOpenDelivery}
          onViewAll={onViewAll}
        />
        <QuickActions
          canManage={canManage}
          onRecipients={() => focus(recipientsRef)}
          onTemplate={() => focus(templateRef)}
          onAlerts={onAlerts}
          onDaily={() => onDaily(form.recipients)}
        />
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this report?"
        description={`"${form.name}" will stop being sent. Its history is kept.`}
        confirmText="Delete"
        loading={del.isPending}
        onConfirm={async () => {
          try {
            await del.mutateAsync(form.id)
            toast.success('Report deleted')
            setConfirmDelete(false)
            onNew()
          } catch (e) {
            toast.error(apiError(e, 'Could not delete the report'))
          }
        }}
      />
    </div>
  )
}

export default function AutomatedReportsPage() {
  const canManage = useCan('reports.export')
  const { data: status } = useAutomationStatus()
  const { data: reportList, isLoading } = useAutomatedReports()
  const { data: campaignData } = useReportCampaigns()
  const reports = useMemo(() => reportList ?? [], [reportList])

  const [tab, setTab] = useState('email')
  const [selected, setSelected] = useState(undefined) // undefined = first saved report
  const [draft, setDraft] = useState({ n: 0, overrides: {} })
  const [viewing, setViewing] = useState(null)

  const activeId = selected === undefined ? (reports[0]?.id ?? null) : selected
  const active = reports.find((r) => r.id === activeId) ?? null
  const alertRecipients = useMemo(() => [...new Set(
    reports.filter((r) => r.enabled && r.alerts_enabled).flatMap((r) => r.recipients)
  )], [reports])

  const startNew = (overrides = {}) => {
    setSelected(null)
    setDraft((d) => ({ n: d.n + 1, overrides }))
  }
  const scheduleDaily = (recipients) => {
    const daily = reports.find((r) => r.frequency === 'daily')
    setTab('email')
    if (daily) {
      setSelected(daily.id)
      toast('Opened your daily summary')
      return
    }
    startNew({ name: 'Daily Ads Performance Summary', frequency: 'daily', recipients })
    toast('Daily summary ready: check the details, then Save & Activate', { icon: '🗓️' })
  }

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: 'Reports', to: '/reports' }, { label: 'Automated Reports' }]} />
      <div>
        <h1 className="text-[1.75rem] font-bold leading-tight text-text-primary">Automated Reports &amp; Alerts</h1>
        <p className="mt-1 text-sm text-text-secondary">Get your ads performance reports automatically via email at your preferred frequency.</p>
      </div>

      {status && !status.meta_configured && (
        <Banner tone="red">Meta Ads isn&apos;t connected on the server, so reports can&apos;t fetch performance data yet.</Banner>
      )}
      {status && !status.email_configured && (
        <Banner>
          Email sending isn&apos;t set up on the server yet. Reports are still built and logged in Report History,
          but they can&apos;t be delivered until an administrator adds the SMTP email settings.
        </Banner>
      )}
      {status && !status.ai_configured && (
        <Banner>AI isn&apos;t set up on the server, so reports will include automatic notes instead of AI summaries.</Banner>
      )}

      <RadixTabs.Root value={tab} onValueChange={setTab} className="space-y-5">
        <RadixTabs.List aria-label="Automated reports sections" className="inline-flex flex-wrap gap-1 rounded-xl border border-border-default bg-white p-1 shadow-card">
          <RadixTabs.Trigger value="email" className={TAB_CLS}><Mail size={17} aria-hidden="true" />Email Reports</RadixTabs.Trigger>
          <RadixTabs.Trigger value="alerts" className={TAB_CLS}><Bell size={17} aria-hidden="true" />Alert Rules</RadixTabs.Trigger>
          <RadixTabs.Trigger value="history" className={TAB_CLS}><History size={17} aria-hidden="true" />Report History</RadixTabs.Trigger>
        </RadixTabs.List>

        <RadixTabs.Content value="email" className="outline-none">
          {isLoading ? (
            <div className="h-96 animate-pulse rounded-2xl bg-slate-100" aria-label="Loading" />
          ) : (
            <Editor
              key={active?.id ?? `new-${draft.n}`}
              report={active}
              overrides={draft.overrides}
              reports={reports}
              canManage={canManage}
              options={status}
              campaigns={campaignData?.campaigns ?? []}
              activeCount={campaignData?.active_count}
              onSelect={setSelected}
              onNew={() => startNew()}
              onSaved={setSelected}
              onDaily={scheduleDaily}
              onAlerts={() => setTab('alerts')}
              onViewAll={() => setTab('history')}
              onOpenDelivery={setViewing}
            />
          )}
        </RadixTabs.Content>
        <RadixTabs.Content value="alerts" className="outline-none">
          <AlertRulesTab options={status} alertRecipients={alertRecipients} canManage={canManage} />
        </RadixTabs.Content>
        <RadixTabs.Content value="history" className="outline-none">
          <HistoryTab onOpen={setViewing} />
        </RadixTabs.Content>
      </RadixTabs.Root>

      <DeliveryViewer id={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}
