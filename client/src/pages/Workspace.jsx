import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, Check, ChevronRight, CircleAlert, Clock3, GitCompareArrows,
  KeyRound, LockKeyhole, Plus, RefreshCw, Search, Settings2, Trash2, TriangleAlert,
} from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { useAuth, useWorkspace } from '../contexts'
import {
  Button, EmptyState, Field, Loading, Modal, PageHeading, Panel, StatusBadge, Table,
} from '../components/UI'

const ENVIRONMENT_TYPES = ['Development', 'Testing', 'Staging', 'Production']
const DashboardCharts = lazy(() => import('./DashboardCharts'))

function useProjectRequired() {
  const { projectId } = useWorkspace()
  return projectId
}

function NoProject({ toProjects }) {
  return <Panel><EmptyState title="Start with a project" description="Create a project to organize its environments and configuration variables." action={<Button onClick={toProjects}><Plus size={16} />Create a project</Button>} /></Panel>
}

function Overview() {
  const { projects, toast } = useWorkspace()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/dashboard').then(({ data: response }) => setData(response.data))
      .catch((error) => toast(errorMessage(error), 'error')).finally(() => setLoading(false))
  }, [toast])
  if (loading) return <Loading />
  if (!data) return <Panel><EmptyState title="Dashboard unavailable" description="The dashboard could not load data from the server." action={<Button variant="outline" onClick={() => window.location.reload()}><RefreshCw size={15} />Retry</Button>} /></Panel>

  const stats = [
    { title: 'Total projects', count: data.stats.projects, icon: Settings2, color: 'bg-indigo-50 text-indigo-600', foot: 'Active workspaces' },
    { title: 'Environments', count: data.stats.environments, icon: ActivityIcon, color: 'bg-sky-50 text-sky-600', foot: 'Across all projects' },
    { title: 'Configuration keys', count: data.stats.configurations, icon: KeyRound, color: 'bg-violet-50 text-violet-600', foot: 'Stored variables' },
    { title: 'Configuration issues', count: data.stats.issues, icon: TriangleAlert, color: data.stats.issues ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600', foot: 'Empty or unreadable values' },
  ]

  return (
    <>
      <PageHeading eyebrow="Workspace overview" title="Good to see you." description="A clear view of your projects, environments and configuration health." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <Panel key={stat.title} className="p-5">
          <div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{stat.title}</p><p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{stat.count}</p></div><span className={`grid size-10 place-items-center rounded-xl ${stat.color}`}><stat.icon size={19} /></span></div>
          <p className="mt-3 text-xs text-slate-400">{stat.foot}</p>
        </Panel>)}
      </div>
      <Suspense fallback={<div className="mt-5 grid gap-5 xl:grid-cols-2"><Panel className="h-80 animate-pulse bg-slate-100" /><Panel className="h-80 animate-pulse bg-slate-100" /></div>}>
        <DashboardCharts data={data} />
      </Suspense>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Projects</h2><p className="mt-0.5 text-sm text-slate-500">Recently updated workspaces</p></div><span className="text-xs text-slate-400">{projects.length} projects</span></div>
          {data.projects.length ? <div className="divide-y divide-slate-100">{data.projects.map((project) => <div key={project._id} className="flex items-center gap-3 px-5 py-3.5">
            <span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><KeyRound size={17} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-800">{project.name}</p><p className="truncate text-xs text-slate-400">{project.identifier}</p></div><div className="hidden text-right text-xs text-slate-500 sm:block">{project.environmentCount} env · {project.configurationCount} keys</div><ChevronRight size={16} className="text-slate-300" />
          </div>)}</div> : <EmptyState title="No projects created" description="Your projects will appear here once they’re set up." />}
        </Panel>
        <Panel>
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Recent activity</h2><p className="mt-0.5 text-sm text-slate-500">Latest workspace events</p></div>
          {data.activities.length ? <div className="divide-y divide-slate-100">{data.activities.map((activity) => <div key={activity.id} className="flex gap-3 px-5 py-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500"><Clock3 size={15} /></span>
            <div className="min-w-0"><p className="text-sm text-slate-700">{activity.action.replaceAll('.', ' ')}</p><p className="mt-0.5 text-xs text-slate-400">{activity.actor} · {new Date(activity.createdAt).toLocaleString()}</p></div>
          </div>)}</div> : <EmptyState title="No activity yet" description="Changes you make will be recorded here." />}
        </Panel>
      </div>
    </>
  )
}

