import { useState } from 'react'
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { Button, Field } from './UI'

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post(`/auth/${mode === 'login' ? 'login' : 'register'}`, form)
      onAuthenticated(data.data)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-10 text-slate-100">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl shadow-black/30 lg:grid-cols-[1fr_0.92fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 lg:flex">
          <div className="absolute -right-32 -top-20 size-96 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative flex items-center gap-3 text-white"><span className="grid size-10 place-items-center rounded-xl bg-indigo-500"><KeyRound size={20} /></span><span className="text-lg font-semibold tracking-tight">ConfigVault</span></div>
          <div className="relative max-w-md">
            <p className="mb-3 text-sm font-medium text-indigo-300">Configuration, under control.</p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight">Ship reliable changes across every environment.</h1>
            <p className="mt-4 text-slate-400">Keep your team’s configuration organized, validated and auditable — with sensitive values encrypted at rest.</p>
          </div>
          <div className="relative flex items-center gap-2 text-sm text-slate-400"><ShieldCheck size={17} className="text-emerald-400" /> Your secrets stay protected.</div>
        </section>
        <section className="flex items-center px-6 py-12 text-slate-900 sm:px-12">
          <form onSubmit={submit} className="mx-auto w-full max-w-sm">
            <p className="mb-2 text-sm font-medium text-indigo-600">{mode === 'login' ? 'Welcome back' : 'Get started'}</p>
            <h2 className="text-3xl font-semibold tracking-tight">{mode === 'login' ? 'Sign in to ConfigVault' : 'Create your account'}</h2>
            <p className="mt-2 text-sm text-slate-500">{mode === 'login' ? 'Manage every environment from one secure workspace.' : 'Your personal workspace is ready in seconds.'}</p>
            <div className="mt-8 space-y-4">
              {mode === 'register' && <Field label="Full name" autoComplete="name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />}
              <Field label="Email address" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
              <Field label="Password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
            </div>
            {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            <Button type="submit" disabled={busy} className="mt-6 w-full py-2.5">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}{!busy && <ArrowRight size={16} />}</Button>
            <p className="mt-6 text-center text-sm text-slate-500">
              {mode === 'login' ? 'New to ConfigVault?' : 'Already have an account?'}{' '}
              <button type="button" className="font-semibold text-indigo-600 hover:text-indigo-700" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>
                {mode === 'login' ? 'Create account' : 'Sign in'}
              </button>
            </p>
          </form>
        </section>
      </div>
    </main>
  )
}
