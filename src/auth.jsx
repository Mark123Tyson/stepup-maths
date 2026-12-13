import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext(null);

// Holds the signed-in user, their profile (role, consent, module) and their name.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [identity, setIdentity] = useState(null);

  const load = useCallback(async (user) => {
    if (!user) { setProfile(null); setIdentity(null); return; }
    const [{ data: p }, { data: i }] = await Promise.all([
      supabase.from('profiles').select('*, modules(code, name)').eq('id', user.id).maybeSingle(),
      supabase.from('identities').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    setProfile(p);
    setIdentity(i);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); load(data.session?.user); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); load(s?.user); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    identity,
    loading: session === undefined || (session && !profile),
    refresh: () => load(session?.user),
    signOut: () => supabase.auth.signOut(),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export function displayName(identity, user) {
  return identity?.full_name || user?.email?.split('@')[0] || 'there';
}
