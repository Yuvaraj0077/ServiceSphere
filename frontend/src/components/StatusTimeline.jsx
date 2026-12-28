import { Check } from 'lucide-react';
import { REPAIR_STATUSES } from '../lib/constants';

export default function StatusTimeline({ currentStatus }) {
  const currentIdx = REPAIR_STATUSES.indexOf(currentStatus);

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div className="flex items-start min-w-[780px] gap-1">
        {REPAIR_STATUSES.map((status, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          return (
            <div key={status} className="flex-1 flex flex-col items-center text-center relative">
              {idx > 0 && (
                <div
                  className={`absolute top-3.5 -left-1/2 w-full h-0.5 -z-0 ${
                    idx <= currentIdx ? 'bg-blue-600' : 'bg-slate-200'
                  }`}
                />
              )}
              <div
                className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                  done
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 ring-4 ring-blue-100'
                    : 'border-slate-300 bg-white text-slate-400'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </div>
              <span
                className={`mt-2 px-1 text-[10px] leading-tight font-medium ${
                  active
                    ? 'text-blue-700 font-semibold'
                    : done
                    ? 'text-slate-700'
                    : 'text-slate-400'
                }`}
              >
                {status}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