function ActivityIcon(props) {
  return <Activity {...props} />
}

function Projects() {
  const { projects, refreshProjects, toast } = useWorkspace()
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState(undefined)
  const [form, setForm] = useState({ name: '', identifier: '', description: '' })
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState(null)

  async function searchProjects(event) {
    event?.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.get('/projects', { params: { search, limit: 100 } })
      setResults(data.data.items)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setLoading(false) }
  }

  function open(project = null) {
    setDialog(project || null)
    setForm(project ? { name: project.name, identifier: project.identifier, description: project.description || '' } : { name: '', identifier: '', description: '' })
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      if (dialog) await api.patch(`/projects/${dialog._id}`, form)
      else await api.post('/projects', form)
      await refreshProjects()
      toast(dialog ? 'Project updated' : 'Project created')
      setResults(null)
      setDialog(undefined)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setBusy(false) }
  }

  async function remove(project) {
    if (!window.confirm(`Delete "${project.name}" and all its environments and configurations?`)) return
    try {
      await api.delete(`/projects/${project._id}`)
      await refreshProjects()
      await searchProjects()
      toast('Project deleted')
    } catch (error) { toast(errorMessage(error), 'error') }
  }

  return (
    <>
      <PageHeading eyebrow="Workspace" title="Projects" description="Organize configuration across independent applications." actions={<Button onClick={() => open()}><Plus size={16} />New project</Button>} />
      <Panel>
        <form className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row" onSubmit={searchProjects}>
          <label className="relative flex-1"><Search size={16} className="absolute left-3 top-2.5 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects by name or identifier…" className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" /></label>
          <Button type="submit" variant="outline" disabled={loading}><Search size={15} />Search</Button>
        </form>
        {loading ? <Loading /> : <Table rows={results || projects} columns={[
          { key: 'name', label: 'Project', render: (project) => <div><p className="font-medium text-slate-900">{project.name}</p><p className="mt-0.5 font-mono text-xs text-slate-400">{project.identifier}</p></div> },
          { key: 'description', label: 'Description', render: (project) => <span className="line-clamp-1 text-slate-500">{project.description || '—'}</span> },
          { key: 'environmentCount', label: 'Environments', render: (project) => project.environmentCount ?? 0 },
          { key: 'configurationCount', label: 'Variables', render: (project) => project.configurationCount ?? 0 },
          { key: 'actions', label: '', className: 'text-right', render: (project) => <div className="flex justify-end gap-1"><Button variant="ghost" onClick={() => open(project)}>Edit</Button><Button variant="ghost" className="text-rose-600" title="Delete project" onClick={() => remove(project)}><Trash2 size={15} /></Button></div> },
        ]} emptyTitle="No projects found" emptyDescription="Create a project, or adjust the search above." />}
      </Panel>
      {dialog !== undefined && <Modal title={dialog ? 'Edit project' : 'Create a project'} onClose={() => setDialog(undefined)}>
        <form className="space-y-4" onSubmit={save}>
          <Field label="Project name" required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label="Identifier" required maxLength={40} pattern="[a-z0-9][a-z0-9-]{1,39}" placeholder="orders-api" value={form.identifier} onChange={(event) => setForm({ ...form, identifier: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
          <Field label="Description" as="textarea" rows={3} maxLength={1000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setDialog(undefined)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save project'}</Button></div>
        </form>
      </Modal>}
    </>
  )
}

function Environments() {
  const projectId = useProjectRequired()
  const { toast } = useWorkspace()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialog, setDialog] = useState(undefined)
  const [form, setForm] = useState({ name: '', type: 'Development', description: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async function load() {
    if (!projectId) return
    try { const { data } = await api.get(`/projects/${projectId}/environments`); setItems(data.data.environments) }
    catch (error) { toast(errorMessage(error), 'error') } finally { setLoading(false) }
  }, [projectId, toast])
  useEffect(() => { load() }, [load])

  function open(item = null) {
    setDialog(item)
    setForm(item ? { name: item.name, type: item.type, description: item.description || '' } : { name: '', type: 'Development', description: '' })
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      if (dialog) await api.patch(`/environments/${dialog._id}`, form)
      else await api.post(`/projects/${projectId}/environments`, form)
      await load()
      toast(dialog ? 'Environment updated' : 'Environment created')
      setDialog(undefined)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setBusy(false) }
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.name}" and its configuration values?`)) return
    try { await api.delete(`/environments/${item._id}`); await load(); toast('Environment deleted') }
    catch (error) { toast(errorMessage(error), 'error') }
  }

  return <>
    <PageHeading eyebrow="Project setup" title="Environments" description="Keep Development, Testing, Staging and Production settings separated." actions={projectId && <Button onClick={() => open()}><Plus size={16} />New environment</Button>} />
    {!projectId ? <NoProject toProjects={() => { window.location.href = '/projects' }} /> : loading ? <Loading /> : items.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => <Panel key={item._id} className="p-5">
        <div className="flex items-start justify-between"><span className={`grid size-10 place-items-center rounded-xl ${item.type === 'Production' ? 'bg-rose-50 text-rose-600' : item.type === 'Staging' ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-600'}`}><ActivityIcon size={19} /></span><div className="flex gap-1"><Button variant="ghost" onClick={() => open(item)}>Edit</Button><Button variant="ghost" className="text-rose-600" onClick={() => remove(item)}><Trash2 size={15} /></Button></div></div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">{item.name}</h2><p className="mt-1 text-sm text-slate-500">{item.description || 'No description provided.'}</p>
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><StatusBadge tone={item.type === 'Production' ? 'red' : item.type === 'Staging' ? 'amber' : 'blue'}>{item.type}</StatusBadge><span className="text-xs text-slate-400">{item.configurationCount} variables</span></div>
      </Panel>)}
    </div> : <Panel><EmptyState title="No environments yet" description="Create your first environment in this project." action={<Button onClick={() => open()}><Plus size={16} />Add environment</Button>} /></Panel>}
    {dialog !== undefined && <Modal title={dialog ? 'Edit environment' : 'Create environment'} onClose={() => setDialog(undefined)}>
      <form className="space-y-4" onSubmit={save}>
        <Field label="Environment name" required maxLength={60} placeholder="Production" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <Field label="Environment type" as="select" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{ENVIRONMENT_TYPES.map((type) => <option key={type}>{type}</option>)}</Field>
        <Field label="Description" as="textarea" rows={3} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setDialog(undefined)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save environment'}</Button></div>
      </form>
    </Modal>}
  </>
}

