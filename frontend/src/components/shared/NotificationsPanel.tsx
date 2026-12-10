import { Bell, CheckCheck } from "lucide-react";
import type { NotificationItem } from "../../types/api";

interface NotificationsPanelProps {
  title: string;
  notifications: NotificationItem[];
  loading: boolean;
  onMarkRead: (id: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

const TYPE_BADGES: Record<string, string> = {
  RED_FLAG_ALERT: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
  MISSED_DOSE: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
  MEDICATION_REMINDER: "bg-[#E3F2F0] text-[#0D4F4C] border-teal-900/15",
  CAREGIVER_CONFIRMATION_REQUEST: "bg-[#E3F2F0] text-[#0D4F4C] border-teal-900/15",
  APPOINTMENT_REMINDER: "bg-sky-50 text-sky-900 border-sky-200",
  REWARD: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
  RECOVERY_TASK: "bg-slate-100 text-slate-700 border-slate-200",
};

export function NotificationsPanel({
  title,
  notifications,
  loading,
  onMarkRead,
  onMarkAllRead,
}: NotificationsPanelProps) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <section className="rounded-xl border border-teal-900/10 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[#0D4F4C]">{title}</h3>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#991B1B] px-2.5 py-0.5 text-xs font-bold text-white">
              {unreadCount} unread
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void onMarkAllRead()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-900/20 px-3 py-1.5 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark All Read
          </button>
        )}
      </div>

      <p className="mb-3 text-xs text-slate-500">
        In-app notifications only (no external SMS, WhatsApp, or push service connected in this
        demo).
      </p>

      {loading ? (
        <p className="py-4 text-sm text-slate-500">Loading notifications...</p>
      ) : notifications.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-[#F9FCFB] p-4 text-center text-xs text-slate-600">
          No notifications yet.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {notifications.map((note) => (
            <li
              key={note.id}
              className={`rounded-xl border p-3.5 ${
                note.is_read
                  ? "border-slate-200 bg-[#F9FCFB]"
                  : "border-[#0D4F4C]/30 bg-white shadow-xs"
              }`}
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        TYPE_BADGES[note.notification_type] ??
                        "border-slate-200 bg-slate-100 text-slate-700"
                      }`}
                    >
                      {note.notification_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-sm font-bold text-[#0F2A2A]">{note.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">{note.message}</p>
                  <p className="text-[11px] text-slate-500">
                    To: {note.recipient_role} ({note.recipient_name}) &bull;{" "}
                    {new Date(note.created_at).toLocaleString()}
                  </p>
                </div>

                {!note.is_read && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead(note.id)}
                    className="shrink-0 rounded-lg border border-teal-900/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
