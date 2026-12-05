// The person's saved choice for the switch, kept in browser storage. Shared by the manager (which writes it) and the preview
// (which starts with it), so a person who turned the switch on starts with it on. A link that sets the global itself wins.
export type Choice = 'on' | 'off';

export const STORAGE_KEY = `${__KIT_NAME__}:review-mode`;

// Storage can be blocked (private window, policy): then the choice lasts until the page closes.
let session: Choice = 'off';
// Set when a write failed: from then on this page's own choice is the truth, whatever the storage still holds.
let writeFailed = false;

export const savedChoice = (): Choice => {
  if (writeFailed) return session;
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'on' || v === 'off' ? v : session;
  } catch {
    return session;
  }
};

export const saveChoice = (value: Choice): void => {
  session = value;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    writeFailed = true; // Blocked: `session` keeps it.
  }
};

/**
 * What to apply at start. The preview always starts at `off`, and a saved `on` is applied as the person's own change,
 * so it shows in Share's link (a start value never does). A link that already sets the switch wins, on or off.
 */
export const choiceAtStart = (userGlobals: Record<string, unknown> | undefined, key: string, saved: Choice): Choice | undefined =>
  saved === 'on' && userGlobals?.[key] === undefined ? 'on' : undefined;