function Configurations() {
  const projectId = useProjectRequired()
  const { toast } = useWorkspace()
  const [environments, setEnvironments] = useState([])
  const [environmentId, setEnvironmentId] = useState('')
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [dialog, setDialog] = useState(undefined)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ key: '', value: '', description: '', category: 'General', sensitive: false, required: false })

  const loadEnvironments = useCallback(async function loadEnvironments() {
    if (!projectId) return
    try {
      const { data } = await api.get(`/projects/${projectId}/environments`)
      const list = data.data.environments
      setEnvironments(list)
      if (list.length && !list.some((item) => item._id === environmentId)) setEnvironmentId(list[0]._id)
      if (!list.length) { setEnvironmentId(''); setItems([]); setLoading(false) }
    } catch (error) { toast(errorMessage(error), 'error'); setLoading(false) }
  }, [environmentId, projectId, toast])
  const loadConfigs = useCallback(async function loadConfigs() {
    if (!projectId || !environmentId) return
    try {
      const { data } = await api.get('/configurations', { params: { projectId, environmentId, search, category, limit: 100 } })
      setItems(data.data.items)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setLoading(false) }
  }, [category, environmentId, projectId, search, toast])
  useEffect(() => { loadEnvironments() }, [loadEnvironments])
  useEffect(() => { loadConfigs() }, [loadConfigs])

  function open(item = null) {
    setDialog(item)
    setForm(item
      ? { key: item.key, value: '', description: item.description || '', category: item.category || 'General', sensitive: item.sensitive, required: item.required }
      : { key: '', value: '', description: '', category: 'General', sensitive: false, required: false })
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const body = { ...form, key: form.key.trim().toUpperCase() }
    if (dialog && !body.value) delete body.value
    try {
      if (dialog) await api.patch(`/configurations/${dialog._id}`, body)
      else await api.post('/configurations', { ...body, projectId, environmentId })
      await loadConfigs()
      toast(dialog ? 'Configuration updated' : 'Configuration created')
      setDialog(undefined)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setBusy(false) }
  }

  async function remove(item) {
    if (!window.confirm(`Delete ${item.key}? Its version history will remain available.`)) return
    try { await api.delete(`/configurations/${item.id}`); await loadConfigs(); toast('Configuration deleted') }
    catch (error) { toast(errorMessage(error), 'error') }
  }

  const categories = useMemo(() => [...new Set(items.map((item) => item.category).filter(Boolean))], [items])
  return <>
    <PageHeading eyebrow="Configuration" title="Variables" description="Manage environment values with encrypted storage for sensitive keys." actions={projectId && environmentId && <Button onClick={() => open()}><Plus size={16} />Add variable</Button>} />
    {!projectId ? <NoProject toProjects={() => { window.location.href = '/projects' }} /> : environments.length === 0 && !loading ? <Panel><EmptyState title="Create an environment first" description="Configuration variables belong to a project environment." action={<Button onClick={() => { window.location.href = '/environments' }}><Plus size={16} />Set up environments</Button>} /></Panel> : <>
      <Panel className="mb-4 p-4">
        <form className="grid gap-3 md:grid-cols-[minmax(190px,1fr)_minmax(190px,1fr)_minmax(190px,2fr)_auto]" onSubmit={(event) => { event.preventDefault(); loadConfigs() }}>
          <Field label="Environment" as="select" value={environmentId} onChange={(event) => setEnvironmentId(event.target.value)}>{environments.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</Field>
          <Field label="Category" as="select" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</Field>
          <Field label="Search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search keys or descriptions…" />
          <div className="flex items-end"><Button type="submit" variant="outline"><Search size={15} />Search</Button></div>
        </form>
      </Panel>
      <Panel>
        {loading ? <div className="px-5"><Loading /></div> : <Table rows={items} columns={[
          { key: 'key', label: 'Key', render: (item) => <div><p className="font-mono text-xs font-semibold text-slate-900">{item.key}</p><p className="mt-1 max-w-xs truncate text-xs text-slate-400">{item.description || 'No description'}</p></div> },
          { key: 'value', label: 'Value', render: (item) => <span className="inline-flex items-center gap-2 font-mono text-xs">{item.sensitive && <LockKeyhole size={13} className="text-amber-600" />}{item.value}</span> },
          { key: 'category', label: 'Category', render: (item) => <StatusBadge>{item.category}</StatusBadge> },
          { key: 'updatedAt', label: 'Updated', render: (item) => new Date(item.updatedAt).toLocaleDateString() },
          { key: 'actions', label: '', className: 'text-right', render: (item) => <div className="flex justify-end gap-1"><Button variant="ghost" onClick={() => open(item)}>Edit</Button><Button variant="ghost" className="text-rose-600" onClick={() => remove(item)} title="Delete variable"><Trash2 size={15} /></Button></div> },
        ]} emptyTitle="No configuration variables" emptyDescription="Add a variable for this environment to get started." />}
      </Panel>
    </>}
    {dialog !== undefined && <Modal title={dialog ? `Edit ${dialog.key}` : 'Add configuration'} onClose={() => setDialog(undefined)}>
      <form className="space-y-4" onSubmit={save}>
        <Field label="Key" required disabled={Boolean(dialog)} maxLength={120} pattern="[A-Za-z][A-Za-z0-9_]*" placeholder="DATABASE_URL" value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} />
        <Field label={dialog && dialog.sensitive ? 'New value (leave empty to keep unchanged)' : 'Value'} type={form.sensitive ? 'password' : 'text'} required={!dialog} autoComplete="new-password" value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} />
        <Field label="Description" as="textarea" rows={2} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        <Field label="Category" maxLength={60} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
        <div className="space-y-2 rounded-lg border border-slate-200 p-3">
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.sensitive} onChange={(event) => setForm({ ...form, sensitive: event.target.checked })} className="accent-indigo-600" />Encrypt this value and mask it in responses</label>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.required} onChange={(event) => setForm({ ...form, required: event.target.checked })} className="accent-indigo-600" />Required in every environment</label>
        </div>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setDialog(undefined)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save variable'}</Button></div>
      </form>
    </Modal>}
  </>
}

