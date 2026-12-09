
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import api from './services/api'
import {
  LayoutDashboard, ArrowLeftRight, Users, CreditCard, Settings,
  Bell, Plus, TrendingUp, Clock3, Menu, ArrowLeft,
  RefreshCw, Send, UserRound, DollarSign, Search, Play, X
} from 'lucide-react'

type Transfer = {
  id: number
  customer_id: number
  recipient_id: number
  customer_name?: string
  recipient_name?: string
  amount: string
  fee: string
  total: string
  status: string
  created_at: string
}

type Recipient = {
  id: number
  customer_id: number
  full_name?: string
  name?: string
  recipient_name?: string
  phone_number?: string
  phone?: string
  country?: string
  is_saved?: boolean
}

type PaymentScenario =
  | 'SUCCESS'
  | 'INSUFFICIENT_FUNDS'
  | 'PAYMENT_DECLINED'
  | 'PROVIDER_ERROR'
  | 'UNKNOWN_ERROR'

const CUSTOMER_IDS = [1, 2, 3, 4]

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Transfers', icon: ArrowLeftRight },
  { name: 'Recipients', icon: Users },
  { name: 'Payments', icon: CreditCard },
]

const scenarios: { value: PaymentScenario; label: string }[] = [
  { value: 'SUCCESS', label: 'Successful payment' },
  { value: 'INSUFFICIENT_FUNDS', label: 'Insufficient funds' },
  { value: 'PAYMENT_DECLINED', label: 'Payment declined' },
  { value: 'PROVIDER_ERROR', label: 'Provider error' },
  { value: 'UNKNOWN_ERROR', label: 'Unknown error' },
]

const money = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value)

const getRecipientName = (recipient: Recipient) =>
  recipient.full_name ||
  recipient.name ||
  recipient.recipient_name ||
  `Recipient #${recipient.id}`

const getCustomerName = (transfer: Transfer) =>
  transfer.customer_name || `Customer #${transfer.customer_id}`

const getTransferRecipientName = (transfer: Transfer) =>
  transfer.recipient_name || `Recipient #${transfer.recipient_id}`

const statusStyle: Record<string, string> = {
  PAID: 'bg-emerald-50 text-emerald-700',
  PENDING: 'bg-amber-50 text-amber-700',
  FAILED: 'bg-red-50 text-red-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
}

