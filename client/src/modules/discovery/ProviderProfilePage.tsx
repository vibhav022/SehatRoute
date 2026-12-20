import { ArrowLeft, MapPin, Phone, PhoneCall, Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DataBadge } from '../../components/shared/DataBadge';
import { PriceTruthBadge, type EvidenceLevel } from '../../components/shared/PriceTruthBadge';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/api';
import { FacilityMap } from './FacilityMap';

interface FacilityDetailResponse {
  facility: {
    id: string;
    is_demo_synthetic: boolean;
    name: string;
    facility_type: string;
    abdm_hfr_id: string | null;
    address_line: string;
    area: string | null;
    city: string;
    state: string;
    pincode: string | null;
    lat: number | null;
    lng: number | null;
    phone: string | null;
    emergency_24x7: boolean;
    pmjay_empaneled: boolean;
    cghs_empaneled: boolean;
    accreditation: string;
  };
  doctors: Array<{
    id: string;
    is_demo_synthetic: boolean;
    full_name: string;
    registration_no: string;
    state_medical_council: string;
    qualification: string;
    specialty: string;
    specialty_evidence: string | null;
  }>;
  services: Array<{
    id: string;
    standard_name: string;
    category: string;
    specialty: string;
    priceStatus: 'available' | 'unavailable';
    price: {
      min_inr: number;
      expected_inr: number;
      max_inr: number;
      applicability_scope: string;
      evidence_level: EvidenceLevel;
      source_label: string;
      checked_date: string | null;
    } | null;
  }>;
}

interface ReviewsResponse {
  count: number;
  averages: {
    appointment: number | null;
    communication: number | null;
    billingTransparency: number | null;
    cleanliness: number | null;
    overall: number | null;
  };
  reviews: Array<{
    id: string;
    overall_rating: number;
    comment: string;
    doctor_name: string | null;
    created_at: string;
  }>;
  disclaimer: string;
}

