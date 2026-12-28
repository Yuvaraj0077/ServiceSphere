import { useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, Search, X } from 'lucide-react';

export function buildMapEmbedUrl(lat, lng) {
  const delta = 0.008;
  const left = (lng - delta).toFixed(6);
  const bottom = (lat - delta).toFixed(6);
  const right = (lng + delta).toFixed(6);
  const top = (lat + delta).toFixed(6);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lng}`;
}

export function buildGoogleMapsUrl(lat, lng, address = '') {
  if (lat != null && lng != null) {
    return `https://www.google.com/maps?q=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export async function reverseGeocode(lat, lng) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=en`
  );
  if (!res.ok) throw new Error('Reverse geocoding unavailable');
  const data = await res.json();
  return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export default function LocationPicker({
  value,
  onChange,
  label = 'Location (Auto-Detect or Manual)',
  placeholder = 'Type full address, street, area, or landmark...',
  compact = false,
}) {
  const address = value?.address || '';
  const latitude = value?.latitude ?? null;
  const longitude = value?.longitude ?? null;
  const source = value?.source || '';

  const [mode, setMode] = useState('manual');
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleAutoDetect = () => {
    setError('');
    setMode('auto');
    if (!navigator.geolocation) {
      setError('Location detection is not supported in this browser. Please enter your address manually.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let resolvedAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        try {
          resolvedAddress = await reverseGeocode(lat, lng);
        } catch {
          // Keep coordinate fallback if Nominatim is rate-limited
        }
        onChange({ address: resolvedAddress, latitude: lat, longitude: lng, source: 'auto' });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setError('Location permission denied. You can search or type your address manually below.');
        } else {
          setError('Could not detect your current location. Please search or enter it manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setError('');
    setSearching(true);
    setResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=en&q=${encodeURIComponent(q)}`
      );
      if (!res.ok) throw new Error('Place search failed');
      const data = await res.json();
      setResults(data || []);
      if (!data?.length) {
        setError('No matching places found. Try a broader city/area or type your full address below.');
      }
    } catch {
      setError('Unable to search places right now. You can type your address manually below.');
    } finally {
      setSearching(false);
    }
  };

  const selectPlace = (place) => {
    const lat = Number(Number(place.lat).toFixed(6));
    const lng = Number(Number(place.lon).toFixed(6));
    onChange({
      address: place.display_name,
      latitude: lat,
      longitude: lng,
      source: 'manual',
    });
    setResults([]);
    setSearchQuery('');
    setError('');
  };

  const clearLocation = () => {
    onChange({ address: '', latitude: null, longitude: null, source: '' });
    setResults([]);
    setError('');
  };

  const hasCoords = latitude != null && longitude != null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="label-text mb-0 flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-blue-600" />
          {label}
        </label>
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`rounded-md px-2.5 py-1 transition ${
              mode === 'manual' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Manual / Search
          </button>
          <button
            type="button"
            onClick={handleAutoDetect}
            disabled={locating}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
              mode === 'auto' ? 'bg-blue-600 text-white shadow-sm' : 'text-blue-700 hover:bg-blue-50'
            }`}
          >
            <LocateFixed className={`h-3 w-3 ${locating ? 'animate-spin' : ''}`} />
            {locating ? 'Detecting...' : 'Auto-Detect'}
          </button>
        </div>
      </div>

      {/* Place Search Bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input-field pl-8 text-xs"
            placeholder="Search city, area, or landmark..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching || !searchQuery.trim()}
          className="btn-secondary text-xs py-1.5 px-3 shrink-0"
        >
          {searching ? 'Searching...' : 'Search'}
        </button>
      </div>

      {/* Search Results Dropdown */}
      {results.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white shadow-md divide-y divide-slate-100 max-h-44 overflow-y-auto">
          {results.map((place) => (
            <button
              key={place.place_id}
              type="button"
              onClick={() => selectPlace(place)}
              className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-900 flex items-start gap-2 transition"
            >
              <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span>{place.display_name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Editable Address Field */}
      <div className="relative">
        <input
          type="text"
          className="input-field pr-8"
          placeholder={placeholder}
          value={address}
          onChange={(e) =>
            onChange({
              address: e.target.value,
              latitude,
              longitude,
              source: 'manual',
            })
          }
        />
        {(address || hasCoords) && (
          <button
            type="button"
            onClick={clearLocation}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            title="Clear location"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {error && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
          {error}
        </p>
      )}

      {/* Map Preview when coordinates exist */}
      {hasCoords && !compact && (
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
          <iframe
            title="Selected location map"
            src={buildMapEmbedUrl(latitude, longitude)}
            className="w-full h-40 border-0"
            loading="lazy"
          />
          <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-white border-t border-slate-200">
            <span className="text-slate-500">
              <strong className="text-slate-700 uppercase">{source || 'manual'}</strong> •{' '}
              {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </span>
            <a
              href={buildGoogleMapsUrl(latitude, longitude, address)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
            >
              Open in Maps <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
