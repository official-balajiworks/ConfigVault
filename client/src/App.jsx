import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, Boxes, ChevronsUpDown, CircleCheck, Clock3, GitCompareArrows,
  KeyRound, LayoutDashboard, LogOut, Settings, Shield, ShieldAlert,
} from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import { Button, Loading, StatusBadge } from './components/UI'
import api, { errorMessage } from './services/api'
import Workspace from './pages/Workspace'
import { AuthContext, WorkspaceContext, useAuth } from './contexts'

function Application() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(Boolean(localStorage.getItem('configvault_token')))

  useEffect(() => {
    const token = localStorage.getItem('configvault_token')
    if (!token) return
    api.get('/auth/me')
      .then(({ data }) => setUser(data.data.user))
      .catch(() => localStorage.removeItem('configvault_token'))
      .finally(() => setChecking(false))
  }, [])

  useEffect(() => {
    const resetSession = () => {
      localStorage.removeItem('configvault_token')
      setUser(null)
      setChecking(false)
    }
    window.addEventListener('configvault:unauthorized', resetSession)
    return () => window.removeEventListener('configvault:unauthorized', resetSession)
  }, [])

  const authValue = useMemo(() => ({
    user,
    authenticate(result) {
      localStorage.setItem('configvault_token', result.token)
      setUser(result.user)
    },
    logout() {
      localStorage.removeItem('configvault_token')
      setUser(null)
    },
    setUser,
  }), [user])

  if (checking) return <div className="grid min-h-screen place-items-center bg-slate-50"><Loading label="Securing your session…" /></div>
  if (!user) return <AuthContext.Provider value={authValue}><AuthScreen onAuthenticated={authValue.authenticate} /></AuthContext.Provider>

  return <AuthContext.Provider value={authValue}><DashboardShell /></AuthContext.Provider>
}

const navigation = [
  { label: 'Overview', path: '/overview', icon: LayoutDashboard },
  { label: 'Projects', path: '/projects', icon: Boxes },
  { label: 'Environments', path: '/environments', icon: Activity },
  { label: 'Configurations', path: '/configurations', icon: KeyRound },
  { label: 'Compare', path: '/compare', icon: GitCompareArrows },
  { label: 'Validation', path: '/validation', icon: CircleCheck },
  { label: 'Version history', path: '/history', icon: Clock3 },
  { label: 'Audit logs', path: '/audit', icon: Shield },
]

