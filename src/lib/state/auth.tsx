"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
}

export interface PendingClaim {
  applicationId: string;
  journeyType: "NEW_LICENSE" | "RENEW_LICENSE";
  state: string;
}

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  pendingClaim: PendingClaim | null;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// The signed session cookie is httpOnly, so the client can never read it —
// it asks the server who it is. That's the point: nothing about identity is
// decided in the browser.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [pendingClaim, setPendingClaim] = useState<PendingClaim | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth");
      const data = await res.json();
      setUser(data.user ?? null);
      setPendingClaim(data.pendingClaim ?? null);
    } catch {
      setUser(null);
      setPendingClaim(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setUser(null);
    setPendingClaim(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, pendingClaim, refresh, logout }),
    [user, loading, pendingClaim, refresh, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
