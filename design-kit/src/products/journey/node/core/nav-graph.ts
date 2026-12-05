// The graph the code reader (../maps/nav-scan.ts) returns. Types only.

/** One place a screen's code sends the person to. to: the screen story's id ('' when no story shows that address). */
export type NavEdge = {
  from: string;
  to: string;
  label?: string;
  address: string;
  file: string;
  line: number;
  /** Fired by no button: an effect, a timer, a promise. */
  auto?: boolean;
  /** A move back to the previous screen (navigate(-1), router.back()). */
  back?: true;
};
export type NavScreenInfo = { title: string; name: string; file?: string };
export type NavGraph = {
  /** Every screen story id. */
  screens: string[];
  /** Navigation that lands on a screen story. */
  edges: NavEdge[];
  /** Navigation to an address with no screen story (nothing to draw to). */
  unresolved: NavEdge[];
  info: Record<string, NavScreenInfo>;
  /** Every file the scan read (the bundler side watches them; not needed in the browser). */
  scanned?: string[];
};
