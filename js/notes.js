/* =============================================================================
   notes.js — per-panel notes: which ones a given audience sees, numbered in
   panel order so the plan markers, schedule footnotes and notes list agree.
   ============================================================================= */

import { panelLabel } from './pricing.js';

export const hasNote = (p) => !!(p && p.note && p.note.trim());

/** audience: 'all' (editor / shop sheet) | 'client' (client-facing PDFs) | 'none' */
export function panelNotes(project, audience = 'all') {
  const out = [];
  if (audience === 'none') return out;
  (project.panels || []).forEach((p, i) => {
    if (!hasNote(p)) return;
    if (audience === 'client' && p.noteFor !== 'client') return;
    out.push({ panel: p, code: panelLabel(p, i), n: out.length + 1, text: p.note.trim(), forClient: p.noteFor === 'client' });
  });
  return out;
}
