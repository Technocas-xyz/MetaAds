/**
 * Integration tests for the Users & Access page: listing, search, paging,
 * role filter from the Roles tab, and saving feature access.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from '../../test/utils'
import UsersPage from '../../features/users/UsersPage'
import { usersSeed } from '../../api/_fixtures/users'
import { effectivePermissions } from '../../lib/access'

const asApi = (u) => ({
  ...u,
  status: u.is_active ? 'Active' : 'Inactive',
  permissions: effectivePermissions(u),
  custom_permissions: u.permissions !== null && u.role !== 'admin',
})

const updateUser = vi.fn((id, body) => Promise.resolve({ id, ...body }))
const createUser = vi.fn((body) => Promise.resolve({ user: { id: 'u-new', ...body }, temporary_password: null }))

vi.mock('../../api/users', () => ({
  listUsers: () => Promise.resolve(usersSeed.map(asApi)),
  updateUser: (...a) => updateUser(...a),
  createUser: (...a) => createUser(...a),
  resetUserPassword: vi.fn(),
  deleteUser: vi.fn(),
  getMe: vi.fn(),
}))

beforeEach(() => { updateUser.mockClear(); createUser.mockClear() })

describe('UsersPage', () => {
  it('lists the first page of users with totals', async () => {
    render(<UsersPage />, { initialEntries: ['/users'] })
    expect(await screen.findByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('Total Users').previousSibling).toHaveTextContent('12')
    expect(screen.getByText(/Showing 1–5 of/)).toBeInTheDocument()
    expect(screen.queryByText('Priya Nair')).not.toBeInTheDocument()
  })

  it('searches by name or email and clears', async () => {
    render(<UsersPage />, { initialEntries: ['/users'] })
    await screen.findByText('John Doe')
    await userEvent.type(screen.getByPlaceholderText(/search users/i), 'priya')
    await waitFor(() => {
      expect(screen.getByText('Priya Nair')).toBeInTheDocument()
      expect(screen.queryByText('John Doe')).not.toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /^clear$/i }))
    expect(await screen.findByText('John Doe')).toBeInTheDocument()
  })

  it('pages through users', async () => {
    render(<UsersPage />, { initialEntries: ['/users'] })
    await screen.findByText('John Doe')
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText('Priya Nair')).toBeInTheDocument()
    expect(screen.getByText(/Showing 6–10 of/)).toBeInTheDocument()
  })

  it('filters by role from the Roles tab', async () => {
    render(<UsersPage />, { initialEntries: ['/users'] })
    await screen.findByText('John Doe')
    await userEvent.click(screen.getByRole('tab', { name: 'Roles' }))
    const viewerCard = screen.getAllByText('Viewer')[0].closest('div.flex.flex-col')
    await userEvent.click(within(viewerCard).getByRole('button', { name: 'View users' }))
    await waitFor(() => {
      expect(screen.getByText('Emma Wilson')).toBeInTheDocument()
      expect(screen.queryByText('John Doe')).not.toBeInTheDocument()
    })
  })

  it('saves feature access from the edit panel', async () => {
    render(<UsersPage />, { initialEntries: ['/users'] })
    await userEvent.click(await screen.findByRole('button', { name: /^Sarah Smith/ }))
    expect(await screen.findByText('Edit User Access')).toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Delete campaigns'))
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(updateUser).toHaveBeenCalled())
    const [id, body] = updateUser.mock.calls[0]
    expect(id).toBe('u-3')
    expect(body.role).toBe('campaign_manager')
    expect(body.permissions).not.toContain('my_ads.delete')
    expect(body.permissions).toContain('my_ads.edit')
  })

  it('creates a user with username, password, role and custom access', async () => {
    render(<UsersPage />, { initialEntries: ['/users'] })
    await screen.findByText('John Doe')
    await userEvent.click(screen.getByRole('button', { name: /invite user/i }))
    expect(await screen.findByRole('heading', { name: 'Create User' })).toBeInTheDocument()

    // Validation: nothing filled in
    await userEvent.click(screen.getByRole('button', { name: 'Create User' }))
    expect(await screen.findByText('Full name is required')).toBeInTheDocument()
    expect(createUser).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText(/full name/i), 'Alex Carter')
    expect(screen.getByLabelText(/^username/i)).toHaveValue('alexcarter')
    await userEvent.type(screen.getByLabelText(/^email/i), 'alex@decoinks.com')
    await userEvent.type(screen.getByLabelText(/^password/i), 'secret123')

    // Viewer defaults + Analytics
    await userEvent.click(screen.getByLabelText('Analytics access'))
    await userEvent.click(screen.getByRole('button', { name: 'Create User' }))

    await waitFor(() => expect(createUser).toHaveBeenCalled())
    const [body] = createUser.mock.calls[0]
    expect(body).toMatchObject({
      name: 'Alex Carter', email: 'alex@decoinks.com', username: 'alexcarter', password: 'secret123', role: 'viewer',
    })
    expect(body.permissions).toEqual(['dashboard.view', 'analytics.view', 'reports.view'])
  })
})