function App() {
  const [active, setActive] = useState('Dashboard')
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  // Standard transfer form
  const [customerId, setCustomerId] = useState('1')
  const [recipientId, setRecipientId] = useState('')
  const [customerRecipients, setCustomerRecipients] = useState<Recipient[]>([])
  const [recipientsLoading, setRecipientsLoading] = useState(false)
  const [amount, setAmount] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Quick Send form
  const [quickName, setQuickName] = useState('')
  const [quickPhone, setQuickPhone] = useState('')
  const [quickCountry, setQuickCountry] = useState('Zimbabwe')
  const [quickAmount, setQuickAmount] = useState('')
  const [quickSubmitting, setQuickSubmitting] = useState(false)

  // Shared form feedback
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  // Payment simulator
  const [simulatorTransfer, setSimulatorTransfer] = useState<number | null>(null)
  const [paymentScenario, setPaymentScenario] =
    useState<PaymentScenario>('SUCCESS')
  const [simulating, setSimulating] = useState(false)
  const [paymentMessage, setPaymentMessage] = useState('')
  const [paymentError, setPaymentError] = useState('')

  const loadTransfers = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const results = await Promise.all(
        CUSTOMER_IDS.map(id =>
          api.get(`/customers/${id}/transfers`).then(res => res.data)
        )
      )

      const all: Transfer[] = results.flat()

      setTransfers(
        all.sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
        )
      )
    } catch {
      setError('Unable to load transfers. Check that the API is running.')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadAllRecipients = useCallback(async () => {
    try {
      const results = await Promise.all(
        CUSTOMER_IDS.map(id =>
          api.get(`/customers/${id}/recipients`)
            .then(res => res.data)
            .catch(() => [])
        )
      )
      setRecipients(results.flat())
    } catch {
      setRecipients([])
    }
  }, [])

  useEffect(() => {
    loadTransfers()
    loadAllRecipients()
  }, [loadTransfers, loadAllRecipients])

  useEffect(() => {
    if (active !== 'New Transfer') return

    async function loadCustomerRecipients() {
      setCustomerRecipients([])
      setRecipientId('')
      setRecipientsLoading(true)
      setFormError('')

      try {
        const response = await api.get(
          `/customers/${customerId}/recipients`
        )
        const data: Recipient[] = response.data
        setCustomerRecipients(data)

        if (data.length > 0) {
          setRecipientId(String(data[0].id))
        }
      } catch {
        setFormError('Unable to load this customer’s saved recipients.')
      } finally {
        setRecipientsLoading(false)
      }
    }

    loadCustomerRecipients()
  }, [customerId, active])

  const totalVolume = transfers.reduce(
    (sum, t) => sum + Number(t.amount), 0
  )
  const totalFees = transfers.reduce(
    (sum, t) => sum + Number(t.fee), 0
  )

  const pending = transfers.filter(t => t.status === 'PENDING').length
  const paid = transfers.filter(t => t.status === 'PAID').length
  const failed = transfers.filter(t => t.status === 'FAILED').length
  const cancelled = transfers.filter(t => t.status === 'CANCELLED').length

  const amountValue = Number(amount)
  const validAmount =
    amount.trim() !== '' &&
    Number.isFinite(amountValue) &&
    amountValue >= 10 &&
    amountValue <= 1000

  const fee = validAmount ? Math.max(amountValue * 0.03, 2) : 0
  const total = validAmount ? amountValue + fee : 0

  const quickAmountValue = Number(quickAmount)
  const validQuickAmount =
    quickAmount.trim() !== '' &&
    Number.isFinite(quickAmountValue) &&
    quickAmountValue >= 10 &&
    quickAmountValue <= 1000

  const quickFee = validQuickAmount
    ? Math.max(quickAmountValue * 0.03, 2)
    : 0

  const filteredTransfers = useMemo(() => {
    const term = search.toLowerCase().trim()

    return transfers.filter(t => {
      const matchesStatus =
        statusFilter === 'ALL' || t.status === statusFilter

      const searchable = [
        `TRF-${String(t.id).padStart(5, '0')}`,
        getCustomerName(t),
        getTransferRecipientName(t),
        String(t.id),
      ].join(' ').toLowerCase()

      return matchesStatus && (!term || searchable.includes(term))
    })
  }, [transfers, search, statusFilter])

  function openPage(page: string) {
    setActive(page)
    setMobileOpen(false)
    setFormError('')
    setSuccess('')
    setPaymentError('')
    setPaymentMessage('')
  }

  async function createTransfer(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    setSuccess('')

    if (!recipientId) {
      setFormError('Please select a saved recipient.')
      return
    }

    if (!validAmount) {
      setFormError('Amount must be between $10 and $1,000.')
      return
    }

    setSubmitting(true)

    try {
      const response = await api.post('/transfers', {
        customer_id: Number(customerId),
        recipient_id: Number(recipientId),
        amount: amountValue.toFixed(2),
      })

      const transfer: Transfer = response.data

      setSuccess(
        `Transfer TRF-${String(transfer.id).padStart(5, '0')} created successfully.`
      )
      setAmount('')
      await loadTransfers()
    } catch (err: any) {
      setFormError(
        err.response?.data?.detail ||
        'Unable to create transfer. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function createQuickSend(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    setSuccess('')

    if (!quickName.trim() || !quickPhone.trim() || !quickCountry.trim()) {
      setFormError('Please complete all beneficiary details.')
      return
    }

    if (!validQuickAmount) {
      setFormError('Amount must be between $10 and $1,000.')
      return
    }

    setQuickSubmitting(true)

    try {
      const response = await api.post(
        `/customers/${customerId}/quick-send`,
        {
          full_name: quickName.trim(),
          phone_number: quickPhone.trim(),
          country: quickCountry.trim(),
          amount: quickAmountValue.toFixed(2),
        }
      )

      const transfer: Transfer = response.data

      setSuccess(
        `Quick Send created: TRF-${String(transfer.id).padStart(5, '0')}. The beneficiary was added as a one-off recipient.`
      )

      setQuickName('')
      setQuickPhone('')
      setQuickCountry('Zimbabwe')
      setQuickAmount('')

      await Promise.all([loadTransfers(), loadAllRecipients()])
    } catch (err: any) {
      setFormError(
        err.response?.data?.detail ||
        'Unable to create Quick Send. Please check the details.'
      )
    } finally {
      setQuickSubmitting(false)
    }
  }

  async function runPaymentSimulation(transferId: number) {
    setSimulating(true)
    setPaymentError('')
    setPaymentMessage('')

    try {
      const response = await api.post(
        `/transfers/${transferId}/simulate-payment`,
        { scenario: paymentScenario }
      )

      const updated: Transfer = response.data

      setPaymentMessage(
        `TRF-${String(updated.id).padStart(5, '0')} payment simulation completed. New status: ${updated.status}.`
      )

      setSimulatorTransfer(null)
      await loadTransfers()
    } catch (err: any) {
      setPaymentError(
        err.response?.data?.detail ||
        'Payment simulation failed. Confirm the API is running in development mode.'
      )
    } finally {
      setSimulating(false)
    }
  }

  async function cancelTransfer(transferId: number) {
    if (!window.confirm('Cancel this pending transfer?')) return

    setPaymentError('')
    setPaymentMessage('')

    try {
      await api.patch(`/transfers/${transferId}/cancel`)
      setPaymentMessage(
        `TRF-${String(transferId).padStart(5, '0')} was cancelled.`
      )
      await loadTransfers()
    } catch (err: any) {
      setPaymentError(
        err.response?.data?.detail || 'Unable to cancel this transfer.'
      )
    }
  }

  function TransferTable({ rows }: { rows: Transfer[] }) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-5 py-4">Transfer</th>
              <th className="px-5 py-4">Customer</th>
              <th className="px-5 py-4">Recipient</th>
              <th className="px-5 py-4">Amount</th>
              <th className="px-5 py-4">Fee</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(t => (
              <tr key={t.id} className="hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-5 py-4 font-semibold">
                  TRF-{String(t.id).padStart(5, '0')}
                </td>
                <td className="whitespace-nowrap px-5 py-4">
                  {getCustomerName(t)}
                </td>
                <td className="whitespace-nowrap px-5 py-4">
                  {getTransferRecipientName(t)}
                </td>
                <td className="whitespace-nowrap px-5 py-4 font-semibold">
                  {money(Number(t.amount))}
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                  {money(Number(t.fee))}
                </td>
                <td className="px-5 py-4">
                  <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[t.status] || 'bg-slate-100 text-slate-600'}`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-5 py-4">
                  {t.status === 'PENDING' ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setSimulatorTransfer(t.id)
                          setPaymentScenario('SUCCESS')
                          setPaymentError('')
                        }}
                        className="flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <Play size={13} /> Simulate
                      </button>
                      <button
                        onClick={() => cancelTransfer(t.id)}
                        className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">No actions</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                  No transfers found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-slate-800">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#14243a] text-white transition-transform lg:translate-x-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500">
            <ArrowLeftRight size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wider">WIREMIT</h1>
            <p className="text-[10px] tracking-[3px] text-slate-400">
              TRANSFER SERVICE
            </p>
          </div>
        </div>

        <div className="px-5 pt-8">
          <p className="mb-4 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-slate-500">
            Workspace
          </p>
          <nav className="space-y-2">
            {navigation.map(item => (
              <button
                key={item.name}
                onClick={() => openPage(item.name)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                  active === item.name
                    ? 'bg-emerald-500 text-white shadow-lg'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <item.icon size={19} />
                {item.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto border-t border-white/10 p-5">
          <button className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-400 hover:bg-white/5">
            <Settings size={19} /> Settings
          </button>
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 font-bold text-emerald-400">
              W
            </div>
            <div>
              <p className="text-sm font-semibold">Wiremit Admin</p>
              <p className="text-xs text-slate-400">Development account</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <main className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur md:px-9">
          <div className="flex items-center gap-3">
            <button className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu />
            </button>
            <div>
              <h2 className="text-lg font-bold">{active}</h2>
              <p className="hidden text-xs text-slate-400 sm:block">
                Wiremit / {active}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                loadTransfers()
                loadAllRecipients()
              }}
              className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={18} />
            </button>
            <button className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500">
              <Bell size={18} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-500" />
            </button>
            <button
              onClick={() => openPage('New Transfer')}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700"
            >
              <Plus size={17} />
              <span className="hidden sm:inline">New transfer</span>
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-8 p-5 md:p-9">
          {(error || paymentError || paymentMessage) && (
            <div className={`flex items-start justify-between gap-4 rounded-xl border p-4 text-sm ${
              error || paymentError
                ? 'border-red-100 bg-red-50 text-red-700'
                : 'border-emerald-100 bg-emerald-50 text-emerald-700'
            }`}>
              <span>{error || paymentError || paymentMessage}</span>
              <button
                onClick={() => {
                  setError('')
                  setPaymentError('')
                  setPaymentMessage('')
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Dashboard */}
          {active === 'Dashboard' && (
            <>
              <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-emerald-600">OVERVIEW</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                    Good afternoon, Admin
                  </h1>
                  <p className="mt-2 text-sm text-slate-500">
                    Here's what's happening with your transfers today.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-500">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
                  API connected
                </div>
              </section>

              <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Total transfers', value: loading ? '...' : transfers.length, icon: ArrowLeftRight, color: 'bg-blue-50 text-blue-600', note: 'All recorded transfers' },
                  { label: 'Transfer volume', value: loading ? '...' : money(totalVolume), icon: TrendingUp, color: 'bg-emerald-50 text-emerald-600', note: 'Principal amounts' },
                  { label: 'Total fees', value: loading ? '...' : money(totalFees), icon: CreditCard, color: 'bg-violet-50 text-violet-600', note: 'Calculated transfer fees' },
                  { label: 'Pending transfers', value: loading ? '...' : pending, icon: Clock3, color: 'bg-amber-50 text-amber-600', note: `${paid} paid successfully` },
                ].map(card => (
                  <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-500">{card.label}</p>
                      <div className={`rounded-xl p-3 ${card.color}`}>
                        <card.icon size={20} />
                      </div>
                    </div>
                    <p className="mt-5 text-3xl font-bold text-slate-900">{card.value}</p>
                    <p className="mt-2 text-xs text-slate-400">{card.note}</p>
                  </div>
                ))}
              </section>

              <section className="grid gap-6 xl:grid-cols-3">
                <div className="rounded-2xl bg-[#14243a] p-7 text-white xl:col-span-2">
                  <p className="text-sm text-slate-400">Transfer operations</p>
                  <h3 className="mt-2 text-2xl font-bold">Move money with confidence.</h3>
                  <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                    Manage customer transfers, beneficiaries and payment outcomes from one workspace.
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <button
                      onClick={() => openPage('New Transfer')}
                      className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-400"
                    >
                      Create a transfer <Plus size={17} />
                    </button>
                    <button
                      onClick={() => openPage('Quick Send')}
                      className="flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
                    >
                      Quick Send <Send size={16} />
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="font-bold">Transfer status</h3>
                  <p className="mt-1 text-xs text-slate-400">Current distribution</p>
                  <div className="mt-7 space-y-5">
                    {[
                      { name: 'Paid', count: paid, color: 'bg-emerald-500' },
                      { name: 'Pending', count: pending, color: 'bg-amber-500' },
                      { name: 'Failed', count: failed, color: 'bg-red-500' },
                      { name: 'Cancelled', count: cancelled, color: 'bg-slate-400' },
                    ].map(item => (
                      <div key={item.name}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="text-slate-500">{item.name}</span>
                          <span className="font-bold">{item.count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${item.color}`}
                            style={{ width: `${transfers.length ? item.count / transfers.length * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                  <div>
                    <h3 className="font-bold text-slate-900">Recent transfers</h3>
                    <p className="mt-1 text-xs text-slate-400">Latest transfer activity</p>
                  </div>
                  <button onClick={() => openPage('Transfers')} className="text-sm font-semibold text-emerald-600">
                    View all
                  </button>
                </div>
                <TransferTable rows={transfers.slice(0, 7)} />
              </section>
            </>
          )}

          {/* All transfers */}
          {active === 'Transfers' && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-6 sm:flex-row sm:items-center">
                <div>
                  <h1 className="text-2xl font-bold">All transfers</h1>
                  <p className="mt-1 text-sm text-slate-400">
                    Transfer activity across all customers
                  </p>
                </div>
                <button
                  onClick={() => openPage('New Transfer')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus size={17} /> New transfer
                </button>
              </div>

              <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row">
                <div className="relative flex-1">
                  <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search transfer, customer or recipient..."
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
                >
                  <option value="ALL">All statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                  <option value="FAILED">Failed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              {loading ? (
                <p className="p-10 text-center text-sm text-slate-400">Loading transfers...</p>
              ) : (
                <>
                  <TransferTable rows={filteredTransfers} />
                  <p className="border-t border-slate-100 px-6 py-4 text-xs text-slate-400">
                    Showing {filteredTransfers.length} of {transfers.length} transfers
                  </p>
                </>
              )}
            </section>
          )}

          {/* Standard transfer */}
          {active === 'New Transfer' && (
            <section className="mx-auto max-w-3xl">
              <button onClick={() => openPage('Dashboard')} className="mb-6 flex items-center gap-2 text-sm text-slate-500">
                <ArrowLeft size={17} /> Back to dashboard
              </button>
              <div className="mb-7">
                <p className="text-sm font-medium text-emerald-600">TRANSFER OPERATIONS</p>
                <h1 className="mt-1 text-3xl font-bold">Create a transfer</h1>
                <p className="mt-2 text-sm text-slate-500">
                  Select a customer, choose a saved recipient and enter the amount.
                </p>
              </div>

              {formError && <p className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{formError}</p>}
              {success && <p className="mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{success}</p>}

              <form onSubmit={createTransfer} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-xl bg-blue-50 p-3 text-blue-600"><UserRound size={21} /></div>
                    <div>
                      <h3 className="font-bold">Transfer parties</h3>
                      <p className="text-xs text-slate-400">Choose the sender and beneficiary</p>
                    </div>
                  </div>

                  <label className="mb-2 block text-sm font-semibold">Customer / Sender</label>
                  <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                    {CUSTOMER_IDS.map(id => (
                      <option key={id} value={id}>
                        {transfers.find(t => t.customer_id === id)?.customer_name || `Customer #${id}`}
                      </option>
                    ))}
                  </select>

                  <label className="mb-2 mt-5 block text-sm font-semibold">Recipient / Beneficiary</label>
                  <select
                    value={recipientId}
                    onChange={e => setRecipientId(e.target.value)}
                    disabled={recipientsLoading || customerRecipients.length === 0}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm disabled:bg-slate-50"
                  >
                    <option value="">
                      {recipientsLoading ? 'Loading recipients...' : 'Select a saved recipient'}
                    </option>
                    {customerRecipients.map(r => (
                      <option key={r.id} value={r.id}>
                        {getRecipientName(r)} — {r.phone_number || r.phone || ''}
                      </option>
                    ))}
                  </select>
                  {!recipientsLoading && customerRecipients.length === 0 && (
                    <p className="mt-2 text-xs text-amber-600">
                      No saved recipients. Use Quick Send to create a one-off transfer.
                    </p>
                  )}
                </div>

                <div className="border-b border-slate-100 p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600"><DollarSign size={21} /></div>
                    <div>
                      <h3 className="font-bold">Transfer amount</h3>
                      <p className="text-xs text-slate-400">Enter the principal amount in USD</p>
                    </div>
                  </div>
                  <label className="mb-2 block text-sm font-semibold">Amount (USD)</label>
                  <input
                    type="number"
                    min="10"
                    max="1000"
                    step="0.01"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-200 px-4 py-4 text-lg font-semibold outline-none focus:border-emerald-500"
                  />
                  <p className="mt-2 text-xs text-slate-400">Minimum $10.00 · Maximum $1,000.00</p>
                </div>

                <div className="bg-slate-50 p-6">
                  <h3 className="mb-4 font-bold">Transfer summary</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-slate-500"><span>Principal amount</span><span>{money(validAmount ? amountValue : 0)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Transfer fee (3%, minimum $2)</span><span>{money(fee)}</span></div>
                    <div className="flex justify-between border-t border-slate-200 pt-4 text-base font-bold"><span>Total payable</span><span className="text-emerald-600">{money(total)}</span></div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !validAmount || !recipientId || recipientsLoading}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-4 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {submitting ? <RefreshCw className="animate-spin" size={18} /> : <Send size={18} />}
                    {submitting ? 'Creating transfer...' : 'Create transfer'}
                  </button>
                  <p className="mt-3 text-center text-xs text-slate-400">The transfer will be created with PENDING status.</p>
                </div>
              </form>
            </section>
          )}

          {/* Quick Send */}
          {active === 'Quick Send' && (
            <section className="mx-auto max-w-3xl">
              <button onClick={() => openPage('Dashboard')} className="mb-6 flex items-center gap-2 text-sm text-slate-500">
                <ArrowLeft size={17} /> Back to dashboard
              </button>

              <div className="mb-7">
                <p className="text-sm font-medium text-emerald-600">QUICK SEND</p>
                <h1 className="mt-1 text-3xl font-bold">Send to a new beneficiary</h1>
                <p className="mt-2 text-sm text-slate-500">
                  Create a one-off recipient and transfer in a single operation.
                </p>
              </div>

              {formError && <p className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{formError}</p>}
              {success && <p className="mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{success}</p>}

              <form onSubmit={createQuickSend} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="space-y-5 p-6">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-50 p-3 text-blue-600"><UserRound size={21} /></div>
                    <div>
                      <h3 className="font-bold">Sender details</h3>
                      <p className="text-xs text-slate-400">Select the customer making the transfer</p>
                    </div>
                  </div>

                  <label className="block text-sm font-semibold">Customer / Sender</label>
                  <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                    {CUSTOMER_IDS.map(id => (
                      <option key={id} value={id}>
                        {transfers.find(t => t.customer_id === id)?.customer_name || `Customer #${id}`}
                      </option>
                    ))}
                  </select>

                  <div className="border-t border-slate-100 pt-5">
                    <div className="mb-5">
                      <h3 className="font-bold">New beneficiary</h3>
                      <p className="mt-1 text-xs text-slate-400">This recipient will be linked to this transfer as a one-off recipient.</p>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-sm font-semibold">Full name</label>
                        <input value={quickName} onChange={e => setQuickName(e.target.value)} required placeholder="Beneficiary full name" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold">Phone number</label>
                        <input value={quickPhone} onChange={e => setQuickPhone(e.target.value)} required placeholder="+263..." className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold">Country</label>
                        <input value={quickCountry} onChange={e => setQuickCountry(e.target.value)} required placeholder="Country" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500" />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-5">
                    <h3 className="font-bold">Transfer amount</h3>
                    <label className="mb-2 mt-4 block text-sm font-semibold">Amount (USD)</label>
                    <input type="number" min="10" max="1000" step="0.01" value={quickAmount} onChange={e => setQuickAmount(e.target.value)} required placeholder="0.00" className="w-full rounded-xl border border-slate-200 px-4 py-4 text-lg font-semibold outline-none focus:border-emerald-500" />
                    <p className="mt-2 text-xs text-slate-400">Minimum $10.00 · Maximum $1,000.00</p>
                  </div>
                </div>

                <div className="bg-slate-50 p-6">
                  <h3 className="mb-4 font-bold">Transfer summary</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-slate-500"><span>Principal amount</span><span>{money(validQuickAmount ? quickAmountValue : 0)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Transfer fee</span><span>{money(quickFee)}</span></div>
                    <div className="flex justify-between border-t border-slate-200 pt-4 text-base font-bold"><span>Total payable</span><span className="text-emerald-600">{money(validQuickAmount ? quickAmountValue + quickFee : 0)}</span></div>
                  </div>
                  <button type="submit" disabled={quickSubmitting || !validQuickAmount || !quickName.trim() || !quickPhone.trim()} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-4 text-sm font-semibold text-white disabled:opacity-50">
                    {quickSubmitting ? <RefreshCw size={18} className="animate-spin" /> : <Send size={18} />}
                    {quickSubmitting ? 'Creating Quick Send...' : 'Create Quick Send'}
                  </button>
                  <p className="mt-3 text-center text-xs text-slate-400">
                    Creates the beneficiary and PENDING transfer together.
                  </p>
                </div>
              </form>
            </section>
          )}

          {/* Recipients */}
          {active === 'Recipients' && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 p-6">
                <div>
                  <h1 className="text-2xl font-bold">Recipients</h1>
                  <p className="mt-1 text-sm text-slate-400">Saved and one-off beneficiaries</p>
                </div>
                <button onClick={() => openPage('Quick Send')} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white">
                  <Plus size={17} /> Quick Send
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-6 py-4">Beneficiary</th>
                      <th className="px-6 py-4">Customer ID</th>
                      <th className="px-6 py-4">Phone</th>
                      <th className="px-6 py-4">Country</th>
                      <th className="px-6 py-4">Type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recipients.map(r => (
                      <tr key={r.id}>
                        <td className="px-6 py-4 font-semibold">{getRecipientName(r)}</td>
                        <td className="px-6 py-4">#{r.customer_id}</td>
                        <td className="px-6 py-4">{r.phone_number || r.phone || '—'}</td>
                        <td className="px-6 py-4">{r.country || '—'}</td>
                        <td className="px-6 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${r.is_saved === false ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {r.is_saved === false ? 'One-off' : 'Saved'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {recipients.length === 0 && (
                      <tr><td colSpan={5} className="p-10 text-center text-slate-400">No recipients found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Payments and simulator */}
          {active === 'Payments' && (
            <section className="space-y-6">
              <div>
                <p className="text-sm font-medium text-emerald-600">DEVELOPMENT TOOL</p>
                <h1 className="mt-1 text-3xl font-bold">Payment simulator</h1>
                <p className="mt-2 text-sm text-slate-500">
                  Simulate sender-side payment outcomes for pending transfers.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
                <strong>Development only.</strong> This tool simulates payment outcomes. It does not move real money or perform recipient payouts.
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-6">
                  <h2 className="text-lg font-bold">Pending transfers</h2>
                  <p className="mt-1 text-sm text-slate-400">{pending} transfer(s) awaiting payment outcome</p>
                </div>
                <div className="divide-y divide-slate-100">
                  {transfers.filter(t => t.status === 'PENDING').map(t => (
                    <div key={t.id} className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center">
                      <div>
                        <p className="font-semibold">TRF-{String(t.id).padStart(5, '0')}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {getCustomerName(t)} → {getTransferRecipientName(t)}
                        </p>
                        <p className="mt-1 text-sm font-semibold">{money(Number(t.total))} payable</p>
                      </div>
                      <button
                        onClick={() => {
                          setSimulatorTransfer(t.id)
                          setPaymentScenario('SUCCESS')
                          setPaymentError('')
                        }}
                        className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        <Play size={16} /> Simulate payment
                      </button>
                    </div>
                  ))}
                  {pending === 0 && <p className="p-10 text-center text-sm text-slate-400">There are no pending transfers to simulate.</p>}
                </div>
              </div>
            </section>
          )}

          <footer className="flex flex-col justify-between gap-2 pb-4 text-xs text-slate-400 sm:flex-row">
            <span>© 2026 Wiremit Transfer Service</span>
            <span>Development environment · FastAPI + PostgreSQL</span>
          </footer>
        </div>
      </main>

      {/* Payment simulation dialog */}
      {simulatorTransfer !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Development tool</p>
                <h2 className="mt-1 text-xl font-bold">Simulate payment</h2>
                <p className="mt-1 text-sm text-slate-500">
                  TRF-{String(simulatorTransfer).padStart(5, '0')}
                </p>
              </div>
              <button
                onClick={() => setSimulatorTransfer(null)}
                disabled={simulating}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-600">
                Choose the outcome returned by the simulated payment provider.
              </p>
              <label className="mb-2 mt-4 block text-sm font-semibold">Payment outcome</label>
              <select
                value={paymentScenario}
                onChange={e => setPaymentScenario(e.target.value as PaymentScenario)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                {scenarios.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <p className="mt-3 text-xs text-slate-500">
                {paymentScenario === 'SUCCESS'
                  ? 'The transfer will become PAID.'
                  : 'The transfer will become FAILED.'}
              </p>
            </div>

            {paymentError && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{paymentError}</p>}

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setSimulatorTransfer(null)}
                disabled={simulating}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600"
              >
                Close
              </button>
              <button
                onClick={() => runPaymentSimulation(simulatorTransfer)}
                disabled={simulating}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {simulating ? <RefreshCw size={16} className="animate-spin" /> : <Play size={16} />}
                {simulating ? 'Processing...' : 'Run simulation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
