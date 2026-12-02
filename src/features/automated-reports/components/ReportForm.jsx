import { useMemo } from 'react'
import { Check, ChevronDown, Clock, Globe, Info, Mail } from 'lucide-react'
import Button from '../../../components/ui/Button'
import Tooltip from '../../../components/ui/Tooltip'
import { Toggle } from '../../settings/fields'
import CampaignPicker from './CampaignPicker'
import RecipientsInput from './RecipientsInput'
import { FALLBACK_FREQUENCIES, FALLBACK_TEMPLATES, METRICS, TEMPLATE_HELP, timeZoneOptions } from '../utils'

const LABEL = 'mb-1.5 block text-sm font-semibold text-text-primary'

function Req() {
  return <span className="text-danger-600" aria-hidden="true"> *</span>
}

function IconSelect({ id, icon: Icon, value, onChange, children, disabled, selectRef }) {
  return (
    <div className="relative">
      <Icon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
      <select
        id={id}
        ref={selectRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="h-11 w-full appearance-none truncate rounded-xl border border-border-default bg-white pl-10 pr-9 text-[13px] font-medium text-text-primary outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-60"
      >
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
    </div>
  )
}

export default function ReportForm({
  form, setForm, options, campaigns, activeCount, canManage, onSave, onTest, saving, testing,
  recipientsRef, templateRef, switcher, error,
}) {
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const zones = useMemo(() => {
    const list = timeZoneOptions()
    return list.some((z) => z.value === form.timezone) ? list : [{ value: form.timezone, label: form.timezone }, ...list]
  }, [form.timezone])
  const frequencies = options?.frequencies ?? FALLBACK_FREQUENCIES
  const templates = options?.templates ?? FALLBACK_TEMPLATES
  const toggleMetric = (key) => setForm((f) => ({
    ...f,
    metrics: f.metrics.includes(key) ? f.metrics.filter((m) => m !== key) : METRICS.map((m) => m.key).filter((k) => k === key || f.metrics.includes(k)),
  }))
  const off = !canManage

  return (
    <section className="rounded-2xl border border-border-default bg-white p-5 shadow-card" aria-labelledby="report-form-title">
      <div className="flex items-start justify-between gap-3">
        <h2 id="report-form-title" className="text-[17px] font-bold text-text-primary">
          {form.id ? 'Edit Automated Report' : 'Create Automated Report'}
        </h2>
        <label className="flex items-center gap-2.5 text-[13px] font-medium text-text-primary">
          <Toggle checked={form.enabled} onChange={off ? () => {} : set('enabled')} label="Enable Report" />
          Enable Report
        </label>
      </div>
      {switcher}

      <fieldset disabled={off} className="mt-4 space-y-4">
        <div>
          <label htmlFor="ar-name" className={LABEL}>Report Name<Req /></label>
          <input
            id="ar-name"
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            maxLength={255}
            className="h-11 w-full rounded-xl border border-border-default px-3.5 text-[13px] text-text-primary outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ar-frequency" className={LABEL}>Frequency</label>
            <IconSelect id="ar-frequency" icon={Clock} value={form.frequency} onChange={set('frequency')} disabled={off}>
              {frequencies.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </IconSelect>
          </div>
          <div>
            <label htmlFor="ar-timezone" className={LABEL}>Time Zone</label>
            <IconSelect id="ar-timezone" icon={Globe} value={form.timezone} onChange={set('timezone')} disabled={off}>
              {zones.map((z) => <option key={z.value} value={z.value} title={z.title}>{z.label}</option>)}
            </IconSelect>
          </div>
        </div>

        <div>
          <p className={LABEL} id="ar-recipients-label">Recipients<Req /></p>
          <RecipientsInput
            ref={recipientsRef}
            value={form.recipients}
            onChange={set('recipients')}
            disabled={off}
            invalid={error === 'Add at least one recipient'}
          />
        </div>

        <div>
          <p className={LABEL}>Select Campaigns</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2" role="radiogroup" aria-label="Select campaigns">
            {[['all', 'All Active Campaigns'], ['specific', 'Select Specific Campaigns']].map(([v, lbl]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2 text-[13px] text-text-primary">
                <input
                  type="radio"
                  name="campaign_scope"
                  value={v}
                  checked={form.campaign_scope === v}
                  onChange={() => set('campaign_scope')(v)}
                  className="h-4 w-4 accent-primary-600"
                />
                {lbl}
              </label>
            ))}
            {activeCount != null && (
              <span className="ml-auto rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                {activeCount} Active Campaign{activeCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          {form.campaign_scope === 'specific' && (
            <CampaignPicker
              campaigns={campaigns}
              campaignIds={form.campaign_ids}
              adIds={form.ad_ids}
              disabled={off}
              onChange={(sel) => setForm((f) => ({ ...f, ...sel }))}
            />
          )}
        </div>

        <div>
          <p className={LABEL}>Metrics to Include</p>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border-default bg-border-default sm:grid-cols-[1fr_1.1fr_1.75fr_0.8fr]">
            {METRICS.map((m) => (
              <label
                key={m.key}
                className="flex cursor-pointer items-center gap-2.5 bg-white px-3 py-2.5 text-[13px] text-text-primary hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={form.metrics.includes(m.key)}
                  onChange={() => toggleMetric(m.key)}
                  className="h-4 w-4 shrink-0 rounded accent-primary-600"
                />
                <span className="whitespace-nowrap leading-tight">{m.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
              AI Summary &amp; Recommendation
              <Tooltip content="AI explains how each ad is doing, what changed, and what to consider. It never changes your ads.">
                <span tabIndex={0} className="inline-flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary-500" aria-label="About AI summaries">
                  <Info size={14} className="text-text-secondary" aria-hidden="true" />
                </span>
              </Tooltip>
            </p>
            <p className="text-xs text-text-secondary">Include an AI-generated performance summary and recommended actions.</p>
          </div>
          <Toggle checked={form.ai_enabled} onChange={set('ai_enabled')} label="AI Summary & Recommendation" />
        </div>

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-text-primary">Smart Alerts</p>
            <p className="text-xs text-text-secondary">Also email these recipients when one of your Alert Rules is triggered.</p>
          </div>
          <Toggle checked={form.alerts_enabled} onChange={set('alerts_enabled')} label="Smart Alerts" />
        </div>

        <div>
          <label htmlFor="ar-template" className={LABEL}>Email Template</label>
          <IconSelect id="ar-template" icon={Mail} value={form.template} onChange={set('template')} disabled={off} selectRef={templateRef}>
            {templates.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </IconSelect>
          <p className="mt-1 text-xs text-text-tertiary">{TEMPLATE_HELP[form.template]}</p>
        </div>
      </fieldset>

      {error && <p className="mt-4 text-sm text-danger-600" role="alert">{error}</p>}

      {canManage ? (
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <Button size="lg" variant="outline" icon={Mail} onClick={onTest} loading={testing} className="px-6">
            Send Test Email
          </Button>
          <Button size="lg" icon={Check} onClick={onSave} loading={saving} className="px-6 font-semibold">
            {form.enabled ? 'Save & Activate' : 'Save'}
          </Button>
        </div>
      ) : (
        <p className="mt-5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-text-secondary">
          You can view automated reports. Ask an administrator for &quot;Export reports&quot; access to change them.
        </p>
      )}
    </section>
  )
}
