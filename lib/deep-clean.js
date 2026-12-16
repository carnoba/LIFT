// Recursively removes undefined values (Firestore rejects them) while leaving
// FieldValue sentinels and Timestamps intact.
export function deepClean(value) {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value.filter((v) => v !== undefined).map(deepClean);
  }
  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return value; // Timestamp, FieldValue, Date...
    const out = {};
    for (const [key, v] of Object.entries(value)) {
      if (v === undefined) continue;
      out[key] = deepClean(v);
    }
    return out;
  }
  return value;
}
