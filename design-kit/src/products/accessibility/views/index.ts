// Every view that changes the screen, in the order they apply (text size first, so the marks measure the bigger text; the
// problems scan last, so it reads the screen as the other views left it and its numbers avoid their marks).
// To add one: its file here in views/, and one line below.
import { focusOrder } from './focus-order.ts';
import { focusRing } from './focus-ring.ts';
import { forcedColours, reducedMotion, smartInvert, textSpacing } from './simulate.ts';
import { problemsView } from './problems.ts';
import { tapTargets } from './tap-targets.ts';
import { textSize } from './text-size.ts';
import { vision } from './vision.ts';
import type { View } from './view.ts';

export const VIEWS: View[] = [textSize, textSpacing, smartInvert, reducedMotion, forcedColours, vision, tapTargets, focusOrder, focusRing, problemsView];
