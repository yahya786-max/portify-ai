export const PALETTES = {
  light: { bg: "#ffffff", surface: "#f5f6fb", fg: "#0f172a", muted: "#64748b", accent: "#4f46e5", onAccent: "#ffffff", border: "#e2e8f0" },
  dark: { bg: "#0a0e19", surface: "#121a2c", fg: "#e7eaf3", muted: "#8a93a8", accent: "#818cf8", onAccent: "#0a0e19", border: "#1f2a44" },
  minimal: { bg: "#fafaf9", surface: "#f1f0ee", fg: "#1c1917", muted: "#78716c", accent: "#1c1917", onAccent: "#fafaf9", border: "#e7e5e4" },
  professional: { bg: "#ffffff", surface: "#eef3f8", fg: "#0f2742", muted: "#56677d", accent: "#1d4ed8", onAccent: "#ffffff", border: "#d8e1ec" },
  creative: { bg: "#fff7ef", surface: "#ffe9d6", fg: "#1a1033", muted: "#6b5b7b", accent: "#e2462f", onAccent: "#ffffff", border: "#f3d3bb" },
};

export function paletteStyle(theme) {
  const p = PALETTES[theme] || PALETTES.light;
  return {
    "--pf-bg": p.bg, "--pf-surface": p.surface, "--pf-fg": p.fg, "--pf-muted": p.muted,
    "--pf-accent": p.accent, "--pf-on-accent": p.onAccent, "--pf-border": p.border,
  };
}
