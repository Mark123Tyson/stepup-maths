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

  // Remember the profile on this device so the app can show straight away next time
  const cacheKey = (id) => `stepup-me-${id}`;
  const fromCache = (id) => { try { return JSON.parse(localStorage.getItem(cacheKey(id)) || 'null'); } catch { return null; } };
  const apply = (me) => {
    const { identity: idn, ...prof } = me || {};
    setProfile(me ? prof : null);
    setIdentity(me ? idn : null);
  };

  // One request returns the profile, the module, the name, and applies any lecturer invite
  const load = useCallback(async (user) => {
    if (!user) { setProfile(null); setIdentity(null); setLoaded(true); return; }
    const { data, error: err } = await supabase.rpc('me');
    if (err && fromCache(user.id)) { setLoaded(true); return; } // offline or busy: keep what we have
    setError(err?.message || (!data ? 'Your profile was not found.' : null));
    apply(data);
    try { if (data) localStorage.setItem(cacheKey(user.id), JSON.stringify(data)); } catch { /* ignore */ }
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
      const cached = id ? fromCache(id) : null;
      if (cached) { apply(cached); setLoaded(true); } else setLoaded(false);
      if (!id) { try { Object.keys(localStorage).filter((k) => k.startsWith('stepup-me-')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } }
      setTimeout(() => load(s?.user), 0); // run outside the auth callback, as Supabase advises
    });
    return () => sub.subscription.unsubscribe();
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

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
