import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Cpu, LocateFixed, ShieldCheck, Smartphone, Wrench } from 'lucide-react';
import { reverseGeocode } from '../components/LocationPicker';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function AuthPage() {
  const { login, register, setupOwner } = useAuth();
  const navigate = useNavigate();

  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    full_name: '',
    shop_name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    latitude: null,
    longitude: null,
  });
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/auth/setup-status')
      .then((res) => {
        if (res.needs_setup) {
          setNeedsSetup(true);
          setMode('setup');
        }
      })
      .catch(() => {})
      .finally(() => setCheckingSetup(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'setup') {
        await setupOwner({
          full_name: form.full_name,
          shop_name: form.shop_name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          address: form.address,
          latitude: form.latitude,
          longitude: form.longitude,
        });
      } else if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          address: form.address,
          latitude: form.latitude,
          longitude: form.longitude,
        });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setError('Location detection is not supported in this browser.');
      return;
    }
    setError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        try {
          address = await reverseGeocode(lat, lng);
        } catch {
          // keep coordinate fallback
        }
        setForm((prev) => ({ ...prev, address, latitude: lat, longitude: lng }));
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError('Could not detect location. Please type your address manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const resetForMode = (nextMode) => {
    setMode(nextMode);
    setError('');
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
            Intelligent service management for mobile &amp; computer repair centers.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            Connect customers, shop owners, and technicians in one unified platform — from repair
            intake and location tracking to AI-assisted diagnostics, spare-parts inventory, and billing.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            {[
              { icon: Smartphone, title: '10-Stage Tracking', text: 'Live status timeline from intake to delivery' },
              { icon: Cpu, title: 'AI Assistance', text: 'Issue classification & visual damage screening' },
              { icon: Wrench, title: 'Tech Workbench', text: 'Diagnosis notes, spare parts & evidence logs' },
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
          ServiceSphere Platform &bull; Secure role-based repair operations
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
            {checkingSetup ? (
              <div className="py-12 text-center text-sm text-slate-500">Preparing secure sign-in...</div>
            ) : needsSetup && mode === 'setup' ? (
              <>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Initialize Your Shop</h2>
                    <p className="text-xs text-slate-500">Create the primary Shop Owner administrator account.</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mb-5">
                  This one-time setup locks automatically after the administrator account is created.
                </p>

                {error && (
                  <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="label-text">Shop / Business Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      placeholder="Your Repair Center Name"
                      value={form.shop_name}
                      onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text">Owner Full Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      placeholder="Full name"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">Email Address</label>
                      <input
                        type="email"
                        required
                        className="input-field"
                        placeholder="owner@yourshop.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label-text">Phone</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Business phone"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="label-text mb-0">Shop Address / Location</label>
                      <button
                        type="button"
                        onClick={detectLocation}
                        disabled={locating}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        <LocateFixed className={`h-3 w-3 ${locating ? 'animate-spin' : ''}`} />
                        {locating ? 'Detecting...' : 'Auto-Detect'}
                      </button>
                    </div>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Street, area, city"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text">Administrator Password (min 8 chars)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      className="input-field"
                      placeholder="Create a strong password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                  </div>
                  <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                    {submitting ? 'Creating Account...' : 'Complete Setup & Launch'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => resetForMode('login')}
                    className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                      mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => resetForMode('register')}
                    className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                      mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'login' ? 'Sign in to ServiceSphere' : 'Customer Registration'}
                </h2>
                <p className="text-sm text-slate-500 mt-1 mb-5">
                  {mode === 'login'
                    ? 'Enter your credentials to access your dashboard.'
                    : 'Register to submit repair requests and track your devices.'}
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
                          placeholder="Your full name"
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
                            placeholder="Phone number"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="label-text mb-0">Location</label>
                            <button
                              type="button"
                              onClick={detectLocation}
                              disabled={locating}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                            >
                              <LocateFixed className={`h-3 w-3 ${locating ? 'animate-spin' : ''}`} />
                              {locating ? 'Detecting...' : 'Auto'}
                            </button>
                          </div>
                          <input
                            type="text"
                            className="input-field"
                            placeholder="City / Address"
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
                      autoComplete="email"
                      className="input-field"
                      placeholder="name@example.com"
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
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="input-field"
                      placeholder="Enter your password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                  </div>

                  <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                    {submitting
                      ? 'Please wait...'
                      : mode === 'login'
                      ? 'Sign In'
                      : 'Create Customer Account'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
