export interface ParsedSseEvent {
  event: string;
  data: string;
}

/**
 * Parses completed SSE frames from a streaming text buffer.
 * Supports both LF (`\n\n`) and CRLF (`\r\n\r\n`) frame separators.
 */
export function parseSseBuffer(buffer: string): {
  events: ParsedSseEvent[];
  remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawFrames = normalized.split("\n\n");
  const remainder = rawFrames.pop() ?? "";
  const events: ParsedSseEvent[] = [];

  for (const frame of rawFrames) {
    if (!frame.trim()) continue;
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of frame.split("\n")) {
      if (line.startsWith(":")) continue; // comment/heartbeat
      if (line.startsWith("event:")) {
        const parsedName = line.slice(6).trim();
        if (parsedName) eventName = parsedName;
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length > 0) {
      events.push({ event: eventName, data: dataLines.join("\n") });
    }
  }

  return { events, remainder };
}
