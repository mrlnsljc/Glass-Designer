/* =============================================================================
   planView.js — top-down SVG schematic of the panel layout. Pure model -> SVG.
   Used as a live thumbnail in the editor and embedded in the printed report.
   Each panel is a coloured segment; tap (in the editor) selects via data-panel.
   ============================================================================= */

import { panelEndpoints, panelBounds } from './geometry.js';
import { panelLabel } from './pricing.js';
import { glassType } from './glassTypes.js';
import { panelNotes } from './notes.js';

// notes: 'all' | 'client' | 'none' — which panel-note markers (numbered ①②…) to draw.
export function planSVG(project, { selectedId = null, width = 280, interactive = true, notes = 'none' } = {}) {
  const b = panelBounds(project, 12);
  const pad = 22;
  const scale = Math.min((width - pad * 2) / b.w, (width * 0.9 - pad * 2) / b.d);
  const W = b.w * scale + pad * 2;
  const H = b.d * scale + pad * 2;
  const sx = (x) => pad + (x - b.minX) * scale;
  const sy = (z) => pad + (z - b.minZ) * scale; // +z downward

  // width/height attributes give the SVG an intrinsic size, so print CSS can
  // contain it with max-width/max-height (like an image). The editor thumbnail's
  // CSS width:100% overrides these, so it still scales to its little box.
  const out = [`<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" width="${W.toFixed(0)}" height="${H.toFixed(0)}" class="plan-svg" xmlns="http://www.w3.org/2000/svg">`];
  out.push(`<rect x="1" y="1" width="${(W - 2).toFixed(1)}" height="${(H - 2).toFixed(1)}" rx="6" class="plan-bg"/>`);

  if (b.empty) {
    out.push(`<text x="${(W / 2).toFixed(1)}" y="${(H / 2).toFixed(1)}" class="plan-empty" text-anchor="middle">empty — add a panel</text>`);
    out.push('</svg>');
    return out.join('');
  }

  const tap = interactive ? 'plan-tappable' : '';
  const noteNum = new Map(panelNotes(project, notes).map((n) => [n.panel.id, n.n]));
  project.panels.forEach((p, i) => {
    const e = panelEndpoints(p);
    const x1 = sx(e.ax), y1 = sy(e.az), x2 = sx(e.bx), y2 = sy(e.bz);
    const sel = p.id === selectedId ? 'plan-panel--sel' : '';
    const tint = '#' + glassType(p.glassType).render.color.toString(16).padStart(6, '0');
    out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="plan-panel ${sel} ${tap}" stroke="${tint}" data-panel="${p.id}"/>`);
    const mx = (x1 + x2) / 2 + e.nx * 11, my = (y1 + y2) / 2 + e.nz * 11;
    const code = panelLabel(p, i);
    out.push(`<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" class="plan-code" data-panel="${p.id}" text-anchor="middle">${esc(code)}</text>`);
    const n = noteNum.get(p.id);
    if (n) {
      const nx = mx + String(code).length * 3.3 + 9;
      out.push(`<g class="plan-note" data-panel="${p.id}"><circle cx="${nx.toFixed(1)}" cy="${my.toFixed(1)}" r="6.5"/><text x="${nx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle">${n}</text></g>`);
    }
  });

  // Handrails: dashed amber centrelines over the plan.
  (project.rails || []).forEach((r) => {
    out.push(`<line x1="${sx(r.ax).toFixed(1)}" y1="${sy(r.az).toFixed(1)}" x2="${sx(r.bx).toFixed(1)}" y2="${sy(r.bz).toFixed(1)}" class="plan-rail"/>`);
  });

  out.push('</svg>');
  return out.join('');
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
