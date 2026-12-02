import { useForm, Controller } from 'react-hook-form'
import { useMutation } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../components/ui/Button'
import Tooltip from '../../components/ui/Tooltip'
import client from '../../api/client'
import { SectionCard, FieldRow, SelectInput, NumberInput, ToggleRow, ChipSelect } from './fields'

// The AI & analysis settings sections. Form fields, defaults and the
// PATCH /api/settings save calls are unchanged from the original page.

function useSaveSettings(section) {
  return useMutation({
    mutationFn: (body) => client.patch('/api/settings', { section, ...body }).then((r) => r.data),
    onSuccess: () => toast.success('Settings saved'),
    onError: () => toast.error('Failed to save settings'),
  })
}

function FormFooter({ children }) {
  return <div className="border-t border-slate-100 pt-4">{children}</div>
}

// ── AI Model Configuration ────────────────────────────────────────────────────

export function AIModelSection() {
  const { mutate, isPending } = useSaveSettings('ai_model')
  const { register, control, handleSubmit, watch } = useForm({
    defaultValues: {
      primaryModel:        'gpt-4o',
      visionModel:         'gpt-4o-vision',
      temperature:         0.2,
      maxTokens:           1500,
      highConfidence:      70,
      medConfidence:       40,
      autoApproveHigh:     true,
      autoFlagLow:         true,
    },
  })
  const temp = watch('temperature')

  return (
    <SectionCard
      title="AI Model Configuration"
      subtitle="Configure the AI models and parameters used for ad analysis."
    >
      <form onSubmit={handleSubmit(mutate)} className="space-y-5">
        <FieldRow label="Primary AI Model">
          <div className="flex items-center gap-2">
            <SelectInput {...register('primaryModel')} className="flex-1">
              <option value="gpt-4o">OpenAI GPT-4o</option>
              <option value="gpt-4-turbo">OpenAI GPT-4 Turbo</option>
              <option value="claude-3-opus">Claude 3 Opus</option>
            </SelectInput>
            <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
              Active
            </span>
          </div>
        </FieldRow>

        <FieldRow label="Vision Model">
          <SelectInput {...register('visionModel')}>
            <option value="gpt-4o-vision">GPT-4o Vision</option>
            <option value="gpt-4-vision-preview">GPT-4 Vision Preview</option>
          </SelectInput>
        </FieldRow>

        <div className="grid gap-5 sm:grid-cols-2">
          <FieldRow label="Temperature" helper="Lower values = more consistent results">
            <NumberInput step="0.1" min="0" max="1" {...register('temperature', { valueAsNumber: true })} />
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[11px] text-text-tertiary">0</span>
              <Controller
                control={control}
                name="temperature"
                render={({ field }) => (
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={field.value}
                    onChange={(e) => field.onChange(parseFloat(e.target.value))}
                    className="flex-1 accent-primary-600"
                    aria-label="Temperature"
                  />
                )}
              />
              <span className="text-[11px] text-text-tertiary">1.0</span>
              <span className="w-8 text-right text-[11px] font-medium text-text-primary">{Number(temp).toFixed(2)}</span>
            </div>
          </FieldRow>

          <FieldRow label="Max Tokens" helper="Maximum tokens per analysis request">
            <NumberInput {...register('maxTokens', { valueAsNumber: true })} />
          </FieldRow>
        </div>

        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold text-text-primary">Confidence Thresholds</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { key: 'highConfidence', label: 'High Confidence', suffix: '% and above', color: 'text-green-700 bg-green-50 border-green-200' },
              { key: 'medConfidence',  label: 'Medium Confidence', suffix: '% to 69%',  color: 'text-amber-700 bg-amber-50 border-amber-200' },
              { key: 'lowLabel',       label: 'Low Confidence',   static: 'Below 40%',  color: 'text-red-700 bg-red-50 border-red-200' },
            ].map(({ key, label, suffix, static: staticVal, color }) => (
              <div key={key} className={`rounded-lg border p-2.5 text-center ${color}`}>
                <p className="text-[11px] font-medium">{label}</p>
                {staticVal ? (
                  <p className="mt-0.5 text-xs font-semibold">{staticVal}</p>
                ) : (
                  <div className="mt-0.5 flex items-center justify-center gap-0.5">
                    <input
                      type="number"
                      aria-label={label}
                      className="w-10 rounded border-0 bg-transparent text-center text-xs font-semibold focus:outline-none"
                      {...register(key, { valueAsNumber: true })}
                    />
                    <span className="text-[11px]">{suffix}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-text-primary">Auto Actions</p>
          <label className="flex items-start gap-2 text-sm text-text-secondary">
            <input type="checkbox" className="mt-0.5 accent-primary-600" {...register('autoApproveHigh')} />
            Auto-approve high confidence results &ge; 70%
          </label>
          <label className="flex items-start gap-2 text-sm text-text-secondary">
            <input type="checkbox" className="mt-0.5 accent-primary-600" {...register('autoFlagLow')} />
            Auto-flag low confidence results &lt; 40% to review queue
          </label>
        </div>

        <FormFooter>
          <Button variant="primary" type="submit" loading={isPending}>Save Changes</Button>
        </FormFooter>
      </form>
    </SectionCard>
  )
}

// ── Analysis Queue ────────────────────────────────────────────────────────────

export function AnalysisQueueSection() {
  const { mutate, isPending } = useSaveSettings('queue')
  const { register, handleSubmit } = useForm({
    defaultValues: { maxConcurrent: 5, rateLimit: 60 },
  })

  return (
    <SectionCard
      title="Analysis Queue Settings"
      subtitle="Configure concurrent analysis and rate limits."
    >
      <form onSubmit={handleSubmit(mutate)} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <FieldRow label="Max Concurrent Analyses" helper="Maximum ads to analyze simultaneously">
            <NumberInput {...register('maxConcurrent', { valueAsNumber: true })} />
          </FieldRow>
          <FieldRow label="Rate Limit (Requests/Min)" helper="API requests per minute">
            <NumberInput {...register('rateLimit', { valueAsNumber: true })} />
          </FieldRow>
        </div>
        <FormFooter>
          <Button variant="primary" type="submit" loading={isPending}>Save Queue Settings</Button>
        </FormFooter>
      </form>
    </SectionCard>
  )
}

// ── Analysis Preferences ──────────────────────────────────────────────────────

const HOOK_OPTS   = ['Pain Point', 'Benefit', 'Curiosity', 'Price/Discount', 'How To', 'Social Proof', 'Other']
const ANGLE_OPTS  = ['Quality', 'Price', 'Speed', 'Convenience', 'Innovation', 'Trust', 'Sustainability', 'Other']
const OFFER_OPTS  = ['Discount', 'Bundle', 'Free Shipping', 'BOGO', 'Limited Time', 'Guarantee', 'Other']
const LANG_OPTS   = ['English (US)', 'English (UK)', 'Spanish', 'French', 'German', 'Portuguese']

export function AnalysisPrefsSection() {
  const { mutate, isPending } = useSaveSettings('analysis_prefs')
  const { control, handleSubmit } = useForm({
    defaultValues: {
      hookTypes:       ['Pain Point', 'Benefit', 'Curiosity', 'Price/Discount', 'How To', 'Social Proof', 'Other'],
      angleTypes:      ['Quality', 'Price', 'Speed', 'Convenience', 'Innovation', 'Trust', 'Sustainability', 'Other'],
      offerTypes:      ['Discount', 'Bundle', 'Free Shipping', 'BOGO', 'Limited Time', 'Guarantee', 'Other'],
      formatDetection: true,
      audienceDetect:  true,
      language:        'English (US)',
    },
  })

  return (
    <SectionCard
      title="Analysis Preferences"
      subtitle="Customize how ads are analyzed and categorized."
    >
      <form onSubmit={handleSubmit(mutate)} className="space-y-5">
        <FieldRow label="Hook Classification">
          <Controller control={control} name="hookTypes"
            render={({ field }) => <ChipSelect value={field.value} onChange={field.onChange} options={HOOK_OPTS} />} />
        </FieldRow>

        <FieldRow label="Angle Classification">
          <Controller control={control} name="angleTypes"
            render={({ field }) => <ChipSelect value={field.value} onChange={field.onChange} options={ANGLE_OPTS} />} />
        </FieldRow>

        <FieldRow label="Offer Type Detection">
          <Controller control={control} name="offerTypes"
            render={({ field }) => <ChipSelect value={field.value} onChange={field.onChange} options={OFFER_OPTS} />} />
        </FieldRow>

        <div className="space-y-4 border-t border-slate-100 pt-4">
          <Controller control={control} name="formatDetection"
            render={({ field }) => (
              <ToggleRow
                label="Enable Creative Format Detection"
                sub="Detect the format and style of ad creatives"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller control={control} name="audienceDetect"
            render={({ field }) => (
              <ToggleRow
                label="Enable Audience Type Detection"
                sub="Detect target audience from ad content"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>

        <FieldRow label="Language for Analysis">
          <Controller control={control} name="language"
            render={({ field }) => (
              <SelectInput value={field.value} onChange={field.onChange}>
                {LANG_OPTS.map((l) => <option key={l} value={l}>{l}</option>)}
              </SelectInput>
            )}
          />
        </FieldRow>

        <FormFooter>
          <Button variant="primary" type="submit" loading={isPending}>Save Preferences</Button>
        </FormFooter>
      </form>
    </SectionCard>
  )
}

// ── Export Settings ───────────────────────────────────────────────────────────

export function ExportSection() {
  const { mutate, isPending } = useSaveSettings('export')
  const { register, control, handleSubmit } = useForm({
    defaultValues: { format: 'csv', includeImages: true, maxRecords: 5000 },
  })

  return (
    <SectionCard title="Export Settings" subtitle="Configure default export options.">
      <form onSubmit={handleSubmit(mutate)} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <FieldRow label="Default Export Format">
            <SelectInput {...register('format')}>
              <option value="csv">CSV</option>
              <option value="xlsx">Excel (XLSX)</option>
              <option value="json">JSON</option>
            </SelectInput>
          </FieldRow>

          <FieldRow label="Max Records Per Export">
            <NumberInput {...register('maxRecords', { valueAsNumber: true })} />
          </FieldRow>
        </div>

        <Controller control={control} name="includeImages"
          render={({ field }) => (
            <ToggleRow label="Include Images in Export" checked={field.value} onChange={field.onChange} />
          )}
        />

        <FormFooter>
          <Button variant="primary" type="submit" loading={isPending}>Save Export Settings</Button>
        </FormFooter>
      </form>
    </SectionCard>
  )
}

// ── Data & Processing ─────────────────────────────────────────────────────────

export function DataProcessingSection() {
  const { mutate, isPending } = useSaveSettings('data')
  const { register, control, handleSubmit } = useForm({
    defaultValues: {
      reanalysis:    'low_confidence',
      deduplication: 'high',
      retention:     '12_months',
      imageQuality:  'high',
      autoCleanup:   false,
    },
  })

  return (
    <SectionCard title="Data & Processing" subtitle="Manage data processing and storage settings.">
      <form onSubmit={handleSubmit(mutate)} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <FieldRow label="Ad Re-analysis">
            <SelectInput {...register('reanalysis')}>
              <option value="low_confidence">Re-analyze low confidence ads only</option>
              <option value="all">Re-analyze all ads</option>
              <option value="never">Never re-analyze</option>
            </SelectInput>
          </FieldRow>

          <FieldRow label="Duplicate Detection">
            <SelectInput {...register('deduplication')}>
              <option value="high">High (Strict)</option>
              <option value="medium">Medium</option>
              <option value="low">Low (Permissive)</option>
            </SelectInput>
          </FieldRow>

          <FieldRow label="Data Retention">
            <SelectInput {...register('retention')}>
              <option value="3_months">3 Months</option>
              <option value="6_months">6 Months</option>
              <option value="12_months">12 Months</option>
              <option value="24_months">24 Months</option>
              <option value="forever">Forever</option>
            </SelectInput>
          </FieldRow>

          <FieldRow label="Image Storage Quality">
            <SelectInput {...register('imageQuality')}>
              <option value="high">High (Original)</option>
              <option value="medium">Medium (Compressed)</option>
              <option value="low">Low (Thumbnail Only)</option>
            </SelectInput>
          </FieldRow>
        </div>

        <Controller control={control} name="autoCleanup"
          render={({ field }) => (
            <ToggleRow
              label="Auto Cleanup"
              sub="Remove archived data to save storage"
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />

        <FormFooter>
          <Button variant="primary" type="submit" loading={isPending}>Save Settings</Button>
        </FormFooter>
      </form>
    </SectionCard>
  )
}

// ── System Information ────────────────────────────────────────────────────────

const INFO_ROWS = [
  { label: 'AI Credits Used',      value: '7,200 / 10,000' },
  { label: 'Member Since',         value: 'Apr 15, 2026'   },
  { label: 'Last System Update',   value: 'May 7, 2026, 10:30 AM' },
  { label: 'Version',              value: 'v1.4.0'         },
]

export function SystemInfoSection() {
  return (
    <SectionCard title="System Information">
      <div className="divide-y divide-slate-100">
        <div className="flex items-center justify-between py-3 text-sm first:pt-0">
          <span className="text-text-secondary">Current Plan</span>
          <span className="rounded-full bg-primary-100 px-2.5 py-0.5 text-xs font-semibold text-primary-700">Pro</span>
        </div>

        {INFO_ROWS.map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between py-3 text-sm">
            <span className="text-text-secondary">{label}</span>
            <span className="font-medium text-text-primary">{value}</span>
          </div>
        ))}

        <div className="pt-4">
          <Tooltip content="Coming soon">
            <span tabIndex={0} className="inline-flex rounded-btn">
              <Button variant="outline" icon={RefreshCw} disabled className="pointer-events-none">
                Check for Updates
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>
    </SectionCard>
  )
}
