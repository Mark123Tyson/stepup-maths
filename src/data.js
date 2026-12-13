import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Concepts of the student's module with their mastery (0–1), or null when not started
export function useConcepts(profile) {
  const [state, setState] = useState({ loading: true, concepts: [] });
  useEffect(() => {
    if (!profile?.module_id) return;
    let alive = true;
    (async () => {
      const [{ data: concepts }, { data: mastery }] = await Promise.all([
        supabase.from('concepts').select('*').eq('module_id', profile.module_id).order('sort'),
        supabase.from('mastery').select('concept_id, p_known').eq('user_id', profile.id),
      ]);
      const m = Object.fromEntries((mastery || []).map((r) => [r.concept_id, r.p_known]));
      const list = (concepts || []).map((c) => ({ ...c, p: m[c.id] ?? null }));
      if (alive) setState({ loading: false, concepts: list });
    })();
    return () => { alive = false; };
  }, [profile?.module_id, profile?.id]);
  return state;
}

export const MASTERED = 0.95;

export function conceptStatus(p) {
  if (p === null) return { label: 'Not started', cls: 'neutral' };
  if (p >= MASTERED) return { label: 'Mastered', cls: 'good' };
  if (p >= 0.5) return { label: 'Getting there', cls: 'info' };
  return { label: 'Extra practice', cls: 'warn' };
}
