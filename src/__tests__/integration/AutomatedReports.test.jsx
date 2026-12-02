/**
 * Automated Reports & Alerts page: preview, recipients, save, test email,
 * specific campaigns, alert rules.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from '../../test/utils'
import AutomatedReportsPage from '../../features/automated-reports/AutomatedReportsPage'
import { CAMPAIGNS, sampleReport } from '../../api/_fixtures/automatedReports'
import { formProblem, defaultForm, historyTime } from '../../features/automated-reports/utils'

const api = vi.hoisted(() => ({
  canManage: true,
  saved: [],
  save: vi.fn(),
  test: vi.fn(),
  preview: vi.fn(),
  saveRule: vi.fn(),
}))

vi.mock('../../hooks/useCan', () => ({ default: () => api.canManage }))

vi.mock('../../api/automatedReports', () => ({
  getAutomationStatus: () => Promise.resolve({
    email_configured: false, meta_configured: true, ai_configured: true,
    frequencies: [{ value: 'hourly', label: 'Every Hour' }, { value: 'daily', label: 'Daily (9:00 AM)' }],
    templates: [{ value: 'professional', label: 'Professional (Recommended)' }, { value: 'compact', label: 'Compact' }],
    alert_metrics: [{ value: 'cpl', label: 'CPL' }, { value: 'spend', label: 'Ad Spend' }],
    alert_operators: [{ value: 'gt', label: 'above' }, { value: 'rise_pct', label: 'rose by at least' }],
  }),
  listReportCampaigns: () => Promise.resolve({ campaigns: CAMPAIGNS, active_count: 4 }),
  listAutomatedReports: () => Promise.resolve(api.saved),
  saveAutomatedReport: (b) => api.save(b),
  deleteAutomatedReport: vi.fn(),
  previewReport: (b) => api.preview(b),
  sendTestReport: (b) => api.test(b),
  listDeliveries: () => Promise.resolve({ items: [], total: 0 }),
  getDelivery: vi.fn(),
  listAlertRules: () => Promise.resolve([]),
  saveAlertRule: (b) => api.saveRule(b),
  deleteAlertRule: vi.fn(),
  checkAlertRulesNow: vi.fn(),
}))

beforeEach(() => {
  api.canManage = true
  api.saved = []
  api.preview.mockReset().mockImplementation((b) => Promise.resolve(sampleReport(b)))
  api.save.mockReset().mockImplementation((b) => Promise.resolve({ ...b, id: 'rep-1', next_run_at: new Date().toISOString() }))
  api.test.mockReset().mockImplementation((b) => Promise.resolve({ status: 'sent', recipients: b.recipients }))
  api.saveRule.mockReset().mockImplementation((b) => Promise.resolve({ ...b, id: 'rule-1' }))
})

const renderPage = () => render(<AutomatedReportsPage />, { initialEntries: ['/reports/automated'] })

async function addRecipient(email) {
  await userEvent.type(screen.getByLabelText('Add recipient email'), `${email}{Enter}`)
}

describe('AutomatedReportsPage', () => {
  it('shows a live preview with KPIs, campaigns and the AI summary', async () => {
    renderPage()
    expect(await screen.findByText('Campaign Performance')).toBeInTheDocument()
    expect(screen.getByText('Custom T-Shirts – Sales')).toBeInTheDocument()
    expect(screen.getByText('AI Performance Summary')).toBeInTheDocument()
    expect(screen.getByText('4 Active Campaigns')).toBeInTheDocument()
    expect(screen.getByText(/Email sending isn.t set up on the server/)).toBeInTheDocument()
  })

  it('requires a recipient, then saves the report with the chosen settings', async () => {
    renderPage()
    await screen.findByText('Campaign Performance')
    await userEvent.click(screen.getByRole('button', { name: 'Save & Activate' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Add at least one recipient')
    expect(api.save).not.toHaveBeenCalled()

    await addRecipient('Hassu@Decoinks.com')
    await addRecipient('not-an-email')
    expect(screen.getByRole('alert')).toHaveTextContent('isn\'t a valid email')
    await userEvent.clear(screen.getByLabelText('Add recipient email'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'CPM' }))
    await userEvent.selectOptions(screen.getByLabelText('Frequency'), 'daily')
    await userEvent.click(screen.getByRole('switch', { name: 'AI Summary & Recommendation' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save & Activate' }))

    await waitFor(() => expect(api.save).toHaveBeenCalled())
    const body = api.save.mock.calls[0][0]
    expect(body.recipients).toEqual(['hassu@decoinks.com'])
    expect(body.metrics).not.toContain('cpm')
    expect(body).toMatchObject({ frequency: 'daily', ai_enabled: false, enabled: true, campaign_scope: 'all' })
  })

  it('sends a test email to the recipients', async () => {
    renderPage()
    await screen.findByText('Campaign Performance')
    await addRecipient('team@decoinks.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send Test Email' }))
    await waitFor(() => expect(api.test).toHaveBeenCalled())
    expect(api.test.mock.calls[0][0].recipients).toEqual(['team@decoinks.com'])
    expect(api.test.mock.calls[0][0].id).toBeUndefined()
  })

  it('limits the report to selected campaigns', async () => {
    renderPage()
    await screen.findByText('Campaign Performance')
    await userEvent.click(screen.getByRole('radio', { name: 'Select Specific Campaigns' }))
    await userEvent.click(screen.getByRole('button', { name: /Choose campaigns/ }))
    await userEvent.click(await screen.findByRole('checkbox', { name: /DTF Transfers – Leads/ }))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Refresh Preview' }))
    await waitFor(() => expect(api.preview).toHaveBeenLastCalledWith(expect.objectContaining({
      campaign_scope: 'specific', campaign_ids: ['c2'],
    })))
    const table = (await screen.findByText('Campaign Performance')).nextElementSibling
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(2)) // header + DTF
  })

  it('creates an alert rule', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('tab', { name: /Alert Rules/ }))
    expect(await screen.findByText(/No one will receive alerts yet/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'New Rule' }))
    await userEvent.type(screen.getByLabelText('Rule name'), 'High CPL')
    await userEvent.type(screen.getByLabelText('Amount'), '12.5')
    await userEvent.click(screen.getByRole('button', { name: 'Create Rule' }))
    await waitFor(() => expect(api.saveRule).toHaveBeenCalled())
    expect(api.saveRule.mock.calls[0][0]).toMatchObject({
      name: 'High CPL', metric: 'cpl', operator: 'gt', threshold: 12.5, level: 'ad',
    })
  })
})

describe('automated report helpers', () => {
  it('validates the form', () => {
    const f = defaultForm()
    expect(formProblem(f)).toBeNull()
    expect(formProblem(f, { forSave: true })).toBe('Add at least one recipient')
    expect(formProblem({ ...f, enabled: false }, { forSave: true })).toBeNull()
    expect(formProblem({ ...f, metrics: [] })).toBe('Select at least one metric')
    expect(formProblem({ ...f, campaign_scope: 'specific' })).toBe('Select at least one campaign or ad')
    expect(formProblem({ ...f, name: ' ' })).toBe('Report name is required')
  })

  it('formats history times', () => {
    const now = new Date(2026, 11, 2, 16, 0)
    expect(historyTime(new Date(2026, 11, 2, 15, 0).toISOString(), now)).toBe('Today, 3:00 PM')
    expect(historyTime(new Date(2026, 11, 1, 9, 30).toISOString(), now)).toBe('Yesterday, 9:30 AM')
    expect(historyTime(new Date(2026, 10, 28, 15, 0).toISOString(), now)).toBe('Nov 28, 3:00 PM')
  })
})

describe('AutomatedReportsPage without edit access', () => {
  it('is read-only for people without "Export reports"', async () => {
    api.canManage = false
    renderPage()
    await screen.findByText('Campaign Performance')
    expect(screen.queryByRole('button', { name: 'Save & Activate' })).not.toBeInTheDocument()
    expect(screen.getByText(/Ask an administrator/)).toBeInTheDocument()
  })
})
