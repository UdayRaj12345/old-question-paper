
import { useEffect, useState } from 'react'
import {
  LayoutDashboard, FileText, Users, Download, TrendingUp,
  ShieldCheck, CheckCircle, XCircle, LogOut, RefreshCw,
  Search, Menu, X, BarChart3, Clock, Trash2
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../services/api'

const AdminDashboard = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [analytics, setAnalytics] = useState(null)
  const [pendingPapers, setPendingPapers] = useState([])
  const [users, setUsers] = useState([])
  const [isOwner, setIsOwner] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [previewPDF, setPreviewPDF] = useState(null)
  const [previewBlobUrl, setPreviewBlobUrl] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [search, setSearch] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!previewPDF) {
      setPreviewBlobUrl(null)
      return
    }

    let cancelled = false
    let objectUrl = null
    setPreviewLoading(true)
    setPreviewBlobUrl(null)

    api.get(`/papers/${previewPDF.id}/preview`, { responseType: 'blob' })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data)
        if (cancelled) URL.revokeObjectURL(objectUrl)
        else setPreviewBlobUrl(objectUrl)
      })
      .catch(() => {
        if (!cancelled) {
          toast.error('Unable to load PDF preview. Please check your access and try again.')
          setPreviewPDF(null)
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [previewPDF])

  const downloadPreviewPDF = async () => {
    if (!previewPDF) return
    let objectUrl
    try {
      const { data } = await api.get(`/papers/${previewPDF.id}/download`, { responseType: 'blob' })
      objectUrl = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = previewPDF.fileName || 'paper.pdf'
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (err) {
      toast.error('Unable to download PDF')
    } finally {
      if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    }
  }

  const fetchAnalytics = async () => {
    try {
      setRefreshing(true)
      const res = await api.get('/admin/analytics')
      setAnalytics(res.data.data)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load analytics')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

const fetchPendingPapers = async () => {
  try {
    const res = await api.get('/admin/papers/pending')
    setPendingPapers(res.data.data || [])
  } catch (err) {
    toast.error(err.response?.data?.message || 'Unable to load pending papers')
  }
}

const fetchUsers = async () => {
  try {
    const res = await api.get('/admin/users')
    setUsers(res.data.data || [])
    setIsOwner(Boolean(res.data.isOwner))
  } catch (err) {
    toast.error(err.response?.data?.message || 'Unable to load users')
  }
}

const updateUserBlock = async (id, isBlocked) => {
  const action = isBlocked ? 'unblock' : 'block'
  if (!window.confirm(`Are you sure you want to ${action} this user?`)) return

  try {
    await api.put(`/admin/users/${id}/block`, { isBlocked: !isBlocked })
    toast.success(isBlocked ? 'User unblocked successfully' : 'User blocked successfully')
    await fetchUsers()
    await fetchAnalytics()
  } catch (err) {
    toast.error(err.response?.data?.message || 'Unable to update user')
  }
}

const promoteUser = async (id, name) => {
  if (!window.confirm(`Promote ${name} to Admin? This gives them admin access.`)) return

  try {
    await api.put(`/admin/users/${id}/promote`)
    toast.success(`${name} is now an Admin`)
    await fetchUsers()
    await fetchAnalytics()
  } catch (err) {
    toast.error(err.response?.data?.message || 'Unable to promote user')
  }
}

 useEffect(() => {
  fetchAnalytics()
  fetchPendingPapers()
}, [])

useEffect(() => {
  if (activeTab === 'users') {
    fetchUsers()
  }
}, [activeTab])

  const updatePaperStatus = async (id, status) => {
    try {
      await api.put(`/admin/papers/${id}/status`, { status })
      toast.success(`Paper ${status.toLowerCase()} successfully`)
      fetchAnalytics()
      fetchPendingPapers()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed')
    }
  }

  const deletePaper = async (id, title) => {
    const confirmed = window.confirm(`Are you sure you want to permanently delete "${title}"? This action cannot be undone.`)
    if (!confirmed) return

    try {
      await api.delete(`/admin/papers/${id}`)
      toast.success('Paper deleted successfully')
      await fetchAnalytics()
      await fetchPendingPapers()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to delete paper')
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const stats = [
    {
      label: 'Total Users',
      value: analytics?.totalUsers ?? 0,
      icon: Users,
      color: 'bg-blue-500',
      light: 'bg-blue-50 dark:bg-blue-500/10'
    },
    {
      label: 'Total Papers',
      value: analytics?.totalPapers ?? 0,
      icon: FileText,
      color: 'bg-violet-500',
      light: 'bg-violet-50 dark:bg-violet-500/10'
    },
    {
      label: 'Total Downloads',
      value: analytics?.totalDownloads ?? 0,
      icon: Download,
      color: 'bg-emerald-500',
      light: 'bg-emerald-50 dark:bg-emerald-500/10'
    },
    {
      label: 'Top Papers',
      value: analytics?.mostDownloaded?.length ?? 0,
      icon: TrendingUp,
      color: 'bg-orange-500',
      light: 'bg-orange-50 dark:bg-orange-500/10'
    }
  ]

  const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users Management', icon: Users },
  { id: 'pending', label: 'Pending Approvals', icon: Clock },
  { id: 'papers', label: 'Top Papers', icon: FileText }
]

  const maxUploads = Math.max(
    ...(analytics?.monthlyUploads || []).map(item => Number(item.count)),
    1
  )

  const filteredPapers = (analytics?.mostDownloaded || []).filter(paper =>
    paper.title?.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <RefreshCw className="animate-spin mr-3" /> Loading Admin Panel...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-white">
      <div className="flex min-h-screen">

        <aside className={`fixed inset-y-0 left-0 z-40 w-72 bg-slate-950 text-white p-6 flex flex-col transition-transform duration-300 lg:translate-x-0 lg:static lg:min-h-screen ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between mb-12">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-violet-600 flex items-center justify-center">
                <ShieldCheck size={25} />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">PaperHub</h1>
                <p className="text-xs text-slate-400 tracking-widest">ADMIN CONSOLE</p>
              </div>
            </div>
            <button onClick={() => setMenuOpen(false)} className="lg:hidden text-slate-400">
              <X />
            </button>
          </div>

          <p className="text-xs uppercase tracking-widest text-slate-500 font-bold mb-4">Workspace</p>

          <nav className="space-y-2">
            {navItems.map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id)
                    setMenuOpen(false)
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-semibold transition-all ${
                    activeTab === item.id
                      ? 'bg-violet-600 text-white shadow-lg shadow-violet-900/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon size={19} /> {item.label}
                </button>
              )
            })}
          </nav>

          <div className="mt-auto">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-violet-600 flex items-center justify-center font-bold">
                  {user?.name?.charAt(0)?.toUpperCase() || 'A'}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{user?.name || 'Administrator'}</p>
                  <p className="text-xs text-violet-400">Administrator</p>
                </div>
              </div>
            </div>

            <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 font-semibold text-sm">
              <LogOut size={18} /> Sign Out
            </button>
          </div>
        </aside>

        {menuOpen && (
          <button
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          />
        )}

        <main className="flex-1 min-w-0">
          <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-5 sm:px-8 py-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button onClick={() => setMenuOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Menu />
                </button>
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold">
                    {activeTab === 'overview'
  ? 'Dashboard Overview'
  : activeTab === 'pending'
    ? 'Pending Approvals'
    : activeTab === 'users'
      ? 'Users Management'
      : 'Top Papers'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">Manage your PaperHub platform</p>
                </div>
              </div>

              <button
                onClick={fetchAnalytics}
                disabled={refreshing}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </header>

          <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-8">

            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 p-7 sm:p-10 text-white">
              <div className="relative z-10 max-w-xl">
                <p className="text-violet-200 text-sm font-semibold mb-3">PAPERHUB ADMINISTRATION</p>
                <h3 className="text-2xl sm:text-4xl font-extrabold leading-tight">Welcome back, {user?.name?.split(' ')[0] || 'Admin'}!</h3>
                <p className="text-indigo-100 mt-3 text-sm sm:text-base">Your platform overview, analytics and content management in one place.</p>
                <div className="mt-6 flex items-center gap-2 text-sm text-indigo-100">
                  <CheckCircle size={17} /> Admin access active
                </div>
              </div>
              <div className="absolute -right-10 -bottom-24 w-72 h-72 rounded-full border-[35px] border-white/10" />
              <div className="absolute right-24 -top-20 w-48 h-48 rounded-full bg-white/5" />
            </section>

            {activeTab === 'overview' && (
              <>
                <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                  {stats.map((stat, index) => {
                    const Icon = stat.icon
                    return (
                      <div key={stat.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between">
                          <div className={`w-12 h-12 rounded-xl ${stat.light} flex items-center justify-center`}>
                            <Icon className={stat.color.replace('bg-', 'text-')} size={23} />
                          </div>
                          <span className="text-xs text-slate-400 font-medium">Platform</span>
                        </div>
                        <p className="text-sm text-slate-500 mt-5">{stat.label}</p>
                        <h3 className="text-3xl font-extrabold mt-1">{Number(stat.value).toLocaleString()}</h3>
                      </div>
                    )
                  })}
                </section>

                <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-7">
                      <div>
                        <h3 className="font-bold text-lg">Monthly Uploads</h3>
                        <p className="text-sm text-slate-500 mt-1">Uploads during the current year</p>
                      </div>
                      <BarChart3 className="text-violet-500" size={24} />
                    </div>
                    <div className="h-52 flex items-end gap-2 sm:gap-4">
                      {Array.from({ length: 12 }, (_, i) => {
                        const month = (analytics?.monthlyUploads || []).find(item => Number(item._id) === i + 1)
                        const count = Number(month?.count || 0)
                        const height = count ? Math.max((count / maxUploads) * 100, 5) : 2
                        return (
                          <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-2">
                            <span className="text-[10px] text-slate-500">{count || ''}</span>
                            <div
                              title={`${count} uploads`}
                              className="w-full max-w-9 rounded-t-lg bg-gradient-to-t from-violet-700 to-indigo-400 hover:opacity-80 transition-all"
                              style={{ height: `${height}%` }}
                            />
                            <span className="text-[10px] sm:text-xs text-slate-500">{['J','F','M','A','M','J','J','A','S','O','N','D'][i]}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center">
                        <TrendingUp className="text-emerald-500" />
                      </div>
                      <div>
                        <h3 className="font-bold">Platform Health</h3>
                        <p className="text-xs text-slate-500">Live overview</p>
                      </div>
                    </div>
                    <div className="space-y-5">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Registered users</span>
                        <strong>{analytics?.totalUsers ?? 0}</strong>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Available papers</span>
                        <strong>{analytics?.totalPapers ?? 0}</strong>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Total downloads</span>
                        <strong>{analytics?.totalDownloads ?? 0}</strong>
                      </div>
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm text-emerald-500">
                        <CheckCircle size={17} /> Analytics API connected
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}
{activeTab === 'pending' && (
  <section className="space-y-5">
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold">Pending Paper Reviews</h3>
          <p className="text-sm text-slate-500 mt-1">
            Review and approve uploaded papers
          </p>
        </div>
        <span className="px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 font-bold text-sm">
          {pendingPapers.length} Pending
        </span>
      </div>
    </div>

    {pendingPapers.length === 0 ? (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
        <CheckCircle size={42} className="mx-auto text-emerald-500 mb-3" />
        <h3 className="font-bold text-lg">All caught up!</h3>
        <p className="text-sm text-slate-500 mt-1">
          No papers are waiting for approval.
        </p>
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-4">
        {pendingPapers.map(paper => (
          <div
            key={paper.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-600">
                    Pending Review
                  </span>
                  <span className="text-xs text-slate-500">
                    Paper ID: #{paper.id}
                  </span>
                </div>

                <h3 className="text-lg font-bold break-words">
                  {paper.title}
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Subject Code</p>
                    <p className="font-semibold mt-1">{paper.subjectCode || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Semester</p>
                    <p className="font-semibold mt-1">{paper.semester || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Exam Type</p>
                    <p className="font-semibold mt-1">{paper.examType || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Uploaded By</p>
                    <p className="font-semibold mt-1">{paper.uploadedBy ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Upload Date</p>
                    <p className="font-semibold mt-1">
                      {paper.createdAt ? new Date(paper.createdAt).toLocaleDateString() : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">File</p>
                    <p className="font-semibold mt-1 truncate">
                      {paper.originalFileName || 'PDF document'}
                    </p>
                  </div>
                </div>



              </div>

              <div className="flex flex-row lg:flex-col gap-3 shrink-0">
                {paper.originalFileName && (
                  <button
                    type="button"
                    onClick={() => setPreviewPDF({
                      id: paper.id,
                      title: paper.title,
                      fileName: paper.originalFileName
                    })}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold transition-colors"
                  >
                    <FileText size={17} />
                    Preview
                  </button>
                )}
                <button
                  onClick={() => updatePaperStatus(paper.id, 'Approved')}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
                >
                  <CheckCircle size={17} />
                  Approve
                </button>
                <button
                  onClick={() => updatePaperStatus(paper.id, 'Rejected')}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 text-sm font-bold transition-colors"
                >
                  <XCircle size={17} />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => deletePaper(paper.id, paper.title)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors"
                >
                  <Trash2 size={17} />
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    )}
  </section>
)}


            {activeTab === 'users' && (
              <section className="space-y-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold">Registered Users</h3>
                      <p className="text-sm text-slate-500 mt-1">
                        View account details and manage user access
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-4 py-2 rounded-xl bg-violet-50 dark:bg-violet-500/10 text-violet-600 font-bold text-sm">
                        {users.length} Users
                      </span>
                      <button
                        onClick={fetchUsers}
                        className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
                      >
                        Refresh
                      </button>
                    </div>
                  </div>
                  <div className="relative mt-5">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                    <input
                      value={userSearch}
                      onChange={e => setUserSearch(e.target.value)}
                      placeholder="Search by name, email or user ID..."
                      className="w-full sm:max-w-md pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none text-sm"
                    />
                  </div>
                </div>

                {users.filter(person =>
                  `${person.id} ${person.name || ''} ${person.email || ''} ${person.role || ''}`
                    .toLowerCase().includes(userSearch.toLowerCase())
                ).length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-slate-500">
                    No users found.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {users.filter(person =>
                      `${person.id} ${person.name || ''} ${person.email || ''} ${person.role || ''}`
                        .toLowerCase().includes(userSearch.toLowerCase())
                    ).map(person => (
                      <article key={person.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-3">
                              {person.avatar ? (
                                <img src={person.avatar} alt="" className="w-12 h-12 rounded-full object-cover" />
                              ) : (
                                <div className="w-12 h-12 rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-600 flex items-center justify-center text-lg font-bold">
                                  {person.name?.charAt(0)?.toUpperCase() || 'U'}
                                </div>
                              )}
                              <div className="min-w-0">
                                <h4 className="font-bold text-base truncate">{person.name || 'Unnamed User'}</h4>
                                <p className="text-sm text-slate-500 break-all">{person.email}</p>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 mt-4">
                              <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                                User ID: #{person.id}
                              </span>
                              <span className="px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/10 text-violet-600 text-xs font-semibold">
                                {person.role}
                              </span>
                              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${person.isBlocked ? 'bg-red-50 dark:bg-red-500/10 text-red-600' : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600'}`}>
                                {person.isBlocked ? 'Blocked' : 'Active'}
                              </span>
                              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${person.isVerified ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600' : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600'}`}>
                                {person.isVerified ? 'Verified' : 'Not verified'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 mt-5 text-sm">
                              <div>
                                <p className="text-xs text-slate-500">College</p>
                                <p className="font-semibold mt-1">{person.collegeName || '—'}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Course</p>
                                <p className="font-semibold mt-1">{person.courseName || '—'}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Branch</p>
                                <p className="font-semibold mt-1">{person.branch || '—'}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Semester</p>
                                <p className="font-semibold mt-1">{person.semester || '—'}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Uploaded Papers</p>
                                <p className="font-semibold mt-1">{Number(person.uploadedPapers || 0)}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Joined</p>
                                <p className="font-semibold mt-1">
                                  {person.createdAt ? new Date(person.createdAt).toLocaleDateString() : '—'}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-row flex-wrap lg:flex-col gap-2 shrink-0">
                            {person.role !== 'Admin' && (
                              <button
                                onClick={() => updateUserBlock(person.id, Boolean(person.isBlocked))}
                                className={`px-4 py-2.5 rounded-xl text-sm font-bold ${person.isBlocked ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-red-50 dark:bg-red-500/10 hover:bg-red-100 text-red-600'}`}
                              >
                                {person.isBlocked ? 'Unblock User' : 'Block User'}
                              </button>
                            )}
                            {isOwner && person.role !== 'Admin' && !person.isBlocked && (
                              <button
                                onClick={() => promoteUser(person.id, person.name)}
                                className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold"
                              >
                                Promote to Admin
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'papers' && (
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold">Most Downloaded Papers</h3>
                      <p className="text-sm text-slate-500 mt-1">Top approved papers on PaperHub</p>
                    </div>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                      <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search papers..."
                        className="pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none text-sm w-full sm:w-64"
                      />
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
                      <tr>
                        <th className="p-4 font-semibold">Paper</th>
                        <th className="p-4 font-semibold">Downloads</th>
                        <th className="p-4 font-semibold">Views</th>
                        <th className="p-4 font-semibold">Status</th>
                        <th className="p-4 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPapers.map(paper => (
                        <tr key={paper.id} className="border-t border-slate-100 dark:border-slate-800">
                          <td className="p-4 font-semibold max-w-xs">{paper.title}</td>
                          <td className="p-4">{paper.downloads ?? 0}</td>
                          <td className="p-4">{paper.views ?? 0}</td>
                          <td className="p-4">
                            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 rounded-full">Approved</span>
                          </td>
                          <td className="p-4">
                            <button
                              type="button"
                              onClick={() => deletePaper(paper.id, paper.title)}
                              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-600 hover:bg-red-100 dark:hover:bg-red-500/20 font-semibold transition-colors"
                            >
                              <Trash2 size={16} />
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredPapers.length === 0 && (
                        <tr><td colSpan="5" className="p-10 text-center text-slate-500">No papers found.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

{previewPDF && (
  <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
    <div className="w-full max-w-6xl h-[90vh] bg-white dark:bg-slate-900 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
      <div className="flex items-center justify-between gap-3 p-4 border-b border-slate-200 dark:border-slate-700">
        <div className="min-w-0">
          <h3 className="font-bold truncate">{previewPDF.title}</h3>
          <p className="text-xs text-slate-500">PDF Preview</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={downloadPreviewPDF}
            className="px-3 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold"
          >
            Download
          </button>
          <button
            onClick={() => setPreviewPDF(null)}
            className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-semibold"
          >
            Close
          </button>
        </div>
      </div>

      {previewLoading && (
        <div className="flex-1 flex items-center justify-center text-slate-500">Loading PDF preview...</div>
      )}
      {previewBlobUrl && (
        <iframe
          src={previewBlobUrl}
          title={previewPDF.title}
          className="w-full flex-1 bg-slate-200"
        />
      )}
    </div>
  </div>
)}


            <footer className="flex items-center justify-between text-xs text-slate-500 pt-3">
              <span>© {new Date().getFullYear()} PaperHub Admin</span>
              <span className="flex items-center gap-1"><Clock size={13} /> Admin Console</span>
            </footer>

          </div>
        </main>
      </div>
    </div>
  )
}

export default AdminDashboard