function Compare() {
  const projectId = useProjectRequired()
  const { toast } = useWorkspace()
  const [environments, setEnvironments] = useState([])
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!projectId) return
    api.get(`/projects/${projectId}/environments`).then(({ data: response }) => {
      const list = response.data.environments
      setEnvironments(list)
      setFirst(list[0]?._id || '')
      setSecond(list[1]?._id || '')
    }).catch((error) => toast(errorMessage(error), 'error'))
  }, [projectId, toast])

  async function compare(event) {
    event.preventDefault()
    setLoading(true)
    try {
      const { data: response } = await api.get(`/projects/${projectId}/compare`, { params: { firstEnvironmentId: first, secondEnvironmentId: second } })
      setData(response.data)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setLoading(false) }
  }
  const statusTone = { identical: 'green', different: 'amber', 'missing-in-first': 'red', 'missing-in-second': 'red' }
  const statusLabel = { identical: 'Identical', different: 'Different', 'missing-in-first': 'Only in second', 'missing-in-second': 'Only in first' }
  return <>
    <PageHeading eyebrow="Configuration tools" title="Compare environments" description="Compare keys securely. Sensitive values are checked on the server and never revealed." />
    {!projectId ? <NoProject toProjects={() => { window.location.href = '/projects' }} /> : <Panel className="p-5">
      {environments.length < 2 ? <EmptyState title="Two environments required" description="Add at least two environments to compare configuration." action={<Button onClick={() => { window.location.href = '/environments' }}><Plus size={16} />Manage environments</Button>} /> : <>
        <form onSubmit={compare} className="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr_auto]">
          <Field label="Compare from" as="select" value={first} onChange={(event) => setFirst(event.target.value)}>{environments.map((item) => <option key={item._id} value={item._id}>{item.name} · {item.type}</option>)}</Field>
          <GitCompareArrows className="mb-2 hidden text-slate-400 md:block" size={18} />
          <Field label="Compare to" as="select" value={second} onChange={(event) => setSecond(event.target.value)}>{environments.map((item) => <option key={item._id} value={item._id} disabled={item._id === first}>{item.name} · {item.type}</option>)}</Field>
          <Button type="submit" disabled={loading || first === second}>{loading ? 'Comparing…' : 'Compare'}</Button>
        </form>
        {data && <>
          <div className="mt-6 flex flex-wrap gap-2">{Object.entries(data.summary).map(([status, count]) => <StatusBadge key={status} tone={statusTone[status]}>{count} {statusLabel[status]}</StatusBadge>)}</div>
          <div className="mt-5"><Table rows={data.rows} columns={[
            { key: 'key', label: 'Variable', render: (row) => <span className="font-mono text-xs font-semibold">{row.key}</span> },
            { key: 'firstValue', label: data.environments[0].name, render: (row) => row.sensitive && row.firstPresent ? <span className="inline-flex items-center gap-1 text-slate-400"><LockKeyhole size={13} />Protected</span> : <span className="max-w-[22rem] truncate font-mono text-xs">{row.firstValue ?? '—'}</span> },
            { key: 'secondValue', label: data.environments[1].name, render: (row) => row.sensitive && row.secondPresent ? <span className="inline-flex items-center gap-1 text-slate-400"><LockKeyhole size={13} />Protected</span> : <span className="max-w-[22rem] truncate font-mono text-xs">{row.secondValue ?? '—'}</span> },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge tone={statusTone[row.status]}>{statusLabel[row.status]}</StatusBadge> },
          ]} emptyTitle="No configuration to compare" emptyDescription="Add variables to either environment to see comparison results." /></div>
        </>}
      </>}
    </Panel>}
  </>
}

