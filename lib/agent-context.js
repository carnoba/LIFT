const b64encode = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const b64decode = (str) => {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = "=".repeat((4 - (normalized.length % 4)) % 4);
  const bin = atob(normalized + pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

export const encodeContext = (obj) => b64encode(JSON.stringify(obj));
export const decodeContext = (str) => JSON.parse(b64decode(str));

export function buildAgentContext({ scan, goal = "Structure", routines = [], challenges = [] }) {
  const analysis = scan?.analysis || {};
  const metrics = analysis.metrics || {};
  const profile = analysis.aesthetic_profile || {};
  const scores = {
    symmetry: analysis.symmetry?.score ?? null,
    jawline: analysis.jawline?.score ?? null,
    eyes: analysis.eyes?.score ?? null,
    skin: analysis.skin?.score ?? null,
  };

  const context = {
    app: "L1FT",
    schema: 1,
    generatedAt: new Date().toISOString(),
    goalFocus: goal,
    latestScan: scan
      ? {
          date: new Date(scan.timestamp?.toDate ? scan.timestamp.toDate() : scan.timestamp || Date.now()).toISOString(),
          archetype: profile.archetype || analysis.aesthetic_match || "Unclassified",
          metrics,
          scores,
          strengths: profile.strengths || [],
          focusAreas: profile.growth_areas || [],
          notes: analysis.coach_notes || "",
        }
      : null,
    routines: routines.map((r) => ({
      name: r.habitName || r.name,
      streakDays: r.currentStreak ?? r.streakDays ?? 0,
      doneToday: r.doneToday ?? false,
    })),
    challenges: challenges.map((c) => ({
      id: c.id,
      title: c.title,
      progressDays: c.progressDays ?? 0,
      totalDays: c.totalDays ?? 0,
    })),
  };

  const lines = [
    "# L1FT analysis context",
    "",
    `Generated: ${context.generatedAt}`,
    `Goal focus: ${goal}`,
  ];

  if (context.latestScan) {
    const s = context.latestScan;
    lines.push(
      "",
      "## Latest scan",
      `- Date: ${s.date}`,
      `- Profile: ${s.archetype}`,
      `- Symmetry balance: ${metrics.symmetry_balance || "n/a"}`,
      `- Feature definition: ${metrics.feature_definition || "n/a"}`,
      `- Overall harmony: ${metrics.overall_harmony || "n/a"}`,
      `- Landmark scores (0-10): symmetry ${scores.symmetry ?? "n/a"}, jawline ${scores.jawline ?? "n/a"}, eyes ${scores.eyes ?? "n/a"}, skin ${scores.skin ?? "n/a"}`,
      `- Strengths: ${(s.strengths || []).join(", ") || "n/a"}`,
      `- Focus areas: ${(s.focusAreas || []).join(", ") || "n/a"}`
    );
  } else {
    lines.push("", "## Latest scan", "No scan saved yet.");
  }

  lines.push("", "## Active routines");
  if (context.routines.length) {
    context.routines.forEach((r) => lines.push(`- ${r.name} (${r.streakDays} day streak${r.doneToday ? ", done today" : ""})`));
  } else {
    lines.push("- None yet.");
  }

  if (context.challenges.length) {
    lines.push("", "## Community challenges");
    context.challenges.forEach((c) => lines.push(`- ${c.title}: ${c.progressDays}/${c.totalDays} days`));
  }

  lines.push(
    "",
    "## Request",
    "Using the measurements above, suggest a short daily routine and flag anything worth tracking over the next 2 weeks. Keep recommendations evidence-based and non-medical."
  );

  const markdown = lines.join("\n");
  return { context, markdown };
}

export function contextUrl(base, context) {
  return `${base}/api/context?context=${encodeContext(context)}`;
}
