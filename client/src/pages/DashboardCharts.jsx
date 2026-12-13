import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { ShieldCheck } from 'lucide-react'
import { EmptyState, Panel, StatusBadge } from '../components/UI'

export default function DashboardCharts({ data }) {
  return (
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Panel className="p-5">
        <div className="flex items-start justify-between"><div><h2 className="font-semibold text-slate-900">Environment distribution</h2><p className="mt-1 text-sm text-slate-500">Your configuration footprint by environment</p></div><StatusBadge tone="blue">{data.stats.environments} total</StatusBadge></div>
        {data.stats.environments ? <div className="mt-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.environmentDistribution} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
              <defs><linearGradient id="envFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.24} /><stop offset="95%" stopColor="#6366f1" stopOpacity={0.01} /></linearGradient></defs>
              <CartesianGrid stroke="#eef2f7" vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <Tooltip />
              <Area type="monotone" dataKey="count" name="Environments" stroke="#6366f1" strokeWidth={2.5} fill="url(#envFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div> : <EmptyState title="No environments yet" description="Create your first environment to see the distribution." />}
      </Panel>
      <Panel className="p-5">
        <div className="flex items-start justify-between"><div><h2 className="font-semibold text-slate-900">Configuration health</h2><p className="mt-1 text-sm text-slate-500">Non-empty configuration values</p></div><ShieldCheck size={19} className="text-emerald-600" /></div>
        <div className="mt-4 flex h-48 items-center">
          <div className="relative h-44 w-1/2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={[{ name: 'Healthy', value: data.health.valid }, { name: 'Issues', value: Math.max(data.health.total - data.health.valid, 0) }]} innerRadius={54} outerRadius={76} paddingAngle={4} dataKey="value" stroke="none">
                <Cell fill="#10b981" /><Cell fill="#fda4af" />
              </Pie><Tooltip /></PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-semibold text-slate-900">{data.health.percent}%</span><span className="text-[11px] text-slate-400">healthy</span></div>
          </div>
          <div className="space-y-3 pl-2 text-sm"><p><span className="mr-2 inline-block size-2 rounded-full bg-emerald-500" />{data.health.valid} valid values</p><p><span className="mr-2 inline-block size-2 rounded-full bg-rose-300" />{data.health.total - data.health.valid} issues</p><p className="text-xs text-slate-400">{data.health.total} configurations checked</p></div>
        </div>
      </Panel>
    </div>
  )
}