function Validation() {
  const projectId = useProjectRequired()
  const { toast } = useWorkspace()
  const [environments, setEnvironments] = useState([])
  const [environmentId, setEnvironmentId] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!projectId) return
    api.get(`/projects/${projectId}/environments`).then(({ data }) => { setEnvironments(data.data.environments); setEnvironmentId(data.data.environments[0]?._id || '') })
      .catch((error) => toast(errorMessage(error), 'error'))
  }, [projectId, toast])
  async function run(event) {
    event.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.get(`/projects/${projectId}/validate`, { params: { environmentId } })
      setResult(data.data.result)
    } catch (error) { toast(errorMessage(error), 'error') } finally { setLoading(false) }
  }
  const tone = result?.status === 'failed' ? 'red' : result?.status === 'warning' ? 'amber' : 'green'
  return <>
    <PageHeading eyebrow="Quality checks" title="Validate configuration" description="Run deterministic format, required-key and empty-value checks. Sensitive values stay server-side." />
    {!projectId ? <NoProject toProjects={() => { window.location.href = '/projects' }} /> : <Panel className="p-5">
      {environments.length ? <form onSubmit={run} className="flex flex-wrap items-end gap-3"><Field className="min-w-[220px] flex-1" label="Environment" as="select" value={environmentId} onChange={(event) => setEnvironmentId(event.target.value)}>{environments.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</Field><Button disabled={loading}>{loading ? 'Validating…' : 'Run validation'}</Button></form> : <EmptyState title="No environments to validate" description="Create an environment and add its configuration variables." />}
      {result && <>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-center gap-2"><StatusBadge tone={tone}>{result.status.toUpperCase()}</StatusBadge><span className="text-sm text-slate-600">Overall validation status</span></div><div className="flex gap-4 text-sm"><span className="text-emerald-700">{result.summary.passed} passed</span><span className="text-rose-700">{result.summary.errors} errors</span><span className="text-amber-700">{result.summary.warnings} warnings</span></div></div>
        <div className="mt-5 space-y-3">
          {result.errors.map((item, index) => <div key={`error-${index}`} className="flex gap-3 rounded-lg border border-rose-100 bg-rose-50/60 p-3"><CircleAlert className="mt-0.5 shrink-0 text-rose-600" size={17} /><div><p className="font-mono text-xs font-semibold text-rose-800">{item.key}</p><p className="mt-1 text-sm text-rose-700">{item.message}</p></div></div>)}
          {result.warnings.map((item, index) => <div key={`warning-${index}`} className="flex gap-3 rounded-lg border border-amber-100 bg-amber-50/60 p-3"><TriangleAlert className="mt-0.5 shrink-0 text-amber-600" size={17} /><div><p className="font-mono text-xs font-semibold text-amber-800">{item.key}</p><p className="mt-1 text-sm text-amber-700">{item.message}</p></div></div>)}
          {!result.errors.length && !result.warnings.length && <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700"><Check size={17} />All checks passed for this environment.</div>}
        </div>
      </>}
    </Panel>}
  </>
}

function History() {
  const projectId = useProjectRequired()
  const { toast } = useWorkspace()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async function load() {
    if (!projectId) return
    try { const { data } = await api.get('/configurations/versions', { params: { projectId, limit: 100 } }); setItems(data.data.items) }
    catch (error) { toast(errorMessage(error), 'error') } finally { setLoading(false) }
  }, [projectId, toast])
  useEffect(() => { load() }, [load])
  async function restore(item) {
    if (!window.confirm(`Restore ${item.key} to the state recorded in this version?`)) return
    try { await api.post(`/configurations/versions/${item._id}/restore`); toast(`${item.key} restored`); await load() }
    catch (error) { toast(errorMessage(error), 'error') }
  }
  return <>
    <PageHeading eyebrow="Change management" title="Version history" description="Review configuration changes and restore a previous version when needed." />
    {!projectId ? <NoProject toProjects={() => { window.location.href = '/projects' }} /> : <Panel>
      {loading ? <div className="px-5"><Loading /></div> : <Table rows={items} columns={[
        { key: 'key', label: 'Variable', render: (item) => <span className="font-mono text-xs font-semibold">{item.key}</span> },
        { key: 'action', label: 'Action', render: (item) => <StatusBadge tone={item.action === 'deleted' ? 'red' : item.action === 'restored' ? 'blue' : 'slate'}>{item.action}</StatusBadge> },
        { key: 'previousValue', label: 'Previous value', render: (item) => <span className="font-mono text-xs">{item.previousValue ?? '—'}</span> },
        { key: 'updatedValue', label: 'Updated value', render: (item) => <span className="font-mono text-xs">{item.updatedValue ?? '—'}</span> },
        { key: 'actor', label: 'Changed by', render: (item) => item.actor?.name || 'Unknown' },
        { key: 'createdAt', label: 'When', render: (item) => new Date(item.createdAt).toLocaleString() },
        { key: 'actions', label: '', className: 'text-right', render: (item) => item.snapshot ? <Button variant="outline" onClick={() => restore(item)}>Restore</Button> : null },
      ]} emptyTitle="No versions recorded" emptyDescription="Configuration changes are recorded here automatically." />}
    </Panel>}
  </>
}

