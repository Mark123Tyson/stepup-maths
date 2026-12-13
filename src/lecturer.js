import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Everything a lecturer needs about their class, loaded once
export function useClass(lecturerId, tick = 0) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: lm } = await supabase.from('lecturer_modules').select('module_id, modules(code, name)').eq('lecturer_id', lecturerId);
      const moduleIds = (lm || []).map((x) => x.module_id);
      if (!moduleIds.length) { if (alive) setState({ loading: false, modules: [], students: [], concepts: [] }); return; }
      const [{ data: students }, { data: concepts }] = await Promise.all([
        supabase.from('profiles').select('id, student_code, module_id, opted_out, consent_at, identities(full_name)')
          .eq('role', 'student').in('module_id', moduleIds),
        supabase.from('concepts').select('id, name, sort, module_id, p_init').in('module_id', moduleIds).order('sort'),
      ]);
      const ids = (students || []).map((s) => s.id);
      const [{ data: risks }, { data: mastery }, { data: attempts }] = ids.length ? await Promise.all([
        supabase.from('risk_scores').select('*').in('user_id', ids).order('created_at', { ascending: false }),
        supabase.from('mastery').select('user_id, concept_id, p_known').in('user_id', ids),
        supabase.from('attempts').select('user_id, created_at').in('user_id', ids).order('created_at', { ascending: false }),
      ]) : [{ data: [] }, { data: [] }, { data: [] }];
      const list = (students || []).map((s) => ({
        ...s,
        name: s.identities?.full_name || 'Name not set',
        risk: (risks || []).find((r) => r.user_id === s.id) || null,
        mastery: Object.fromEntries((mastery || []).filter((m) => m.user_id === s.id).map((m) => [m.concept_id, m.p_known])),
        lastActive: (attempts || []).find((a) => a.user_id === s.id)?.created_at || null,
        answers: (attempts || []).filter((a) => a.user_id === s.id).length,
      }));
      if (alive) setState({ loading: false, modules: lm, students: list, concepts: concepts || [] });
    })();
    return () => { alive = false; };
  }, [lecturerId, tick]);
  return state;
}

export const LABEL_ORDER = ['At Risk of Conceptual Struggle', 'Needs Practice', 'No recent data', 'Safe'];
export const SHORT = { 'At Risk of Conceptual Struggle': 'At risk', 'Needs Practice': 'Needs practice', 'No recent data': 'No recent data', 'Safe': 'Safe' };
export const ago = (iso) => {
  if (!iso) return 'Never';
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000);
  return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
};
