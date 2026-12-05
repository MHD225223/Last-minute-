import type { CunySection } from "@/lib/cuny/types";
export function CunyMeetings({ section }: { section: CunySection }) {
  const lines = section.meetingText.map((time, index) => ({
    time,
    dates: section.dateText[index] ?? "Dates not supplied",
    room: section.rooms[index] ?? "Room not supplied",
  }));
  const unique = [
    ...new Map(lines.map((line) => [JSON.stringify(line), line])).values(),
  ];
  return (
    <ul className="meetings">
      {unique.map((line, index) => (
        <li key={index}>
          {line.time} · {line.dates} · {line.room}
        </li>
      ))}
    </ul>
  );
}
