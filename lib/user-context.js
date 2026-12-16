const toMillis = (v) => {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (v.toDate) return v.toDate().getTime();
  if (v.seconds) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};

const scanToContext = (scan) => {
  const a = scan.analysis || {};
  return {
    date: new Date(toMillis(scan.timestamp || scan._sortDate) || Date.now()).toISOString(),
    archetype: a.aesthetic_profile?.archetype || a.aesthetic_match || "Unclassified",
    overall: a.overall_score ?? null,
    metrics: a.metrics || {},
    report: (a.report || []).map((m) => ({ key: m.key, label: m.label, display: m.display, score: m.score })),
    hairline: a.hairline || null,
    skin: a.skin ? { clarity: a.skin.clarity, findings: (a.skin.findings || []).map((x) => x.label) } : null,
    precisionNote: a.precision_note || null,
    strengths: a.aesthetic_profile?.strengths || [],
    focusAreas: a.aesthetic_profile?.growth_areas || [],
    notes: a.coach_notes || "",
  };
};

export function buildUserContext(scans = [], routines = []) {
  const sorted = [...scans].sort(
    (a, b) => toMillis(b.timestamp || b._sortDate) - toMillis(a.timestamp || a._sortDate)
  );
  const latest = sorted[0];
  return {
    latestScan: latest ? scanToContext(latest) : null,
    history: sorted.map(scanToContext),
    routines: routines.map((r) => ({
      name: r.habitName || r.name || "Routine",
      focus: r.focus || "Structure",
      durationDays: r.duration || 28,
      tasks: r.tasks || [],
      checkIns: (r.completedDates || []).length,
      streakDays: r.currentStreak ?? r.streakDays ?? 0,
      timerLog: r.timerLog || [],
    })),
    landmarks: latest?.analysis?.rawLandmarks || null,
  };
}
