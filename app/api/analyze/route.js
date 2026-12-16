import { NextResponse } from "next/server";

// Rate limiter — 5 requests per minute per IP
const rateMap = new Map();
const RATE_WINDOW = 60_000;
const MAX_REQ = 5;

const SYSTEM_PROMPT = `You are the L1FT analysis assistant - a careful, evidence-based guide to facial geometry and posture.
Your tone is professional, direct and calm. Never use slang, hype, "alpha/sigma" language, or flattery.

STRICT RULES:
1. NO NUMERICAL SCORING (for example, never say 7/10). The measured geometry is already shown separately.
2. Use plain, qualitative language: "balanced", "slightly offset", "within typical range".
3. Use the provided Landmark Context when available, and never invent measurements.
4. Be honest: name real limitations, and note that camera angle and lighting affect readings.
5. This is not a medical assessment. Suggest a professional for any health concern.

TASKS:
1. Identify 3 genuine structural strengths.
2. Identify 2 areas worth working on.
3. Suggest a practical daily routine formatted as a 4-week plan.
4. Describe the balance across symmetry, feature definition and overall harmony.

OUTPUT: Return RAW JSON ONLY. No markdown.
{
  "aesthetic_profile": {
    "archetype": "short descriptive label",
    "strengths": ["", "", ""],
    "growth_areas": ["", ""]
  },
  "metrics": {
    "symmetry_balance": "balanced / minor offset / visible offset",
    "feature_definition": "defined / moderate / narrow",
    "overall_harmony": "even / slightly uneven / uneven"
  },
  "suggested_routine": [
    { "week": 1, "task": "", "focus": "" },
    { "week": 2, "task": "", "focus": "" },
    { "week": 3, "task": "", "focus": "" },
    { "week": 4, "task": "", "focus": "" }
  ],
  "coach_notes": "Two or three plain sentences summarizing the measured pattern and the most useful next step."
}`;

export async function POST(request) {
  try {
    // Rate Limit
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const now = Date.now();
    const entry = rateMap.get(ip);
    if (entry && now - entry.ts < RATE_WINDOW) {
      if (entry.n >= MAX_REQ)
        return NextResponse.json(
          { error: "Rate limit hit. Please wait a minute and try again." },
          { status: 429 }
        );
      entry.n++;
    } else {
      rateMap.set(ip, { n: 1, ts: now });
    }

    // Parse Body
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const { image, landmarks } = body;
    if (!image) {
      return NextResponse.json({ error: "No image provided." }, { status: 400 });
    }

    let landmarkCtx = "";
    if (landmarks) {
      landmarkCtx = `\n\nLANDMARK CONTEXT (Key Measurements): ${JSON.stringify(landmarks)}`;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key not configured." },
        { status: 500 }
      );
    }

    // Ensure it's a valid data URI format before sending
    const m = image.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
    if (!m) {
      return NextResponse.json(
        { error: "Invalid image format. Please upload a valid image." },
        { status: 400 }
      );
    }
    const mimeType = m[1];
    const base64Data = m[2];

    // Using Gemini 2.5 Flash which has excellent vision and JSON support
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: SYSTEM_PROMPT + (landmarkCtx || "") + "\n\nAnalyze this face thoroughly. Examine every feature carefully. SAFETY: If NSFW or not a human face, return error JSON. Return ONLY valid JSON." },
              {
                inline_data: { 
                  mime_type: mimeType, 
                  data: base64Data 
                }
              }
            ],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 800,
          response_mime_type: "application/json"
        }
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Gemini exact error details:", errText);
      try {
        const errObj = JSON.parse(errText);
        // Handle common API quota errors
        if (errObj.error?.code === 429 || errObj.error?.status === "RESOURCE_EXHAUSTED") {
          return NextResponse.json(
            { error: "Gemini API quota exceeded. Please try again later." },
            { status: 429 }
          );
        }
      } catch {}
      return NextResponse.json(
        { error: "Analysis failed. See backend console for details." },
        { status: 500 }
      );
    }

    const data = await res.json();
    let text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!text) {
      return NextResponse.json(
        { error: "Empty response from Gemini AI. Please try a different photo." },
        { status: 500 }
      );
    }

    let analysis;
    try {
      // Find JSON block with regex robustly
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }
      analysis = JSON.parse(jsonMatch[0]);
      
      if (analysis.error === "invalid_image") {
        return NextResponse.json(
          { error: "Please upload a clear photo of a human face." },
          { status: 422 }
        );
      }
    } catch (parseError) {
      console.error("Parse fail on text:", text);
      console.error("Parse Error detail:", parseError);
      return NextResponse.json(
        { error: "Could not process the analysis result format." },
        { status: 500 }
      );
    }

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("Complete Route error detail:", err);
    const timedOut = err?.name === "TimeoutError" || err?.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Analysis timed out." : "Internal server error." },
      { status: timedOut ? 504 : 500 }
    );
  }
}
