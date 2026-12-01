import { useState, useEffect } from 'react'
import { useSessionStore } from '../stores/sessionStore'

function NicknameBadge({ status }: { status: string }) {
  if (status === 'approved') return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Approved</span>
  if (status === 'pending') return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700">Pending</span>
  if (status === 'rejected') return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">Rejected</span>
  return <span className="text-xs text-gray-400">—</span>
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function RegisterPlayerModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [fullName, setFullName] = useState('')
  const [nickname, setNickname] = useState('')
  const [birthday, setBirthday] = useState('')
  const [contact, setContact] = useState('')
  const [email, setEmail] = useState('')
  const [emergencyName, setEmergencyName] = useState('')
  const [emergencyNumber, setEmergencyNumber] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhoto(await fileToDataUrl(file))
  }

  async function handleSave() {
    if (!fullName.trim()) { setError('Full name is required.'); return }
    setError('')
    setLoading(true)
    try {
      await (window as any).electronAPI.createPlayer({
        full_name: fullName.trim(),
        nickname: nickname.trim() || undefined,
        birthday: birthday || undefined,
        contact_number: contact || undefined,
        email: email || undefined,
        emergency_contact_name: emergencyName || undefined,
        emergency_contact_number: emergencyNumber || undefined,
        profile_picture: photo || undefined,
      })
      onDone()
    } catch (e: any) {
      setError(e?.message || 'Could not register player.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-auto p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-medium text-dg">Register Player</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><i className="ti ti-x" /></button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <label className="w-14 h-14 rounded-full bg-surface border border-border flex items-center justify-center overflow-hidden cursor-pointer flex-shrink-0">
              {photo
                ? <img src={photo} alt="" className="w-full h-full object-cover" />
                : <i className="ti ti-camera text-gray-400" />}
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} />
            </label>
            <div className="text-xs text-gray-500">Tap to add a profile photo (optional)</div>
          </div>

          <div>
            <label className="text-xs text-gray-500 mb-1 block">Full name *</label>
            <input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Juan dela Cruz"
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Nickname (optional — once approved, this is what shows on Open Play and other public displays instead of their real name)</label>
            <input value={nickname} onChange={e => setNickname(e.target.value)} placeholder="e.g. Ace"
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Birthday</label>
              <input type="date" value={birthday} onChange={e => setBirthday(e.target.value)}
                className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Contact number</label>
              <input value={contact} onChange={e => setContact(e.target.value)} placeholder="09xx xxx xxxx"
                className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Email</label>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="juan@email.com"
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Emergency contact name</label>
              <input value={emergencyName} onChange={e => setEmergencyName(e.target.value)}
                className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Emergency contact number</label>
              <input value={emergencyNumber} onChange={e => setEmergencyNumber(e.target.value)}
                className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive" />
            </div>
          </div>

          {error && <div className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</div>}

          <div className="flex gap-2 mt-2">
            <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border border-border text-sm text-gray-600 hover:bg-surface">Cancel</button>
            <button onClick={handleSave} disabled={loading || !fullName.trim()}
              className="flex-1 px-4 py-2 rounded-lg bg-dg text-white text-sm font-medium disabled:opacity-50">
              {loading ? 'Saving...' : 'Register'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function PendingNicknames({ onChanged }: { onChanged: () => void }) {
  const [pending, setPending] = useState<any[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)

  async function load() {
    setPending(await (window as any).electronAPI.listPendingNicknames())
  }
  useEffect(() => { load() }, [])

  async function act(id: string, action: 'approve' | 'reject') {
    setBusyId(id)
    try {
      if (action === 'approve') await (window as any).electronAPI.approveNickname(id)
      else await (window as any).electronAPI.rejectNickname(id)
      await load()
      onChanged()
    } catch (e: any) {
      alert(e?.message || 'Could not update nickname.')
    } finally {
      setBusyId(null)
    }
  }

  if (pending.length === 0) return null

  return (
    <div className="bg-white rounded-xl border border-border p-4">
      <div className="text-sm font-medium text-dg mb-3 flex items-center gap-1.5">
        <i className="ti ti-badge text-orange-500" /> Pending nickname requests ({pending.length})
      </div>
      <div className="space-y-2">
        {pending.map(p => (
          <div key={p.id} className="flex items-center justify-between gap-3 px-3 py-2 bg-surface rounded-lg">
            <div className="text-sm">
              <span className="font-medium text-dg">{p.full_name}</span>
              <span className="text-gray-400"> wants to be called </span>
              <span className="font-medium text-olive">"{p.nickname}"</span>
            </div>
            <div className="flex gap-1.5 flex-shrink-0">
              <button disabled={busyId === p.id} onClick={() => act(p.id, 'approve')}
                className="px-3 py-1 rounded-md text-xs font-medium bg-green-100 text-green-700 hover:bg-green-200 disabled:opacity-50">Approve</button>
              <button disabled={busyId === p.id} onClick={() => act(p.id, 'reject')}
                className="px-3 py-1 rounded-md text-xs font-medium bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50">Reject</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PlayersScreen() {
  const session = useSessionStore(s => s.session)
  const [players, setPlayers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showNew, setShowNew] = useState(false)
  const canModerate = session?.role === 'owner' || session?.role === 'manager'

  async function loadPlayers() {
    if (!session) return
    setLoading(true)
    setPlayers(await (window as any).electronAPI.lookupPlayers(''))
    setLoading(false)
  }

  useEffect(() => { loadPlayers() }, [session])

  const filtered = players.filter(p => {
    if (!search) return true
    const q = search.toLowerCase()
    return p.full_name?.toLowerCase().includes(q) || p.player_code?.toLowerCase().includes(q)
      || p.contact_number?.includes(search) || p.nickname?.toLowerCase().includes(q)
  })

  return (
    <div className="h-full overflow-y-auto bg-cream">
      {showNew && <RegisterPlayerModal onClose={() => setShowNew(false)} onDone={() => { setShowNew(false); loadPlayers() }} />}

      <div className="sticky top-0 bg-cream border-b border-border px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 z-10">
        <div>
          <h1 className="text-lg font-medium text-dg">Players</h1>
          <p className="text-xs text-gray-500 mt-0.5">{players.length} registered · {session?.branch_name}</p>
        </div>
        <button onClick={() => setShowNew(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-dg text-white text-xs font-medium hover:bg-dg-light">
          <i className="ti ti-plus text-sm" /> Register Player
        </button>
      </div>

      <div className="px-6 py-4 space-y-4">
        {canModerate && <PendingNicknames onChanged={loadPlayers} />}

        <div className="relative max-w-md">
          <i className="ti ti-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
          <input type="text" placeholder="Search by name, code, nickname, or contact..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-sm border border-border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-olive" />
        </div>

        <div className="bg-white rounded-xl border border-border overflow-x-auto">
          <table className="w-full text-sm min-w-[820px]">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Player</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Code</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Nickname</th>
                <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">Open Plays</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Registered</th>
                <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="text-center py-12 text-gray-400 text-sm">Loading...</td></tr>
              : filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-gray-400 text-sm">
                  {search ? 'No players found' : 'No players registered yet — add your first one!'}
                </td></tr>
              ) : filtered.map((p: any) => (
                <tr key={p.id} className="border-b border-border last:border-0 hover:bg-surface/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-dg text-white flex items-center justify-center text-xs font-medium overflow-hidden flex-shrink-0">
                        {p.profile_picture ? <img src={p.profile_picture} alt="" className="w-full h-full object-cover" /> : (p.full_name?.[0] || '?')}
                      </div>
                      <div>
                        <div className="font-medium text-dg">{p.full_name}</div>
                        <div className="text-xs text-gray-400">{p.contact_number}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{p.player_code}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-dg">{p.nickname || '—'}</span>
                      <NicknameBadge status={p.nickname_status} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-dg">
                      <i className="ti ti-run text-olive text-sm" />{p.open_play_count ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">{p.date_registered?.slice(0, 10) || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {p.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
