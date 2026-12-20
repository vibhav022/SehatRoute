import fs from 'fs';
import path from 'path';
import type { AccreditationTier, CityTier, WardType } from './cghsRules';

interface ModelArtifacts {
  version: string;
  trained_at: string;
  backend: string;
  alpha: number;
  feature_names: string[];
  means: number[];
  stds: number[];
  intercept: number;
  coefficients: number[];
  category_residual_quantiles: Record<string, { p10: number; p50: number; p90: number }>;
}

export interface ModelCard {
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
}

export interface MlCostFeatures {
  baseCghsInr: number;
  cityTier: CityTier;
  accreditation: AccreditationTier;
  ward: WardType;
  wardAdjusts: boolean;
  isSecondaryProcedure: boolean;
  complexityTier: 0 | 1 | 2;
  category: 'consultation' | 'lab' | 'imaging' | 'daycare' | 'procedure' | 'surgery';
}

export interface MlPredictionResult {
  p10Inr: number;
  p50Inr: number;
  p90Inr: number;
  confidence: 'high' | 'medium' | 'low';
  topDrivers: Array<{ feature: string; impactPct: number }>;
  modelVersion: string;
  isSyntheticCalibrated: true;
  loaded: boolean;
}

let cachedArtifacts: ModelArtifacts | null = null;
let cachedModelCard: ModelCard | null = null;

function loadArtifactsOnce(): void {
  if (cachedArtifacts && cachedModelCard) return;
  const mlDir = path.resolve(__dirname, '../../ml');
  try {
    const artRaw = fs.readFileSync(path.join(mlDir, 'cost_model_artifacts.json'), 'utf8');
    const cardRaw = fs.readFileSync(path.join(mlDir, 'model_card.json'), 'utf8');
    cachedArtifacts = JSON.parse(artRaw) as ModelArtifacts;
    cachedModelCard = JSON.parse(cardRaw) as ModelCard;
  } catch {
    cachedArtifacts = null;
    cachedModelCard = null;
  }
}

loadArtifactsOnce();

export function getModelCard(): { loaded: boolean; modelCard: ModelCard | null } {
  loadArtifactsOnce();
  return {
    loaded: Boolean(cachedModelCard),
    modelCard: cachedModelCard,
  };
}

export function predictCostRange(features: MlCostFeatures): MlPredictionResult {
  loadArtifactsOnce();

  if (!cachedArtifacts) {
    const base = Math.max(50, features.baseCghsInr);
    return {
      p10Inr: Math.round(base * 0.85),
      p50Inr: Math.round(base),
      p90Inr: Math.round(base * 1.3),
      confidence: 'low',
      topDrivers: [],
      modelVersion: 'unavailable-fallback',
      isSyntheticCalibrated: true,
      loaded: false,
    };
  }

  const art = cachedArtifacts;
  const rawVec = [
    Math.log(Math.max(50, features.baseCghsInr)),
    features.cityTier === 'Y' ? 1 : 0,
    features.cityTier === 'Z' ? 1 : 0,
    features.accreditation === 'non_nabh' ? 1 : 0,
    features.accreditation === 'super_specialty' ? 1 : 0,
    features.wardAdjusts && features.ward === 'general' ? 1 : 0,
    features.wardAdjusts && features.ward === 'private' ? 1 : 0,
    features.isSecondaryProcedure ? 1 : 0,
    features.complexityTier,
    features.category === 'lab' ? 1 : 0,
    features.category === 'imaging' ? 1 : 0,
    features.category === 'daycare' ? 1 : 0,
    features.category === 'procedure' ? 1 : 0,
    features.category === 'surgery' ? 1 : 0,
  ];

  let predLog = art.intercept;
  const contributions: Array<{ feature: string; absContrib: number; signedContrib: number }> = [];

  for (let j = 0; j < art.feature_names.length; j += 1) {
    const z = (rawVec[j] - art.means[j]) / art.stds[j];
    const contrib = z * art.coefficients[j];
    predLog += contrib;
    contributions.push({
      feature: art.feature_names[j],
      absContrib: Math.abs(contrib),
      signedContrib: contrib,
    });
  }

  const q = art.category_residual_quantiles[features.category] ?? { p10: -0.25, p50: 0, p90: 0.25 };
  const p10Inr = Math.max(50, Math.round(Math.exp(predLog + q.p10)));
  const p50Inr = Math.max(p10Inr, Math.round(Math.exp(predLog + q.p50)));
  const p90Inr = Math.max(p50Inr, Math.round(Math.exp(predLog + q.p90)));

  const totalAbs = contributions.reduce((s, c) => s + c.absContrib, 0) || 1;
  const topDrivers = contributions
    .sort((a, b) => b.absContrib - a.absContrib)
    .slice(0, 3)
    .map((c) => ({
      feature: c.feature,
      impactPct: Math.round((c.absContrib / totalAbs) * 100),
    }));

  const confidence: MlPredictionResult['confidence'] =
    features.category === 'consultation' || features.category === 'lab' || features.category === 'imaging'
      ? 'high'
      : features.complexityTier === 2
      ? 'low'
      : 'medium';

  return {
    p10Inr,
    p50Inr,
    p90Inr,
    confidence,
    topDrivers,
    modelVersion: art.version,
    isSyntheticCalibrated: true,
    loaded: true,
  };
}
