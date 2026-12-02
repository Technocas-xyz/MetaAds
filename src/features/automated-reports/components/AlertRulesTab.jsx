import { useState } from 'react'
import { AlertTriangle, BellRing, Pencil, Plus, Trash2, Zap } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import ConfirmDialog from '../../../components/ui/ConfirmDialog'
import { Toggle } from '../../settings/fields'
import { apiError } from '../../../hooks/queries/useUsers'
import {
  useAlertRules, useCheckAlertRules, useDeleteAlertRule, useSaveAlertRule,
} from '../../../hooks/queries/useAutomatedReports'
import { historyTime } from '../utils'

const LEVELS = [
  { value: 'ad', label: 'Each ad' },
  { value: 'campaign', label: 'Each campaign' },
  { value: 'account', label: 'Account total' },
]
const RATE = ['ctr', 'cpc', 'cpm', 'cpl']
const MONEY = ['spend', 'cpc', 'cpm', 'cpl']
const INPUT = 'h-10 w-full rounded-xl border border-border-default bg-white px-3 text-[13px] text-text-primary outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20'

const EMPTY = { name: '', enabled: true, metric: 'cpl', operator: 'gt', threshold: '', level: 'ad', min_spend: 0, cooldown_hours: 6 }

function conditionText(rule, metrics, operators) {
  const metric = metrics.find((m) => m.value === rule.metric)?.label ?? rule.metric
  const op = operators.find((o) => o.value === rule.operator)?.label ?? rule.operator
  const pct = rule.operator === 'rise_pct' || rule.operator === 'drop_pct'
  const value = pct ? `${rule.threshold}%` : MONEY.includes(rule.metric) ? `$${rule.threshold}` : rule.metric === 'ctr' ? `${rule.threshold}%` : rule.threshold
  return `${metric} ${op} ${value}${pct ? ' vs the previous hour' : ''}`
}

