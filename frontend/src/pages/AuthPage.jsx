import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Cpu,
  LocateFixed,
  ShieldCheck,
  Smartphone,
  User,
  Wrench,
} from 'lucide-react';
import { reverseGeocode } from '../components/LocationPicker';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const PORTALS = [
  {
    key: 'customer',
    label: 'Customer',
    portalTitle: 'Customer Portal',
    desc: 'Submit repairs, approve estimates & track status',
    icon: User,
    activeCard: 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20',
    iconBox: 'bg-emerald-600 text-white',
    button: 'bg-emerald-600 hover:bg-emerald-700',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  {
    key: 'technician',
    label: 'Technician',
    portalTitle: 'Tech Workbench',
    desc: 'Inspect jobs, log parts & update progress',
    icon: Wrench,
    activeCard: 'border-violet-500 bg-violet-50/70 ring-2 ring-violet-500/20',
    iconBox: 'bg-violet-600 text-white',
    button: 'bg-violet-600 hover:bg-violet-700',
    badge: 'bg-violet-100 text-violet-800',
  },
  {
    key: 'owner',
    label: 'Shop Owner',
    portalTitle: 'Owner Portal',
    desc: 'Manage team, inventory, billing & analytics',
    icon: ShieldCheck,
    activeCard: 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20',
    iconBox: 'bg-blue-600 text-white',
    button: 'bg-blue-600 hover:bg-blue-700',
    badge: 'bg-blue-100 text-blue-800',
  },
];

export default function AuthPage() {
  const { login, register, setupOwner } = useAuth();
  const navigate = useNavigate();

  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState('customer');
  const [mode, setMode] = useState('login'); // login | register | setup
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
          setSelectedPortal('owner');
          setMode('setup');
        }
      })
      .catch(() => {})
      .finally(() => setCheckingSetup(false));
  }, []);

  const currentPortal = PORTALS.find((p) => p.key === selectedPortal) || PORTALS[0];

  const handleSelectPortal = (portalKey) => {
    setSelectedPortal(portalKey);
    setError('');
    setForm((prev) => ({ ...prev, email: '', password: '' }));
    if (portalKey === 'owner' && needsSetup) {
      setMode('setup');
    } else {
      setMode('login');
    }
  };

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
      } else if (mode === 'register') {
        await register({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          address: form.address,
          latitude: form.latitude,
          longitude: form.longitude,
        });
      } else {
        await login(form.email, form.password, selectedPortal);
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
        setError('Could not detect location. Please enter your address manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-900 text-white p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <img src="/icon.svg" alt="ServiceSphere" className="h-10 w-10 rounded-xl" />
          <div>
            <p className="text-xl font-bold tracking-tight">ServiceSphere</p>
            <p className="text-xs text-slate-400">One Platform. Every Repair. Better Management.</p>
          </div>
        </div>

        <div className="relative space-y-6 max-w-lg">
          <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
            Dedicated portals for customers, technicians &amp; shop owners.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            Choose your portal to sign in securely — from repair requests and GPS location
            pinning to AI-assisted diagnostics, spare-parts inventory, and billing.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            {[
              { icon: Smartphone, title: '10-Stage Tracking', text: 'Live progress from submission to delivery' },
              { icon: Cpu, title: 'AI Assistance', text: 'Issue classification & damage screening' },
              { icon: Wrench, title: 'Tech Workbench', text: 'Diagnosis notes, spare parts & evidence' },
              { icon: ShieldCheck, title: 'Verified Roles', text: 'Strict role-based access per portal' },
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
          ServiceSphere Platform &bull; Secure Role-Based Access
        </p>
      </div>

      {/* Right Auth Column */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-4">
          <div className="lg:hidden flex items-center gap-2.5 justify-center mb-1">
            <img src="/icon.svg" alt="ServiceSphere" className="h-9 w-9 rounded-xl" />
            <span className="text-xl font-bold text-slate-900">ServiceSphere</span>
          </div>

          {/* Step 1: Choose Portal */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 text-center">
              Choose Your Portal
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {PORTALS.map((portal) => {
                const Icon = portal.icon;
                const active = selectedPortal === portal.key;
                return (
                  <button
                    key={portal.key}
                    type="button"
                    onClick={() => handleSelectPortal(portal.key)}
                    className={`rounded-xl border p-3 text-center transition ${
                      active
                        ? portal.activeCard
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-lg ${
                        active ? portal.iconBox : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <p className="text-xs font-bold text-slate-900">{portal.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Role-specific Sign In / Sign Up Card */}
          <div className="card p-6 sm:p-7">
            {checkingSetup ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading portal...</div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div>
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${currentPortal.badge}`}>
                      {currentPortal.portalTitle}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1.5">
                      {mode === 'setup'
                        ? 'Create Shop Owner Account'
                        : mode === 'register'
                        ? 'Customer Sign Up'
                        : `${currentPortal.label} Sign In`}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">{currentPortal.desc}</p>
                  </div>
                  {mode === 'setup' && (
                    <Building2 className="h-6 w-6 text-blue-600 shrink-0 mt-1" />
                  )}
                </div>

                {/* Only Customer portal exposes self-registration Sign Up tab */}
                {selectedPortal === 'customer' && (
                  <div className="flex rounded-lg bg-slate-100 p-1 mb-5">
                    <button
                      type="button"
                      onClick={() => { setMode('login'); setError(''); }}
                      className={`flex-1 rounded-md py-2 text-xs font-semibold transition ${
                        mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMode('register'); setError(''); }}
                      className={`flex-1 rounded-md py-2 text-xs font-semibold transition ${
                        mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                )}

                {selectedPortal === 'technician' && (
                  <div className="mb-4 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-900">
                    Technician accounts are created by your <strong>Shop Owner</strong> inside <em>Team &amp; Customers</em>.
                  </div>
                )}

                {selectedPortal === 'owner' && needsSetup && mode === 'setup' && (
                  <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                    No Shop Owner exists yet. Complete this one-time setup to register your shop and unlock the platform.
                  </div>
                )}

                {error && (
                  <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3.5">
                  {mode === 'setup' && (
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
                  )}

                  {(mode === 'register' || mode === 'setup') && (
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
                      autoComplete="off"
                      className="input-field"
                      placeholder="name@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="label-text">
                      Password {mode === 'setup' ? '(min 8 characters)' : ''}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={mode === 'setup' ? 8 : 6}
                      autoComplete="new-password"
                      className="input-field"
                      placeholder="Enter your password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50 transition ${currentPortal.button}`}
                  >
                    {submitting
                      ? 'Please wait...'
                      : mode === 'setup'
                      ? 'Initialize Shop & Continue'
                      : mode === 'register'
                      ? 'Create Customer Account'
                      : `Sign In as ${currentPortal.label}`}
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
