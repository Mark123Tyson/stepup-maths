import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Topics change rarely, so each module's list is fetched once per visit and shared by all screens.
// The last combined result is kept too, so returning to a screen shows it at once while it refreshes.
const topicCache = new Map();
const lastResult = new Map();

// Concepts of the student's module with their mastery (0–1), or null when not started
export function useConcepts(profile) {
  const key = profile?.id ? `${profile.id}:${profile.module_id || ''}` : '';
  const [state, setState] = useState(() => (lastResult.has(key) ? { loading: false, concepts: lastResult.get(key) } : { loading: true, concepts: [] }));
  useEffect(() => {
    if (!profile?.id) return;
    let alive = true;
    (async () => {
      // While a new student is looking around, preview the first module's topics
      let moduleId = profile.module_id;
      if (!moduleId) moduleId = topicCache.get('first') || (await supabase.from('modules').select('id').order('code').limit(1).maybeSingle()).data?.id;
      if (!profile.module_id) topicCache.set('first', moduleId);
      const topicsReq = topicCache.has(moduleId)
        ? Promise.resolve({ data: topicCache.get(moduleId) })
        : supabase.from('concepts').select('*').eq('module_id', moduleId).order('sort');
      const [{ data: concepts }, { data: mastery }] = await Promise.all([
        topicsReq,
        supabase.from('mastery').select('concept_id, p_known, updated_at').eq('user_id', profile.id),
      ]);
      if (concepts) topicCache.set(moduleId, concepts);
      const m = Object.fromEntries((mastery || []).map((r) => [r.concept_id, r]));
      // lastAt = when the student last answered a question on this topic (for spaced review)
      const list = (concepts || []).map((c) => ({ ...c, p: m[c.id]?.p_known ?? null, lastAt: m[c.id]?.updated_at ?? null }));
      lastResult.set(key, list);
      if (alive) setState({ loading: false, concepts: list });
    })();
    return () => { alive = false; };
  }, [profile?.module_id, profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

export const MASTERED = 0.95;

export function conceptStatus(p) {
  if (p === null) return { label: 'Not started', cls: 'neutral' };
  if (p >= MASTERED) return { label: 'Mastered', cls: 'good' };
  if (p >= 0.5) return { label: 'Getting there', cls: 'info' };
  return { label: 'Extra practice', cls: 'warn' };
}

// Has this student finished the diagnostic?
export function useDiagnosticDone(userId) {
  const [done, setDone] = useState(null);
  useEffect(() => {
    if (!userId) return;
    supabase.from('attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('source', 'diagnostic')
      .then(({ count }) => setDone((count || 0) > 0));
  }, [userId]);
  return done;
}

// The next concept to work on: the first one, in learning order, that is not mastered
// and whose prerequisites are reasonably secure; otherwise the weakest one.
export function nextConcept(concepts) {
  const byId = Object.fromEntries(concepts.map((c) => [c.id, c]));
  const p = (c) => c.p ?? c.p_init ?? 0;
  const open = concepts.filter((c) => p(c) < MASTERED);
  if (!open.length) return null;
  const ready = open.find((c) => c.prerequisites.every((id) => byId[id] && p(byId[id]) >= 0.7));
  return ready || [...open].sort((a, b) => p(a) - p(b))[0];
}

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export const RISK = {
  'Safe': { cls: 'good', student: 'On track', tip: 'Keep practising a little each week to stay there.' },
  'Needs Practice': { cls: 'info', student: 'Some extra practice will help', tip: 'A few short sessions on the topics below should move you forward.' },
  'At Risk of Conceptual Struggle': { cls: 'warn', student: 'We noticed you might need extra support', tip: 'This is not a mark. Your lecturer may get in touch to help, and practising the topics below is the best next step.' },
  'No recent data': { cls: 'neutral', student: 'We have not seen you practise lately', tip: 'Take the diagnostic or a short practice session so the app can help you.' },
};

// Mastered topics not practised for a while, so they do not fade
export const REVIEW_AFTER_DAYS = 14;
export function dueForReview(concepts) {
  const cutoff = Date.now() - REVIEW_AFTER_DAYS * 86400000;
  return concepts.filter((c) => c.p !== null && c.p >= MASTERED && c.lastAt && new Date(c.lastAt).getTime() < cutoff);
}

// Pick the difficulty that suits the student's current mastery
export const targetDifficulty = (p) => (p === null || p < 0.4 ? 1 : p < 0.75 ? 2 : 3);