function DashboardShell() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState(localStorage.getItem('configvault_project') || '')
  const [notice, setNotice] = useState(null)
  const [loadingProjects, setLoadingProjects] = useState(true)

  const toast = useCallback((message, type = 'success') => {
    setNotice({ message, type })
    window.setTimeout(() => setNotice(null), 3600)
  }, [])

  const refreshProjects = useCallback(async function refreshProjects() {
    try {
      const { data } = await api.get('/projects', { params: { limit: 100 } })
      const list = data.data.items
      setProjects(list)
      const activeProject = localStorage.getItem('configvault_project')
      if (list.length && !list.some((item) => item._id === activeProject)) {
        setProjectId(list[0]._id)
        localStorage.setItem('configvault_project', list[0]._id)
      }
      if (!list.length) {
        setProjectId('')
        localStorage.removeItem('configvault_project')
      }
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setLoadingProjects(false)
    }
  }, [toast])

  useEffect(() => { refreshProjects() }, [refreshProjects])

  const activeTitle = navigation.find((item) => location.pathname.startsWith(item.path))?.label
  const workspaceValue = useMemo(() => ({
    projects, projectId, setProjectId(id) {
      setProjectId(id)
      if (id) localStorage.setItem('configvault_project', id)
      else localStorage.removeItem('configvault_project')
    }, refreshProjects, toast,
  }), [projects, projectId, refreshProjects, toast])

  return (
    <WorkspaceContext.Provider value={workspaceValue}>
      <div className={`min-h-screen bg-slate-50 text-slate-900 ${user.preferences?.compactMode ? 'compact-workspace' : ''}`}>
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-800 bg-slate-950 text-slate-300 lg:flex">
          <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5 text-white">
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-500"><KeyRound size={17} /></span>
            <span className="font-semibold tracking-tight">ConfigVault</span>
            <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">WORKSPACE</span>
          </div>
          <div className="px-3 py-4">
            <label className="mb-1.5 block px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Active project</label>
            <div className="relative">
              <select aria-label="Active project" value={projectId} onChange={(event) => workspaceValue.setProjectId(event.target.value)} className="w-full appearance-none rounded-lg border border-white/10 bg-white/[0.05] py-2 pl-3 pr-9 text-sm text-slate-200 outline-none focus:border-indigo-400">
                {!projects.length && <option value="">No projects yet</option>}
                {projects.map((project) => <option className="bg-slate-900" key={project._id} value={project._id}>{project.name}</option>)}
              </select>
              <ChevronsUpDown size={14} className="pointer-events-none absolute right-3 top-2.5 text-slate-500" />
            </div>
          </div>
          <nav className="flex-1 space-y-1 px-3 pt-2">
            <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Workspace</p>
            {navigation.map(({ label, path, icon: Icon }) => (
              <NavLink key={path} to={path} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-indigo-500/15 font-medium text-white' : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'}`}>
                <Icon size={17} strokeWidth={1.8} />{label}
              </NavLink>
            ))}
            <NavLink to="/settings" className={({ isActive }) => `mt-5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-indigo-500/15 font-medium text-white' : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'}`}>
              <Settings size={17} strokeWidth={1.8} />Settings
            </NavLink>
          </nav>
          <div className="border-t border-white/10 p-3">
            <div className="flex items-center gap-3 rounded-lg px-2 py-2">
              <div className="grid size-8 place-items-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200">{user.name.slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-200">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div>
              <button title="Sign out" onClick={logout} className="rounded-md p-1.5 text-slate-500 hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
            </div>
          </div>
        </aside>
        <div className="lg:pl-64">
          <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8">
            <div className="flex items-center gap-2 text-sm"><span className="text-slate-400">Workspace</span><span className="text-slate-300">/</span><span className="font-medium text-slate-800">{activeTitle || 'Overview'}</span></div>
            <div className="flex items-center gap-3">
              {loadingProjects && <span className="hidden text-xs text-slate-400 sm:inline">Syncing workspace</span>}
              <StatusBadge tone="green"><span className="mr-1.5 size-1.5 rounded-full bg-emerald-500" />Secure workspace</StatusBadge>
              <Button variant="ghost" className="lg:hidden" onClick={() => navigate('/settings')}><Settings size={16} />Settings</Button>
            </div>
          </header>
          <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
            {[...navigation, { label: 'Settings', path: '/settings', icon: Settings }].map(({ label, path, icon: Icon }) => (
              <NavLink key={path} to={path} className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs ${isActive ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Icon size={15} />{label}
              </NavLink>
            ))}
          </nav>
          <main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8">
            <Routes>
              <Route path="/" element={<Navigate to="/overview" replace />} />
              <Route path="/overview" element={<Workspace key={`overview-${projectId}`} page="overview" />} />
              <Route path="/projects" element={<Workspace key={`projects-${projectId}`} page="projects" />} />
              <Route path="/environments" element={<Workspace key={`environments-${projectId}`} page="environments" />} />
              <Route path="/configurations" element={<Workspace key={`configurations-${projectId}`} page="configurations" />} />
              <Route path="/compare" element={<Workspace key={`compare-${projectId}`} page="compare" />} />
              <Route path="/validation" element={<Workspace key={`validation-${projectId}`} page="validation" />} />
              <Route path="/history" element={<Workspace key={`history-${projectId}`} page="history" />} />
              <Route path="/audit" element={<Workspace key={`audit-${projectId}`} page="audit" />} />
              <Route path="/settings" element={<Workspace key={`settings-${projectId}`} page="settings" />} />
              <Route path="*" element={<Navigate to="/overview" replace />} />
            </Routes>
          </main>
        </div>
        {notice && <div role="status" className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${notice.type === 'error' ? 'bg-rose-700' : 'bg-slate-900'}`}>
          {notice.type === 'error' ? <ShieldAlert size={16} /> : <CircleCheck size={16} />}{notice.message}
        </div>}
      </div>
    </WorkspaceContext.Provider>
  )
}

export default function App() {
  return <BrowserRouter><Application /></BrowserRouter>
}
