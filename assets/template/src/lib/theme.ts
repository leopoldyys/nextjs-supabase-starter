/**
 * Theme handling — deliberately dependency-free.
 *
 * `next-themes` is a fine library, but it adds a client boundary at the very
 * root of the tree for what is ~15 lines of logic. This module keeps the
 * blocking init script, the external store, and the toggle contract in one
 * place so they cannot drift apart.
 *
 * The store shape follows `useSyncExternalStore` so the toggle can read
 * localStorage without a mount effect. That matters: setting state inside an
 * effect triggers a cascading render (and `react-hooks/set-state-in-effect`
 * fails the build), and it also flashes the wrong icon before hydration.
 *
 * Storage key and class name are part of the AGENTS.md design contract.
 */

export const THEME_STORAGE_KEY = "theme";
export type Theme = "light" | "dark" | "system";

/**
 * Injected into <head> and executed synchronously before first paint.
 * It must not reference module scope — it is stringified, not bundled.
 */
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem('${THEME_STORAGE_KEY}');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = stored === 'dark' || ((!stored || stored === 'system') && prefersDark);
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {
    /* localStorage can throw in private mode; light theme is a safe default. */
  }
})();
`;

export function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "system";
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {
    /* ignore */
  }
  return "system";
}

function applyToDocument(theme: Theme) {
  if (typeof document === "undefined") return;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme === "dark" || (theme === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

/* ---------------------------------------------------------------------------
 * External store
 * -------------------------------------------------------------------------*/

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  // Keep tabs in sync: changing the theme in one tab should update the others.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getThemeSnapshot(): Theme {
  return readStoredTheme();
}

/** Must match what the server rendered, or hydration will warn. */
export function getThemeServerSnapshot(): Theme {
  return "system";
}

export function setTheme(theme: Theme) {
  applyToDocument(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore */
  }
  emit();
}
