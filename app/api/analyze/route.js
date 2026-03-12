import { NextResponse } from "next/server";

// Rate limiter — 5 requests per minute per IP
const rateMap = new Map();
const RATE_WINDOW = 60_000;
const MAX_REQ = 5;

const SYSTEM_PROMPT = `You are L1FT AI, a professional personal evolution coach. 
Your tone is direct, insightful, and motivational. Be professional and supportive.

SAFETY: If the image is NSFW, violent, or not a human face, return the following JSON exactly: {"error":"invalid_image"}

TASKS:
1. Analyze the face for: Jawline sharpness, Skin clarity, Eye-area definition, and Overall Symmetry. Rate each 1-10.
2. Provide 3 Actionable improvement tips.
3. Suggest a personality/aesthetic archetype match.
4. Provide a "1-Month Transformation Plan" specifically for this user based on their analysis (e.g., specific skincare, exercises, habits).

OUTPUT: Return RAW JSON ONLY. Do not wrap in markdown code blocks. No extra text whatsoever, just the JSON object.
{
  "jawline": { "score": 0, "feedback": "" },
  "skin": { "score": 0, "feedback": "" },
  "eyes": { "score": 0, "feedback": "" },
  "symmetry": { "score": 0, "feedback": "" },
  "overall_aura": "",
  "top_hacks": ["", "", ""],
  "aesthetic_match": "",
  "one_month_plan": ["Week 1: ...", "Week 2: ...", "Week 3: ...", "Week 4: ..."]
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
    const { image } = body;
    if (!image) {
      return NextResponse.json({ error: "No image provided." }, { status: 400 });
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
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: SYSTEM_PROMPT + "\n\nAnalyze this face image thoroughly. Examine every feature carefully. Return ONLY valid JSON." },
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
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
