/**
 * Layout constants shared between the server layouts and the client shell.
 *
 * The sidebar collapse state lives in a cookie rather than localStorage so the
 * server can render the correct width on the first paint. Reading it in the
 * layout and passing it down as a prop also avoids a mount effect, which would
 * both flash the wrong layout and trip `react-hooks/set-state-in-effect`.
 */

export const SIDEBAR_COOKIE = "sidebar_collapsed";

/** One year, in seconds. */
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isSidebarCollapsed(value: string | undefined): boolean {
  return value === "1";
}
