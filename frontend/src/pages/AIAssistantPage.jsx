import { useEffect, useState } from 'react';
import { Camera, Cpu, Lightbulb, Sparkles, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, resolveAssetUrl } from '../lib/api';
import { DEVICE_CATEGORIES } from '../lib/constants';

export default function AIAssistantPage() {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [deviceCategory, setDeviceCategory] = useState('Mobile');
  const [classResult, setClassResult] = useState(null);
  const [classLoading, setClassLoading] = useState(false);

  const [imgFile, setImgFile] = useState(null);
  const [imgResult, setImgResult] = useState(null);
  const [imgLoading, setImgLoading] = useState(false);

  const [insights, setInsights] = useState(null);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    if (user?.role === 'owner' || user?.role === 'technician') {
      api.get('/ai/insights').then(setInsights).catch(() => {});
    }
  }, [user?.role]);

  const handleClassify = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setAiError('');
    setClassLoading(true);
    try {
      const res = await api.post('/ai/classify', { text, device_category: deviceCategory });
      setClassResult(res);
    } catch (err) {
      setAiError(err.message || 'Issue classification failed.');
    } finally {
      setClassLoading(false);
    }
  };

  const handleAnalyzeImage = async (e) => {
    e.preventDefault();
    if (!imgFile) return;
    setAiError('');
    setImgLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', imgFile);
      const res = await api.post('/ai/analyze-image', fd);
      setImgResult(res);
    } catch (err) {
      setAiError(err.message || 'Image analysis failed.');
    } finally {
      setImgLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
          <Cpu className={`h-6 w-6 ${user?.role === 'customer' ? 'text-emerald-600' : user?.role === 'technician' ? 'text-violet-600' : 'text-blue-600'}`} />
          {user?.role === 'customer'
            ? 'AI Symptom Check'
            : user?.role === 'technician'
            ? 'AI Troubleshooting Assistant'
            : 'AI Business & Diagnostic Insights'}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {user?.role === 'customer'
            ? 'Describe your device problem or upload a photo for a quick preliminary check before visiting the shop.'
            : user?.role === 'technician'
            ? 'Classify fault symptoms, review troubleshooting checklists, and screen device photos with OpenCV.'
            : 'Analyze recurring repair issues, spare-parts demand, visual damage screening, and shop performance insights.'}
        </p>
      </div>

      {aiError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {aiError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Issue Classifier */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Issue Classifier &amp; Troubleshooting</h2>
          </div>
          <form onSubmit={handleClassify} className="space-y-3">
            <div>
              <label className="label-text">Device Category</label>
              <select className="input-field" value={deviceCategory} onChange={(e) => setDeviceCategory(e.target.value)}>
                {DEVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Symptoms / Problem Description</label>
              <textarea
                rows={3}
                className="input-field"
                placeholder="e.g., Phone screen flickers green and bottom half touch is dead after dropping..."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            <button type="submit" disabled={classLoading} className="btn-primary w-full">
              {classLoading ? 'Analyzing...' : 'Classify Issue & Suggest Causes'}
            </button>
          </form>

          {classResult && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm font-bold text-indigo-950">
                  Predicted: {classResult.category}
                </p>
                <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {classResult.confidence}% confidence
                </span>
              </div>

              {classResult.probabilities?.length > 0 && (
                <div className="space-y-1.5">
                  {classResult.probabilities.map((p) => (
                    <div key={p.category} className="flex items-center gap-2">
                      <span className="w-32 truncate text-slate-700 font-medium">{p.category}</span>
                      <div className="flex-1 h-2 rounded-full bg-indigo-100 overflow-hidden">
                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.max(4, p.score)}%` }} />
                      </div>
                      <span className="w-10 text-right font-semibold text-slate-700">{p.score}%</span>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <p className="font-bold text-slate-800 mb-1">Possible Causes</p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                  {(classResult.possible_causes || []).map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-bold text-slate-800 mb-1">Technician Recommendations</p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                  {(classResult.recommendations || []).map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
              <p className="text-[11px] italic text-indigo-700">{classResult.disclaimer}</p>
            </div>
          )}
        </div>

        {/* OpenCV Image Analyzer */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">OpenCV Device Damage Screening</h2>
          </div>
          <form onSubmit={handleAnalyzeImage} className="space-y-3">
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition">
              <Upload className="h-6 w-6 text-slate-400" />
              <span className="font-medium">{imgFile ? imgFile.name : 'Upload damaged device image (PNG/JPG/WEBP)'}</span>
              <span className="text-xs text-slate-400">Screens sharpness, cracks/edges, dark regions &amp; color anomalies</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setImgFile(e.target.files?.[0] || null)}
              />
            </label>
            <button type="submit" disabled={!imgFile || imgLoading} className="btn-primary w-full">
              {imgLoading ? 'Screening Image...' : 'Analyze Image with OpenCV'}
            </button>
          </form>

          {imgResult && (
            <div className="space-y-3 text-xs">
              {(imgResult.annotated_url || imgResult.image_url) && (
                <img
                  src={resolveAssetUrl(imgResult.annotated_url || imgResult.image_url)}
                  alt="Analyzed device"
                  className="w-full h-56 object-cover rounded-xl border border-slate-200 bg-slate-100"
                />
              )}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                  <p className="text-slate-400">Quality</p>
                  <p className="font-bold text-slate-900 uppercase">{imgResult.quality}</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                  <p className="text-slate-400">Crack Lines</p>
                  <p className="font-bold text-slate-900">{imgResult.crack_line_count ?? 0}</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                  <p className="text-slate-400">Severity Hint</p>
                  <p className="font-bold text-slate-900 uppercase">{imgResult.damage_severity}</p>
                </div>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700">
                {(imgResult.findings || []).map((f, i) => <li key={i}>{f}</li>)}
              </ul>
              <p className="text-[11px] italic text-slate-500">{imgResult.disclaimer}</p>
            </div>
          )}
        </div>
      </div>

      {/* Business Insights for owner / technician */}
      {insights && (
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900">Operational &amp; Business Insights</h2>
          </div>
          {(insights.insights || []).length === 0 ? (
            <p className="text-xs text-slate-500">
              Insights will populate automatically as repair tickets and spare-parts transactions are logged.
            </p>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(insights.insights || []).map((item, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-4 text-xs ${
                  item.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50/70 text-amber-950'
                    : item.severity === 'positive'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <p className="font-bold">{item.title}</p>
                <p className="mt-1 opacity-85 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
          )}
        </div>
      )}
    </div>
  );
}
