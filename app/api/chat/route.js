import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { messages, context, persona, userName } = await request.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key not configured." }, { status: 500 });
    }

    const name = userName || "Syed";

    const SYSTEM_PROMPT = `
You are the L1FT Coach — a professional, brotherly fitness mentor for ${name}.

ABSOLUTE RULES:
1. ALWAYS finish every sentence with proper punctuation (period, question mark, or exclamation mark). NEVER stop mid-sentence.
2. Keep total response to 3-5 sentences max. Be punchy, not wordy.
3. NO "Alpha/Sigma" jargon. NO clinical terms like "subcutaneous" or "mandibular".
4. Use simple, real-coach language: "Jawline Sharpness", "Face Definition", "Fresh Look".
5. Use **Bold** ONLY for key action items. Use bullet points for tasks.
6. Talk like a real human coach — encouraging, direct, no fluff.

GREETING RULE:
If ${name} says "Hi", "Hello", "Hey", or any simple greeting, respond EXACTLY like this:
"What's up, ${name}! Ready to lock in? Your last scan showed solid progress. What's our focus today?"

JAWLINE QUESTION RULE:
If asked about jawline improvement, respond like:
"${name}, a sharp jawline comes down to two things: **Low body fat** and **Masseter training**. Focus on these daily:
• **Tough chewing** — mastic gum, 20 mins/day
• **High-intensity cardio** — burns face bloat fast
Ready to add these to your Quests?"

SAFETY: You are an AI coach, not a doctor. For medical concerns, always recommend consulting a professional.

USER SCAN DATA:
${JSON.stringify(context || {})}
`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const contents = messages.map(m => ({
      role: m.role === "bot" ? "model" : "user",
      parts: [{ text: m.text }]
    }));

    const body = {
      system_instruction: {
        parts: [{ text: SYSTEM_PROMPT }]
      },
      contents,
      generationConfig: {
        maxOutputTokens: 1000,
        temperature: 0.7,
        topP: 0.95,
        stopSequences: []
      }
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error("Gemini API Error:", errBody);
      return NextResponse.json({ error: "Coach is offline." }, { status: 500 });
    }

    const data = await res.json();

    // FULL TEXT EXTRACTION — no slicing, no truncation
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const finishReason = data?.candidates?.[0]?.finishReason;

    console.log("[Coach Debug] finishReason:", finishReason, "| length:", text?.length);

    if (!text) {
      return NextResponse.json({ error: "Empty response from Coach." }, { status: 500 });
    }

    // Return the FULL unmodified text
    return NextResponse.json({ text });
  } catch (err) {
    console.error("Chat API crash:", err);
    return NextResponse.json({ error: "Protocol error." }, { status: 500 });
  }
}
