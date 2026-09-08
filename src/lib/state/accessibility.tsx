"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

type TextScale = "sm" | "base" | "lg";

interface AccessibilityState {
  textScale: TextScale;
  setTextScale: (v: TextScale) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  simpleMode: boolean;
  setSimpleMode: (v: boolean) => void;
}

const STORAGE_KEY = "ds_a11y";
const AccessibilityContext = createContext<AccessibilityState | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [textScale, setTextScale] = useState<TextScale>("base");
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [simpleMode, setSimpleMode] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.textScale) setTextScale(parsed.textScale);
        if (typeof parsed.highContrast === "boolean") setHighContrast(parsed.highContrast);
        if (typeof parsed.reducedMotion === "boolean") setReducedMotion(parsed.reducedMotion);
        if (typeof parsed.simpleMode === "boolean") setSimpleMode(parsed.simpleMode);
      } else if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setReducedMotion(true);
      }
    } catch {
      // ignore malformed storage
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-text-scale", textScale);
    document.documentElement.setAttribute("data-contrast", highContrast ? "high" : "normal");
    document.documentElement.setAttribute("data-motion", reducedMotion ? "reduced" : "normal");
    document.documentElement.setAttribute("data-simple-mode", simpleMode ? "on" : "off");
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ textScale, highContrast, reducedMotion, simpleMode })
    );
  }, [textScale, highContrast, reducedMotion, simpleMode]);

  const value = useMemo(
    () => ({
      textScale,
      setTextScale,
      highContrast,
      setHighContrast,
      reducedMotion,
      setReducedMotion,
      simpleMode,
      setSimpleMode,
    }),
    [textScale, highContrast, reducedMotion, simpleMode]
  );

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error("useAccessibility must be used within AccessibilityProvider");
  return ctx;
}