function Audit() {
  const projectId = useProjectRequired()
  const { toast } = useWorkspace()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!projectId) return
    api.get('/audit-logs', { params: { projectId, limit: 100 } }).then(({ data }) => setItems(data.data.items))
      .catch((error) => toast(errorMessage(error), 'error')).finally(() => setLoading(false))
  }, [projectId, toast])
  return <>
    <PageHeading eyebrow="Security & governance" title="Audit logs" description="A time-stamped record of project, environment and configuration activity." />
    {!projectId ? <NoProject toProjects={() => { window.location.href = '/projects' }} /> : <Panel>
      {loading ? <div className="px-5"><Loading /></div> : <Table rows={items} columns={[
        { key: 'action', label: 'Action', render: (item) => <span className="font-medium text-slate-800">{item.action.replaceAll('.', ' ')}</span> },
        { key: 'entityType', label: 'Resource', render: (item) => <StatusBadge>{item.entityType}</StatusBadge> },
        { key: 'details', label: 'Details', render: (item) => <span className="font-mono text-xs text-slate-500">{item.details?.key || item.details?.name || '—'}</span> },
        { key: 'actor', label: 'User', render: (item) => item.actor?.name || item.actor?.email || 'You' },
        { key: 'createdAt', label: 'Timestamp', render: (item) => new Date(item.createdAt).toLocaleString() },
      ]} emptyTitle="No audit events" emptyDescription="Recorded workspace events will appear here." />}
    </Panel>}
  </>
}

