import { Calendar, FileText, HeartPulse, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../animations';
import {
  AppointmentCard,
  type PatientConsultationItem,
} from '../../components/patient/AppointmentCard';
import { HealthMetricCard } from '../../components/patient/HealthMetricCard';
import { HealthTipsCard } from '../../components/patient/HealthTipsCard';
import { HeartVisualPanel } from '../../components/patient/HeartVisualPanel';
import { PriorityCard } from '../../components/patient/PriorityCard';
import { QuickActionsGrid } from '../../components/patient/QuickActionsGrid';
import { WelcomeBanner } from '../../components/patient/WelcomeBanner';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';

interface DashboardMetrics {
  healthRecords: number;
  documents: number;
  consultations: number;
  familyMembers: number;
}

export function DashboardPage() {
  const { t } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(isAuthenticated);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    healthRecords: 0,
    documents: 0,
    consultations: 0,
    familyMembers: 0,
  });
  const [nextAppointment, setNextAppointment] = useState<PatientConsultationItem | null>(null);

  useGSAP(
    () => {
      if (!rootRef.current || prefersReducedMotion()) return;
      gsap.from('.sr-portal-card', {
        y: 12,
        opacity: 0,
        duration: 0.42,
        stagger: 0.04,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
      });
    },
    { scope: rootRef }
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      setMetrics({ healthRecords: 0, documents: 0, consultations: 0, familyMembers: 0 });
      setNextAppointment(null);
      return;
    }

    let active = true;
    setLoading(true);

    Promise.allSettled([
      apiFetch<{
        profile: {
          blood_group?: string | null;
          allergies_text?: string | null;
          chronic_conditions_text?: string | null;
        } | null;
      }>('/api/vault/profile'),
      apiFetch<{ documents: unknown[] }>('/api/vault/documents'),
      apiFetch<{ requests: PatientConsultationItem[] }>('/api/consultations/mine'),
      apiFetch<{ members: unknown[] }>('/api/family'),
    ])
      .then(([profileRes, docsRes, consultsRes, familyRes]) => {
        if (!active) return;

        let healthRecordCount = 0;
        if (profileRes.status === 'fulfilled' && profileRes.value.profile) {
          const p = profileRes.value.profile;
          if (p.blood_group) healthRecordCount += 1;
          if (p.allergies_text) healthRecordCount += 1;
          if (p.chronic_conditions_text) healthRecordCount += 1;
        }

        const docsCount =
          docsRes.status === 'fulfilled' ? (docsRes.value.documents?.length ?? 0) : 0;

        const requests =
          consultsRes.status === 'fulfilled' ? (consultsRes.value.requests ?? []) : [];
        const upcoming = requests.filter(
          (r) => r.status === 'requested' || r.status === 'accepted'
        );

        const familyCount =
          familyRes.status === 'fulfilled' ? (familyRes.value.members?.length ?? 0) : 0;

        setMetrics({
          healthRecords: healthRecordCount,
          documents: docsCount,
          consultations: requests.length,
          familyMembers: familyCount,
        });
        setNextAppointment(upcoming[0] ?? requests[0] ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  // Preserve Care Copilot deep links like /app?q=... or /app?session=...
  const searchParams = new URLSearchParams(location.search);
  if (searchParams.has('q') || searchParams.has('session')) {
    return <Navigate to={`/app/copilot${location.search}`} replace />;
  }

  return (
    <div ref={rootRef} className="space-y-6">
      {/* Section 01: Personalized Welcome Banner */}
      <WelcomeBanner userName={user?.name} />

      {/* Section 02: 4 Health Overview Metrics */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <HealthMetricCard
          icon={HeartPulse}
          label={t.patientPortal.metrics.healthRecords}
          value={metrics.healthRecords}
          loading={loading}
          actionLabel={t.patientPortal.metrics.view}
          to="/app/vault"
        />
        <HealthMetricCard
          icon={FileText}
          label={t.patientPortal.metrics.documents}
          value={metrics.documents}
          loading={loading}
          actionLabel={t.patientPortal.metrics.view}
          to="/app/documents"
        />
        <HealthMetricCard
          icon={Calendar}
          label={t.patientPortal.metrics.consultations}
          value={metrics.consultations}
          loading={loading}
          actionLabel={t.patientPortal.metrics.view}
          to="/app/consults"
        />
        <HealthMetricCard
          icon={Users}
          label={t.patientPortal.metrics.familyMembers}
          value={metrics.familyMembers}
          loading={loading}
          actionLabel={t.patientPortal.metrics.manage}
          to="/app/family"
        />
      </div>

      {/* Section 03 & 04: Upcoming Appointment + Quick Actions */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <AppointmentCard appointment={nextAppointment} loading={loading} />
        </div>
        <div className="lg:col-span-5">
          <QuickActionsGrid />
        </div>
      </div>

      {/* Section 05, 06, 07: Health Tips + Priority + Visual Panel */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4">
          <HealthTipsCard />
        </div>
        <div className="lg:col-span-4">
          <PriorityCard />
        </div>
        <div className="lg:col-span-4">
          <HeartVisualPanel />
        </div>
      </div>
    </div>
  );
}
