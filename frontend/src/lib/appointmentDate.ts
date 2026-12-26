/**
 * Appointment dates are stored in a few shapes: full ISO ("2026-09-05T10:00:00Z"),
 * and booking-slot strings like "2026-12-19T09:00 AM" that `new Date()` can't parse.
 * Parse them all, and never render "Invalid Date".
 */
export function parseAppointmentDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const direct = new Date(raw);
  if (!Number.isNaN(direct.getTime())) return direct;
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (m) {
    let h = parseInt(m[4], 10);
    const mer = m[6]?.toUpperCase();
    if (mer === "PM" && h < 12) h += 12;
    if (mer === "AM" && h === 12) h = 0;
    return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), h, parseInt(m[5], 10));
  }
  const d = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (d) return new Date(parseInt(d[1], 10), parseInt(d[2], 10) - 1, parseInt(d[3], 10));
  return null;
}

export function formatAppointment(raw?: string | null, withTime = true): string {
  const d = parseAppointmentDate(raw);
  if (!d) return raw ? String(raw) : "—";
  return withTime
    ? d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
