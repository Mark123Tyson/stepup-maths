import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext(null);

// Holds the signed-in user, their profile (role, consent, module) and their name.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [identity, setIdentity] = useState(null);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async (user) => {
    if (!user) { setProfile(null); setIdentity(null); setLoaded(true); return; }
    // profiles links to modules twice (own module, and lecturer_modules), so name the link to use
    const [pr, ir] = await Promise.all([
      supabase.from('profiles').select('*, modules!profiles_module_id_fkey(code, name)').eq('id', user.id).maybeSingle(),
      supabase.from('identities').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    let prof = pr.data;
    // A student account whose email is on the admin's staff invite list becomes a lecturer
    if (prof?.role === 'student') {
      const { data: upgraded } = await supabase.rpc('claim_staff_invite');
      if (upgraded) prof = (await supabase.from('profiles').select('*, modules!profiles_module_id_fkey(code, name)').eq('id', user.id).maybeSingle()).data;
    }
    setError(pr.error?.message || (!prof ? 'Your profile was not found.' : null));
    setProfile(prof);
    setIdentity(ir.data);
    setLoaded(true);
  }, []);

  useEffect(() => {
    // INITIAL_SESSION fires once on start, so one listener covers first load, sign-in and sign-out
    let lastUser;
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      const id = s?.user?.id ?? null;
      if (id === lastUser && event === 'TOKEN_REFRESHED') return;
      lastUser = id;
      setLoaded(false);
      setTimeout(() => load(s?.user), 0); // run outside the auth callback, as Supabase advises
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    identity,
    error,
    loading: session === undefined || (!!session && !loaded),
    refresh: () => load(session?.user),
    signOut: () => supabase.auth.signOut(),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export function displayName(identity, user) {
  return identity?.full_name || [identity?.first_name, identity?.last_name].filter(Boolean).join(' ') || user?.email?.split('@')[0] || 'there';
}
// The name used to greet someone
export function firstName(identity, user) {
  return identity?.first_name || displayName(identity, user).split(' ')[0];
}

// A student is ready to learn once they have given consent and chosen a module
export const setupDone = (profile) => profile?.role !== 'student' || (!!profile?.consent_at && !!profile?.module_id);
