import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, ShieldCheck, Smartphone, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Shop Owner', email: 'owner@servicesphere.local', desc: 'Full operations, billing & analytics' },
  { label: 'Technician', email: 'alex.tech@servicesphere.local', desc: 'Assigned jobs, diagnosis & parts' },
  { label: 'Customer', email: 'maya.customer@servicesphere.local', desc: 'Requests, approvals & tracking' },
];

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    full_name: '',
    email: 'owner@servicesphere.local',
    password: 'Password123!',
    phone: '',
    address: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          address: form.address,
        });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (email) => {
    setMode('login');
    setError('');
    setForm((prev) => ({ ...prev, email, password: 'Password123!' }));
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-900 text-white p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <img src="/icon.svg" alt="ServiceSphere" className="h-10 w-10 rounded-xl" />
          <div>
            <p className="text-xl font-bold tracking-tight">ServiceSphere</p>
            <p className="text-xs text-slate-400">One Platform. Every Repair. Better Management.</p>
          </div>
        </div>

        <div className="relative space-y-6 max-w-lg">
          <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
            Modern AI-powered management for mobile &amp; computer repair shops.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            Connect customers, shop owners, and technicians in one seamless workflow — from initial
            repair tickets and OpenCV damage screening to spare-parts inventory and billing.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            {[
              { icon: Smartphone, title: '10-Stage Tracking', text: 'Real-time status timeline from intake to delivery' },
              { icon: Cpu, title: 'AI Diagnostics', text: 'Scikit-learn classification & OpenCV damage screening' },
              { icon: Wrench, title: 'Tech Workbench', text: 'Diagnosis notes, spare parts & repair evidence' },
              { icon: ShieldCheck, title: 'Role-Based Access', text: 'Dedicated portals for Owner, Tech & Customer' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
                <Icon className="h-5 w-5 text-sky-400 mb-2" />
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-xs text-slate-400 mt-0.5">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          ServiceSphere Platform • Human-in-the-loop AI assistance
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 justify-center">
            <img src="/icon.svg" alt="ServiceSphere" className="h-9 w-9 rounded-xl" />
            <span className="text-xl font-bold text-slate-900">ServiceSphere</span>
          </div>

          <div className="card p-6 sm:p-8">
            <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); setForm((p) => ({ ...p, email: '', password: '' })); }}
                className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Customer Sign Up
              </button>
            </div>

            <h2 className="text-xl font-bold text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your customer account'}
            </h2>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              {mode === 'login'
                ? 'Sign in to access your ServiceSphere portal.'
                : 'Submit repair requests and track your devices in real time.'}
            </p>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="label-text">Full Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      placeholder="Alex Jordan"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">Phone</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="+1 555-0199"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label-text">Address</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="City / Street"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="label-text">Email Address</label>
                <input
                  type="email"
                  required
                  className="input-field"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="label-text">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to ServiceSphere'
                  : 'Create Account'}
              </button>
            </form>
          </div>

          <div className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5">
              Quick Demo Access (password: <code className="text-slate-700">Password123!</code>)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => quickFill(acct.email)}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-left hover:border-blue-400 hover:bg-blue-50/50 transition"
                >
                  <p className="text-xs font-bold text-slate-900">{acct.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{acct.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
