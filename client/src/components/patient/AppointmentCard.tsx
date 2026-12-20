import { ArrowRight, Calendar, Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export interface PatientConsultationItem {
  id: string;
  slot_date: string | null;
  start_time: string | null;
  end_time: string | null;
  mode: string | null;
  doctor_name: string;
  facility_name: string | null;
  city: string | null;
  status: string;
}

interface AppointmentCardProps {
  appointment: PatientConsultationItem | null;
  loading?: boolean;
}

export function AppointmentCard({ appointment, loading = false }: AppointmentCardProps) {
  const { t, language } = useI18n();

  const dateObj = appointment?.slot_date ? new Date(appointment.slot_date) : null;
  const monthLabel = dateObj
    ? dateObj.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', { month: 'short' }).toUpperCase()
    : '—';
  const dayNum = dateObj ? dateObj.getDate() : '—';
  const weekdayLabel = dateObj
    ? dateObj.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' })
    : '';

  return (
    <div className="sr-portal-card rounded-2xl border border-portal-border bg-portal-card p-6 flex flex-col justify-between gap-5 h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Calendar className="w-4 h-4 text-portal-lime" aria-hidden="true" />
          <h3 className="text-base font-semibold text-portal-textPrimary">
            {t.patientPortal.appointment.title}
          </h3>
        </div>
        <Link
          to="/app/consults"
          className="inline-flex items-center gap-1 rounded-full border border-portal-border bg-portal-surface px-3 py-1 text-xs font-medium text-portal-textPrimary hover:border-portal-green/50"
        >
          <span>{t.patientPortal.appointment.viewAll}</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="h-24 rounded-2xl bg-portal-surface animate-pulse" />
      ) : appointment ? (
        <div className="rounded-2xl border border-portal-border bg-portal-cardElevated p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 shrink-0 rounded-2xl border border-portal-border bg-portal-surface py-2.5 text-center">
              <p className="text-[10px] font-semibold tracking-wider text-portal-lime">{monthLabel}</p>
              <p className="text-2xl font-bold text-portal-textPrimary leading-tight">{dayNum}</p>
              {weekdayLabel && (
                <p className="text-[10px] text-portal-textSecondary">{weekdayLabel}</p>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-portal-textPrimary truncate">
                  {appointment.doctor_name}
                </p>
                <span className="rounded-full border border-portal-border bg-portal-surface px-2 py-0.5 text-[10px] font-medium uppercase text-portal-lime">
                  {appointment.status}
                </span>
              </div>
              <p className="text-xs text-portal-textSecondary flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-portal-green shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {[appointment.facility_name, appointment.city].filter(Boolean).join(', ') || 'Verified Facility'}
                </span>
              </p>
              {(appointment.start_time || appointment.mode) && (
                <p className="text-xs text-portal-textMuted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-portal-green shrink-0" aria-hidden="true" />
                  <span>
                    {[appointment.start_time, appointment.end_time].filter(Boolean).join(' – ')}
                    {appointment.mode ? ` • ${appointment.mode}` : ''}
                  </span>
                </p>
              )}
            </div>
          </div>

          <Link
            to="/app/consults"
            className="inline-flex items-center gap-1.5 rounded-full border border-portal-border bg-portal-surface px-4 py-2 text-xs font-semibold text-portal-textPrimary hover:border-portal-lime/60 shrink-0"
          >
            <span>{t.patientPortal.appointment.viewDetails}</span>
            <ArrowRight className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-portal-border bg-portal-cardElevated/60 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-portal-textPrimary">
              {t.patientPortal.appointment.emptyTitle}
            </p>
            <p className="text-xs text-portal-textSecondary">
              {t.patientPortal.appointment.emptySubtitle}
            </p>
          </div>
          <Link
            to="/app/consults"
            className="inline-flex items-center gap-1.5 rounded-full bg-portal-lime px-4 py-2 text-xs font-semibold text-portal-bg hover:brightness-95"
          >
            <span>{t.patientPortal.appointment.exploreDoctors}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
