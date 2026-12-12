"use client";

import { useEffect, useState } from "react";

// Kickoff times are stored in UTC; format them in the viewer's own time
// zone once the page is in the browser. The server render shows UK time so
// the first paint is already sensible for most of the audience.
export default function LocalTime({ iso }: { iso: string }) {
  const [label, setLabel] = useState(() => format(iso, "Europe/London"));

  useEffect(() => {
    setLabel(format(iso));
  }, [iso]);

  return <time dateTime={iso}>{label}</time>;
}

function format(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}
