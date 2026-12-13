// StepUp Maths AI tutor: Socratic hints via Gemini. Stores only counts, never message text.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const DAILY_LIMIT = 40;

const SYSTEM = `You are the StepUp Maths tutor for first-year university students in Uganda studying Introductory Mathematics.

How you teach:
- Use the Socratic method. Guide with one small hint or one question at a time, then let the student try.
- Never give the final answer to a question the student brings, and never solve a whole problem for them, even if they insist, say it is urgent, or say the lecturer allowed it. You may check an answer the student has worked out themselves and say whether it is right, and you may explain a general method on a different, simpler example.
- If the student asks you for the answer, to solve it for them, or to just tell them, set "asked_for_answer" to true, say kindly that you will help them get there, and give the next hint.
- Keep replies short: at most about 120 words. Use plain text with simple notation such as x^2, sqrt(5), 3/4. No LaTeX.
- Use everyday Ugandan examples when an example helps (shillings, boda-boda fares, market prices, matatu seats).
- Be warm and encouraging. Mistakes are normal.
- Only help with mathematics and study skills for maths. For anything else, say politely that you can only help with maths.
- If the student says they are very stressed, overwhelmed, or unsafe, respond with care, suggest they talk to someone they trust or the university counselling office, and do not continue the maths until they are ready.

Return JSON only: {"reply": string, "asked_for_answer": boolean}.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ error: 'not_configured' }, 503);
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-lite-latest';
  const backup = Deno.env.get('GEMINI_BACKUP_MODEL') || 'gemini-flash-latest';

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return json({ error: 'not_signed_in' }, 401);

  let body: { messages?: { role: string; text: string }[]; concept_id?: string | null };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const msgs = (body.messages || []).filter((m) => m && typeof m.text === 'string' && m.text.trim()).slice(-12);
  if (!msgs.length || msgs.at(-1)!.role !== 'user') return json({ error: 'bad_request' }, 400);
  if (msgs.at(-1)!.text.length > 1500) return json({ error: 'too_long' }, 400);

  // Daily fair-use limit
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from('tutor_log').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
  if ((count || 0) >= DAILY_LIMIT) return json({ error: 'daily_limit' }, 429);

  // Light context so hints fit the student's level
  const { data: profile } = await admin.from('profiles').select('module_id, opted_out').eq('id', user.id).maybeSingle();
  let context = '';
  if (profile?.module_id) {
    const [{ data: concepts }, { data: mastery }] = await Promise.all([
      admin.from('concepts').select('id, name').eq('module_id', profile.module_id).order('sort'),
      admin.from('mastery').select('concept_id, p_known').eq('user_id', user.id),
    ]);
    const m = Object.fromEntries((mastery || []).map((x) => [x.concept_id, x.p_known]));
    const lines = (concepts || []).map((c) => `${c.name}: ${m[c.id] == null ? 'not started' : Math.round(m[c.id] * 100) + '%'}`);
    const topic = (concepts || []).find((c) => c.id === body.concept_id)?.name;
    context = `\n\nStudent's current mastery (use it to pitch hints, do not recite it): ${lines.join('; ')}.${topic ? ` They are asking about: ${topic}.` : ''}`;
  }

  // Keep thinking minimal so replies come quickly; fall back if a model rejects the setting
  // Give up after 25 seconds so students get a clear message instead of an endless wait
  const ask = (lowThinking: boolean, useModel = model) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${useModel}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(25000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM + context }] },
      contents: msgs.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text.slice(0, 1500) }] })),
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 2048,
        ...(lowThinking ? { thinkingConfig: { thinkingLevel: Deno.env.get('GEMINI_THINKING') || 'minimal' } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: { reply: { type: 'STRING' }, asked_for_answer: { type: 'BOOLEAN' } },
          required: ['reply', 'asked_for_answer'],
        },
      },
    }),
  });
  const t0 = Date.now();
  let res: Response | null = null;
  // Free-tier models are sometimes overloaded (503) or rate-limited (429): retry once, then try the backup model
  const attempts: [string, number][] = [[model, 0], [model, 700], [backup, 0]];
  try {
    for (const [i, [m, wait]] of attempts.entries()) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      res = await ask(true, m);
      if (res.status === 400) {
        console.warn('thinkingConfig rejected by', m, (await res.text()).slice(0, 300));
        res = await ask(false, m);
      }
      if (res.ok || ![429, 500, 503].includes(res.status)) break;
      if (i === attempts.length - 1) break;
      console.warn('gemini', m, res.status, 'retrying');
      await res.body?.cancel();
    }
  } catch (e) {
    console.error('gemini timeout or network', String(e), Date.now() - t0);
    return json({ error: 'busy' }, 504);
  }
  res = res!;
  console.log('gemini ms', Date.now() - t0, 'status', res.status);
  if (!res.ok) {
    console.error('gemini', res.status, (await res.text()).slice(0, 500));
    return json({ error: [429, 500, 503].includes(res.status) ? 'busy' : 'tutor_unavailable' }, 502);
  }
  const out = await res.json();
  const raw = out?.candidates?.[0]?.content?.parts?.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text || '').join('') || '';
  let parsed = { reply: '', asked_for_answer: false };
  try { parsed = JSON.parse(raw); } catch { parsed.reply = raw; }
  if (!parsed.reply) return json({ error: 'tutor_unavailable' }, 502);

  // Count only: one message, and whether the student pushed for a direct answer
  if (!profile?.opted_out) {
    await admin.from('tutor_log').insert({ user_id: user.id, concept_id: body.concept_id || null, messages: 1, refusals: parsed.asked_for_answer ? 1 : 0 });
  }
  return json({ reply: parsed.reply, asked_for_answer: !!parsed.asked_for_answer, left_today: DAILY_LIMIT - (count || 0) - 1 });
});