function RuleModal({ rule, onClose, metrics, operators }) {
  const save = useSaveAlertRule()
  const [form, setForm] = useState(() => ({ ...EMPTY, ...rule }))
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const pct = form.operator === 'rise_pct' || form.operator === 'drop_pct'

  const submit = async (e) => {
    e.preventDefault()
    const threshold = Number(form.threshold)
    if (!form.name.trim()) return setError('Give the rule a name')
    if (form.threshold === '' || Number.isNaN(threshold) || threshold < 0) return setError('Enter a threshold of 0 or more')
    try {
      await save.mutateAsync({
        ...form, name: form.name.trim(), threshold,
        min_spend: Number(form.min_spend) || 0, cooldown_hours: Number(form.cooldown_hours) || 6,
      })
      toast.success(rule?.id ? 'Alert rule updated' : 'Alert rule created')
      onClose()
    } catch (err) {
      setError(apiError(err, 'Could not save the rule'))
    }
  }

  return (
    <Modal open onOpenChange={(v) => { if (!v) onClose() }} title={rule?.id ? 'Edit Alert Rule' : 'New Alert Rule'}
      description="Checked every hour against the last complete hour of Meta data.">
      <form onSubmit={submit} noValidate>
        <div className="space-y-4 px-6 py-5">
          <label className="block text-sm font-semibold text-text-primary">
            Rule name
            <input value={form.name} onChange={set('name')} placeholder="e.g. High cost per lead" className={`${INPUT} mt-1.5`} autoFocus />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-text-primary">
              Check
              <select value={form.level} onChange={set('level')} className={`${INPUT} mt-1.5`}>
                {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-primary">
              Metric
              <select value={form.metric} onChange={set('metric')} className={`${INPUT} mt-1.5`}>
                {metrics.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-primary">
              Condition
              <select value={form.operator} onChange={set('operator')} className={`${INPUT} mt-1.5`}>
                {operators.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-primary">
              {pct ? 'Change (%)' : MONEY.includes(form.metric) ? 'Amount' : form.metric === 'ctr' ? 'CTR (%)' : 'Value'}
              <input type="number" min="0" step="any" value={form.threshold} onChange={set('threshold')} className={`${INPUT} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold text-text-primary">
              Ignore if hourly spend is under
              <input type="number" min="0" step="any" value={form.min_spend} onChange={set('min_spend')} className={`${INPUT} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold text-text-primary">
              Don&apos;t repeat for (hours)
              <input type="number" min="1" max="168" value={form.cooldown_hours} onChange={set('cooldown_hours')} className={`${INPUT} mt-1.5`} />
            </label>
          </div>
          {RATE.includes(form.metric) && (
            <p className="text-xs text-text-tertiary">Rate metrics are only checked when there were at least 100 impressions in the hour.</p>
          )}
          {error && <p className="text-sm text-danger-600" role="alert">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-border-default px-6 py-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>{rule?.id ? 'Save Rule' : 'Create Rule'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function AlertRulesTab({ options, alertRecipients, canManage }) {
  const { data: rules = [], isLoading } = useAlertRules()
  const save = useSaveAlertRule()
  const del = useDeleteAlertRule()
  const check = useCheckAlertRules()
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const metrics = options?.alert_metrics ?? []
  const operators = options?.alert_operators ?? []

  const runCheck = async () => {
    try {
      const d = await check.mutateAsync()
      if (!d) toast.success('Checked the last hour — no rules were triggered')
      else if (d.status === 'sent') toast.success(`Alert email sent (${d.summary?.triggers ?? 1} trigger${d.summary?.triggers === 1 ? '' : 's'})`)
      else toast.error(d.error || 'The alert email could not be sent')
    } catch (e) {
      toast.error(apiError(e, 'Could not check the rules'))
    }
  }

  return (
    <section className="rounded-2xl border border-border-default bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-text-primary">Alert Rules</h2>
          <p className="text-xs text-text-secondary">
            Every hour (about 25 minutes past) the last complete hour of Meta data is checked against these rules.
            Alerts are emailed to the recipients of reports that have Smart Alerts turned on.
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" icon={Zap} onClick={runCheck} loading={check.isPending} disabled={!rules.length}>Check Now</Button>
            <Button icon={Plus} onClick={() => setEditing({})}>New Rule</Button>
          </div>
        )}
      </div>

      {alertRecipients.length === 0 ? (
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          No one will receive alerts yet: save an enabled report with recipients and Smart Alerts turned on.
        </p>
      ) : (
        <p className="mt-4 text-xs text-text-secondary">Alerts go to: {alertRecipients.join(', ')}</p>
      )}

      <div className="mt-4 overflow-x-auto rounded-xl border border-border-default">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-slate-50 text-xs text-text-secondary">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Rule</th>
              <th className="px-4 py-2.5 font-semibold">Condition</th>
              <th className="px-4 py-2.5 font-semibold">Checks</th>
              <th className="px-4 py-2.5 font-semibold">Last triggered</th>
              <th className="px-4 py-2.5 font-semibold">On</th>
              {canManage && <th className="px-4 py-2.5 font-semibold"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="px-4 py-6"><div className="h-6 animate-pulse rounded bg-slate-100" /></td></tr>}
            {!isLoading && rules.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-text-secondary">
                <BellRing size={22} className="mx-auto mb-2 text-text-tertiary" aria-hidden="true" />
                No alert rules yet. Create one to get an email when, for example, cost per lead goes above a limit.
              </td></tr>
            )}
            {rules.map((r) => (
              <tr key={r.id} className="border-t border-border-default">
                <td className="px-4 py-3 font-semibold text-text-primary">{r.name}</td>
                <td className="px-4 py-3 text-text-primary">{conditionText(r, metrics, operators)}
                  {r.min_spend > 0 && <span className="block text-[11px] text-text-tertiary">when spend ≥ {r.min_spend}</span>}
                </td>
                <td className="px-4 py-3 text-text-secondary">{LEVELS.find((l) => l.value === r.level)?.label}</td>
                <td className="px-4 py-3 text-text-secondary">{r.last_triggered_at ? historyTime(r.last_triggered_at) : 'Never'}</td>
                <td className="px-4 py-3">
                  <Toggle
                    checked={r.enabled}
                    label={`Rule ${r.name} enabled`}
                    onChange={(v) => canManage && save.mutate({ ...r, enabled: v }, {
                      onError: (e) => toast.error(apiError(e, 'Could not update the rule')),
                    })}
                  />
                </td>
                {canManage && (
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`} className="rounded p-1.5 text-text-secondary hover:bg-slate-100">
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => setDeleting(r)} aria-label={`Delete ${r.name}`} className="rounded p-1.5 text-text-secondary hover:bg-red-50 hover:text-red-600">
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && <RuleModal rule={editing} onClose={() => setEditing(null)} metrics={metrics} operators={operators} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => { if (!v) setDeleting(null) }}
        title="Delete alert rule?"
        description={deleting ? `"${deleting.name}" will stop sending alerts.` : ''}
        confirmText="Delete"
        loading={del.isPending}
        onConfirm={async () => {
          try {
            await del.mutateAsync(deleting.id)
            toast.success('Alert rule deleted')
          } catch (e) {
            toast.error(apiError(e, 'Could not delete the rule'))
          }
          setDeleting(null)
        }}
      />
    </section>
  )
}
