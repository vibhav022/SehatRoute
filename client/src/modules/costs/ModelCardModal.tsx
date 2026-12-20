import { Cpu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

interface ModelCardData {
  loaded: boolean;
  modelCard: {
    model_name: string;
    version: string;
    dataset_type: string;
    training_backend: string;
    sample_count: number;
    train_test_split: string;
    metrics: {
      mae_inr: number;
      rmse_inr: number;
      r2_log: number;
      interval_80_coverage_pct: number;
      median_relative_error_pct: number;
    };
    intended_use: string;
    limitations: string[];
    trained_at: string;
  } | null;
}

export function ModelCardModal({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<ModelCardData | null>(null);

  useEffect(() => {
    apiFetch<ModelCardData>('/api/costs/model-card')
      .then(setData)
      .catch(() => setData({ loaded: false, modelCard: null }));
  }, []);

  const card = data?.modelCard;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-teal-600" />
            <h2 className="text-lg font-bold text-slate-900">ML Cost-Spread Model Card</h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!data && <p className="text-xs text-slate-500">Loading model card...</p>}

        {data && !card && (
          <p className="text-xs text-amber-800">Model artifacts not loaded on server.</p>
        )}

        {card && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 font-semibold text-purple-900">
              Dataset Disclosure: {card.dataset_type} ({card.sample_count.toLocaleString()} samples)
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-[11px] text-slate-500">Test MAE</p>
                <p className="font-bold text-slate-900 text-sm">
                  ₹{card.metrics.mae_inr.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-[11px] text-slate-500">Test RMSE</p>
                <p className="font-bold text-slate-900 text-sm">
                  ₹{card.metrics.rmse_inr.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-[11px] text-slate-500">Log R²</p>
                <p className="font-bold text-slate-900 text-sm">{card.metrics.r2_log}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-[11px] text-slate-500">80% Interval Cov.</p>
                <p className="font-bold text-teal-700 text-sm">
                  {card.metrics.interval_80_coverage_pct}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-[11px] text-slate-500">Med. Rel. Error</p>
                <p className="font-bold text-slate-900 text-sm">
                  {card.metrics.median_relative_error_pct}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-[11px] text-slate-500">Split</p>
                <p className="font-semibold text-slate-800">{card.train_test_split}</p>
              </div>
            </div>

            <div>
              <p className="font-semibold text-slate-800 mb-1">Intended Use</p>
              <p className="text-slate-600 leading-relaxed">{card.intended_use}</p>
            </div>

            <div>
              <p className="font-semibold text-slate-800 mb-1">Limitations</p>
              <ul className="list-disc pl-4 text-slate-600 space-y-1">
                {card.limitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>

            <p className="text-[11px] text-slate-400">
              Version: {card.version} • Backend: {card.training_backend} • Trained:{' '}
              {new Date(card.trained_at).toLocaleDateString()}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
