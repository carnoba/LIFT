const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

// Strips HTML tags, script/style payloads and control characters from any
// user-controlled string before it is stored or rendered.
export function sanitizeText(value, maxLength = 280) {
  if (typeof value !== "string") return "";
  const cleaned = value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/javascript\s*:/gi, "")
    .replace(/data:text\/html/gi, "")
    .replace(CONTROL_CHARS, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return cleaned.slice(0, maxLength);
}

export function sanitizeList(list, maxItems = 10, maxLength = 120) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => sanitizeText(String(item ?? ""), maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function sanitizeRoutine(routine = {}) {
  return {
    ...routine,
    habitName: sanitizeText(routine.habitName || routine.name || "Routine", 80),
    name: routine.name ? sanitizeText(routine.name, 80) : undefined,
    focus: sanitizeText(routine.focus || "Structure", 40),
    summary: routine.summary ? sanitizeText(routine.summary, 280) : undefined,
    tasks: sanitizeList(routine.tasks, 10, 120),
  };
}

export const sanitizeCoachMessage = (text) => sanitizeText(text, 4000);

export function sanitizeProfile({ email, name } = {}) {
  return {
    email: sanitizeText(email || "", 160),
    name: sanitizeText(name || "", 80),
  };
}