export function ProviderProfilePage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState<FacilityDetailResponse | null>(null);
  const [reviewsData, setReviewsData] = useState<ReviewsResponse | null>(null);
  const [eligibleConsultId, setEligibleConsultId] = useState<string | null>(null);
  const [ratings, setRatings] = useState({
    appointment: 5,
    communication: 5,
    billingTransparency: 5,
    cleanliness: 5,
    overall: 5,
  });
  const [comment, setComment] = useState('');
  const [reviewSubmittedMsg, setReviewSubmittedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    if (!id) return;
    apiFetch<ReviewsResponse>(`/api/reviews/facility/${id}`)
      .then(setReviewsData)
      .catch(() => undefined);
    if (isAuthenticated) {
      apiFetch<{ eligibleVisits: Array<{ consultation_request_id: string }> }>(
        `/api/reviews/eligible?facilityId=${id}`
      )
        .then((res) =>
          setEligibleConsultId(res.eligibleVisits[0]?.consultation_request_id ?? null)
        )
        .catch(() => setEligibleConsultId(null));
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    if (!id) return;
    apiFetch<FacilityDetailResponse>(`/api/facilities/${id}`)
      .then(setData)
      .catch((err: Error) => setError(err.message));
    void loadReviews();
  }, [id, loadReviews]);

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/app/discover" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Discover
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-500">Loading facility profile...</div>;
  }

  const f = data.facility;

  return (
    <div className="space-y-6">
      <Link to="/app/discover" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Discover
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">{f.name}</h1>
          {f.is_demo_synthetic && <DataBadge variant="demo" />}
          <DataBadge variant="verified" />
          {f.abdm_hfr_id && <DataBadge variant="hfr_placeholder" customLabel={`HFR: ${f.abdm_hfr_id}`} />}
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-teal-600" />
            {f.address_line}, {f.area ? `${f.area}, ` : ''}
            {f.city}, {f.state} {f.pincode ?? ''}
          </span>
          {f.phone && (
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-teal-600" />
              {f.phone}
            </span>
          )}
        </div>

        {f.emergency_24x7 && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-900">
            <PhoneCall className="w-3.5 h-3.5 text-red-600" />
            24×7 Emergency Facility — In a life-threatening emergency, call 112 immediately.
          </div>
        )}
      </div>

      {typeof f.lat === 'number' && typeof f.lng === 'number' && (
        <FacilityMap
          facilities={[
            {
              id: f.id,
              name: f.name,
              area: f.area,
              city: f.city,
              lat: f.lat,
              lng: f.lng,
              emergency24x7: f.emergency_24x7,
            },
          ]}
          selectedId={f.id}
          onSelectFacility={() => undefined}
          userLat={null}
          userLng={null}
          isApproximateLocation={false}
        />
      )}

      {/* Linked Doctors */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Verified Doctors ({data.doctors.length})</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {data.doctors.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-slate-900">{d.full_name}</span>
                {d.is_demo_synthetic && <DataBadge variant="demo" />}
              </div>
              <p className="text-xs text-slate-700">
                {d.qualification} • {d.specialty}
              </p>
              <p className="text-[11px] text-slate-500">
                Reg: {d.registration_no} ({d.state_medical_council}) • Evidence:{' '}
                {d.specialty_evidence ?? 'unverified'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Services & Prices */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Services & Price Provenance</h2>
        <div className="space-y-3">
          {data.services.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1.5">
                <p className="font-bold text-sm text-slate-900">{s.standard_name}</p>
                <p className="text-xs text-slate-500 capitalize">
                  {s.category} • {s.specialty}
                </p>
                {s.priceStatus === 'available' && s.price ? (
                  <PriceTruthBadge
                    source={s.price.source_label}
                    scope={s.price.applicability_scope}
                    lastChecked={s.price.checked_date ?? '—'}
                    evidenceLevel={s.price.evidence_level}
                  />
                ) : (
                  <DataBadge variant="unavailable" />
                )}
              </div>

              <div className="text-right shrink-0">
                {s.priceStatus === 'available' && s.price ? (
                  <p className="text-base font-bold text-teal-700">
                    ₹{s.price.min_inr.toLocaleString('en-IN')} – ₹
                    {s.price.max_inr.toLocaleString('en-IN')}
                  </p>
                ) : (
                  <Link
                    to={`/app/costs?facilityId=${f.id}&serviceIds=${s.id}`}
                    className="inline-block rounded-lg border border-teal-600 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                  >
                    Request Quote
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Phase 8 Verified Visit Reviews */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">
            Verified Visit Reviews ({reviewsData?.count ?? 0})
          </h2>
          {reviewsData?.averages.overall !== null && reviewsData?.averages.overall !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 font-bold text-teal-800">
              <Star className="w-3.5 h-3.5 fill-teal-600 text-teal-600" />
              {reviewsData.averages.overall}/5 Overall Service
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-500">
          {reviewsData?.disclaimer ??
            'Verified service-experience ratings only — NOT clinical outcomes or medical quality.'}
        </p>

        {reviewsData && reviewsData.count > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: 'Appointment', val: reviewsData.averages.appointment },
              { label: 'Communication', val: reviewsData.averages.communication },
              { label: 'Billing Clarity', val: reviewsData.averages.billingTransparency },
              { label: 'Cleanliness', val: reviewsData.averages.cleanliness },
              { label: 'Overall', val: reviewsData.averages.overall },
            ].map((dim) => (
              <div key={dim.label} className="rounded-xl border border-slate-200 bg-canvas p-2.5">
                <p className="text-slate-500">{dim.label}</p>
                <p className="font-bold text-slate-900 text-sm">{dim.val ?? '—'}/5</p>
              </div>
            ))}
          </div>
        )}

        {reviewsData?.reviews.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-canvas p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">{r.overall_rating}/5 Service Experience</span>
              <DataBadge variant="verified" customLabel="Verified Visit" />
            </div>
            {r.comment && <p className="text-slate-700">{r.comment}</p>}
          </div>
        ))}

        {reviewSubmittedMsg && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-teal-900">
            {reviewSubmittedMsg}
          </div>
        )}

        {eligibleConsultId ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/reviews', {
                method: 'POST',
                body: JSON.stringify({
                  consultation_request_id: eligibleConsultId,
                  appointment_rating: ratings.appointment,
                  communication_rating: ratings.communication,
                  billing_transparency_rating: ratings.billingTransparency,
                  cleanliness_rating: ratings.cleanliness,
                  overall_rating: ratings.overall,
                  comment,
                }),
              });
              setReviewSubmittedMsg('Thank you! Your verified-visit review is pending moderation.');
              setComment('');
              setEligibleConsultId(null);
              await loadReviews();
            }}
            className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3"
          >
            <p className="font-bold text-slate-900">Write Verified Review (Completed Visit)</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(['appointment', 'communication', 'billingTransparency', 'cleanliness', 'overall'] as const).map(
                (key) => (
                  <div key={key}>
                    <label className="block text-[11px] capitalize text-slate-600 mb-1">
                      {key}
                    </label>
                    <select
                      value={ratings[key]}
                      onChange={(e) =>
                        setRatings((p) => ({ ...p, [key]: Number(e.target.value) }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} ★
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}
            </div>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your appointment & billing experience (phone numbers automatically scrubbed)..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
            >
              Submit Verified Review
            </button>
          </form>
        ) : (
          <p className="text-slate-500">
            Only patients with a completed consultation at this facility can submit a verified
            service review.
          </p>
        )}
      </div>
    </div>
  );
}