function SettingsPage() {
  const { user, setUser } = useAuth()
  const { toast } = useWorkspace()
  const [form, setForm] = useState({ name: user.name, email: user.email, currentPassword: '', password: '', confirmPassword: '', compactMode: Boolean(user.preferences?.compactMode) })
  const [busy, setBusy] = useState(false)
  async function save(event) {
    event.preventDefault()
    if (form.password && form.password !== form.confirmPassword) return toast('New passwords do not match', 'error')
    setBusy(true)
    const body = { name: form.name, email: form.email, preferences: { compactMode: form.compactMode } }
    if (form.password) { body.currentPassword = form.currentPassword; body.password = form.password }
    try {
      const { data } = await api.patch('/auth/profile', body)
      setUser(data.data.user)
      setForm({ name: data.data.user.name, email: data.data.user.email, currentPassword: '', password: '', confirmPassword: '', compactMode: Boolean(data.data.user.preferences?.compactMode) })
      toast('Account settings saved')
    } catch (error) { toast(errorMessage(error), 'error') } finally { setBusy(false) }
  }
  return <>
    <PageHeading eyebrow="Workspace preferences" title="Settings" description="Manage your profile, login credentials and account information." />
    <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
      <Panel className="p-5">
        <div className="mb-5"><h2 className="font-semibold text-slate-900">Profile</h2><p className="mt-1 text-sm text-slate-500">Your account identity and sign-in credentials.</p></div>
        <form className="space-y-4" onSubmit={save}>
          <Field label="Full name" required maxLength={80} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Field label="Email address" type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={form.compactMode} onChange={(event) => setForm({ ...form, compactMode: event.target.checked })} className="mt-0.5 accent-indigo-600" />
            <span><span className="block text-sm font-medium text-slate-800">Compact workspace</span><span className="mt-0.5 block text-xs text-slate-500">Use denser spacing across tables and lists.</span></span>
          </label>
          <div className="border-t border-slate-100 pt-4"><h3 className="text-sm font-medium text-slate-800">Change password</h3><p className="mb-4 mt-1 text-xs text-slate-500">Leave blank to keep your current password.</p>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} /><span className="hidden sm:block" /><Field label="New password" type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><Field label="Confirm new password" type="password" minLength={8} autoComplete="new-password" value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} /></div>
          </div>
          <div className="flex justify-end"><Button disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</Button></div>
        </form>
      </Panel>
      <Panel className="h-fit p-5">
        <h2 className="font-semibold text-slate-900">Account information</h2><p className="mt-1 text-sm text-slate-500">Details associated with your ConfigVault account.</p>
        <dl className="mt-5 divide-y divide-slate-100 text-sm">
          <div className="flex justify-between gap-3 py-3"><dt className="text-slate-500">Account created</dt><dd className="text-right text-slate-800">{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</dd></div>
          <div className="flex justify-between gap-3 py-3"><dt className="text-slate-500">Account ID</dt><dd className="max-w-[55%] truncate font-mono text-xs text-slate-600">{user.id}</dd></div>
          <div className="flex justify-between gap-3 py-3"><dt className="text-slate-500">Security</dt><dd className="flex items-center gap-1 text-emerald-700"><LockKeyhole size={14} /> Password protected</dd></div>
        </dl>
        <div className="mt-4 rounded-lg bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-800">Sensitive configuration values are encrypted on the server. They are never returned in plaintext by the API.</div>
      </Panel>
    </div>
  </>
}

export default function Workspace({ page }) {
  if (page === 'overview') return <Overview />
  if (page === 'projects') return <Projects />
  if (page === 'environments') return <Environments />
  if (page === 'configurations') return <Configurations />
  if (page === 'compare') return <Compare />
  if (page === 'validation') return <Validation />
  if (page === 'history') return <History />
  if (page === 'audit') return <Audit />
  if (page === 'settings') return <SettingsPage />
  return <NoProject toProjects={() => { window.location.href = '/projects' }} />
}
