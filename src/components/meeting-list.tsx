import type { DeliveryMode, Section } from "@/lib/data/types";
export const deliveryLabel: Record<DeliveryMode, string> = {
  "in-person": "In person",
  hybrid: "Hybrid",
  "online-scheduled": "Scheduled online",
  "online-async": "Asynchronous online",
};
const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export function MeetingList({ sections }: { sections: Section[] }) {
  return (
    <ul className="meetings">
      {sections.flatMap((s) =>
        s.meetings.length
          ? s.meetings.map((m, i) => (
              <li key={`${s.id}-${i}`}>
                {m.kind === "lab" ? "Required lab · " : ""}
                {days[m.weekday]}{" "}
                {m.start && m.end
                  ? `${m.start}–${m.end}`
                  : "· time unconfirmed"}{" "}
                <span className="muted">
                  ({m.startDate} to {m.endDate})
                </span>
              </li>
            ))
          : [
              <li key={s.id}>
                {s.delivery === "online-async"
                  ? "No scheduled meetings recorded; confirm any campus requirements."
                  : "Meeting details unconfirmed."}
              </li>,
            ],
      )}
    </ul>
  );
}
