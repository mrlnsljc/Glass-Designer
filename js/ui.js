/* =============================================================================
   ui.js — pure HTML builders for the controls panel (model -> string).
   app.js does delegated event handling via the data-* attributes.
   ============================================================================= */

import { GLASS_TYPES, GLASS_ORDER } from './glassTypes.js';
import { FEATURE_TYPES, FEATURE_ORDER, featureType, HANDLE_SIZES } from './features.js';
import { allLibraries, libraryName } from './hardware.js';
import { panelDims, railLength } from './geometry.js';
import { quote, money, panelCost, panelLabel, featureFromCorner, len } from './pricing.js';
import { hasNote } from './notes.js';

// ---- icons (inline SVG, inherit currentColor) -------------------------------
const ICONS = {
  lock: '<rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>',
  unlock: '<rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 5.8-1"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/>',
  x: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
  rail: '<path d="M2 6h12M5 6v5M11 6v5"/>',
  spigot: '<path d="M2 13h12M4 13V8M8 13V7M12 13V8"/>',
  hole: '<circle cx="8" cy="8" r="4"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  pin: '<path d="M6 2.5h4M7 2.5v3.3L4.5 8.8h7L9 5.8V2.5M8 8.8v4.7"/>',
  note: '<path d="M3 3h10v7H7.2L4.5 12.5V10H3z"/>',
  draw: '<path d="M3 13l1-3.5L10.5 3l2.5 2.5L6.5 12z"/>',
  poly: '<path d="M8 2l5.5 4-2 6.5h-7l-2-6.5z"/>',
};
export const icon = (n) => `<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// Sidebar sections in their natural order; pinned ones are lifted to the top.
export const SECTION_ORDER = ['job', 'panels', 'rails', 'hardware', 'pricing', 'options'];
let UI = null; // { open:Set, pinned:Set } from app.js — read by section()

export function controlsHTML(project, selectedId, selectedRailId, ui = null) {
  UI = ui;
  const built = {
    job: jobSection(project),
    panels: panelsSection(project, selectedId),
    rails: railsSection(project, selectedRailId),
    hardware: hardwareSection(project),
    pricing: pricingSection(project),
    options: optionsSection(project),
  };
  const pinned = (ui && ui.pinned) || new Set();
  const order = [...SECTION_ORDER.filter((id) => pinned.has(id)), ...SECTION_ORDER.filter((id) => !pinned.has(id))];
  return order.map((id) => built[id]).join('');
}

// ---- job + client ----------------------------------------------------------
function jobSection(p) {
  const c = p.client;
  return section('job', 'Job details', `
    <label class="fld"><span>Project name</span>
      <input data-field="name" value="${attr(p.name)}" placeholder="e.g. Smith — master shower"></label>
    <div class="grid2">
      <label class="fld"><span>Client</span><input data-field="client.name" value="${attr(c.name)}"></label>
      <label class="fld"><span>Phone</span><input data-field="client.phone" value="${attr(c.phone)}"></label>
      <label class="fld"><span>Email</span><input data-field="client.email" value="${attr(c.email)}"></label>
      <label class="fld"><span>Address</span><input data-field="client.address" value="${attr(c.address)}"></label>
    </div>
    <label class="fld"><span>Notes</span><textarea data-field="client.notes" rows="2">${esc(c.notes)}</textarea></label>
  `, false);
}

// ---- panels ----------------------------------------------------------------
function panelsSection(p, selectedId) {
  const add = `
    <div class="add-bar">
      <button class="btn btn--primary btn--sm" data-act="addPanel">${icon('plus')}Panel</button>
      <button class="btn btn--sm" data-act="addRun" title="Three panels in a straight run">Inline run</button>
      <button class="btn btn--sm" data-act="addCorner" title="Two panels at 90° (shower / deck corner)">90° corner</button>
      ${p.panels.length ? `<button class="btn btn--sm" data-act="addSpigotsAll" title="Add 3 spigots (6&quot; from each end + centre) to every panel that has none yet">${icon('spigot')}3 Spigots · all</button>` : ''}
    </div>`;
  const list = p.panels.length
    ? p.panels.map((pn, i) => panelCard(p, pn, i, selectedId)).join('')
    : `<p class="empty-hint">Blank canvas. Add a panel, then set its size — or drag it in the 3D view to position it.</p>`;
  return section('panels', `Panels${p.panels.length ? ` <span class="count">${p.panels.length}</span>` : ''}`, add + `<div class="panel-list">${list}</div>`, true);
}

// ---- handrails -------------------------------------------------------------
function railsSection(p, selectedRailId) {
  const rails = p.rails || [];
  const add = `<div class="add-bar">
      <button class="btn btn--primary btn--sm" data-act="drawRail" title="Click two points in the 3D view to draw a handrail">${icon('draw')}Draw handrail</button>
      ${(p.panels || []).length ? `<button class="btn btn--sm" data-act="railAllPanels" title="Lay a handrail on every panel that doesn't have one yet">${icon('rail')}Rail all panels</button>` : ''}
    </div>`;
  const list = rails.length
    ? `<div class="rail-list">${rails.map((r, i) => railCard(r, i, selectedRailId)).join('')}</div>`
    : `<p class="empty-hint">No handrails yet. Fastest way: open a panel and hit <b>Rail</b> (or <b>Rail all panels</b> above) to drop a rail right on the glass. For a wall-side or free-standing rail, use <b>Draw handrail</b> and click a start + end point — it snaps onto nearby glass, or stands free at 42″ on open floor. Add <b>Brackets</b> on any rail to show how it mounts.</p>`;
  return section('rails', `Handrails${rails.length ? ` <span class="count">${rails.length}</span>` : ''}`, add + list, false);
}

function railCard(r, i, selectedRailId) {
  const dn = `data-rail="${r.id}"`;
  const sel = r.id === selectedRailId ? 'panel-card--sel' : '';
  const ft = (railLength(r) / 12);
  return `<div class="panel-card ${sel}" data-act="selectRail" ${dn}>
    <div class="pc-head">
      <span class="pcode" style="--c:#fde68a">R${i + 1}</span>
      <span class="rail-meta">${len(Math.hypot(r.bx - r.ax, r.bz - r.az))} run · ${ft.toFixed(2)} ft</span>
      <button class="icon-btn" tabindex="-1" data-act="removeRail" ${dn} title="Delete">${icon('x')}</button>
    </div>
    <div class="pc-dims">
      ${field('rail.height', round(r.height), r.id, 'Top H', 'in', 0, 0.5, 'rail')}
      ${field('rail.rise', round(r.rise), r.id, 'Rise', 'in', null, 0.5, 'rail')}
      ${field('rail.size', round(r.size), r.id, '⌀', 'in', 0.25, 0.125, 'rail')}
    </div>
    <div class="pc-dims">
      ${field('rail.ax', round(r.ax), r.id, 'A x', 'in', null, 0.25, 'rail')}
      ${field('rail.az', round(r.az), r.id, 'A z', 'in', null, 0.25, 'rail')}
    </div>
    <div class="pc-dims">
      ${field('rail.bx', round(r.bx), r.id, 'B x', 'in', null, 0.25, 'rail')}
      ${field('rail.bz', round(r.bz), r.id, 'B z', 'in', null, 0.25, 'rail')}
    </div>
    <div class="pc-channels">
      <select class="gsel" data-railfield="profile" ${dn} style="flex:0 0 auto;width:auto">
        <option value="round" ${r.profile !== 'square' ? 'selected' : ''}>Round</option>
        <option value="square" ${r.profile === 'square' ? 'selected' : ''}>Square</option>
      </select>
      <label class="ch-tog ${r.posts ? 'on' : ''}" title="Drop vertical posts at each end"><input type="checkbox" tabindex="-1" data-railposts ${dn} ${r.posts ? 'checked' : ''}>End posts</label>
    </div>
    <div class="pc-channels">
      ${field('rail.brackets', round(r.brackets || 0), r.id, 'Brackets', '', 0, 1, 'rail')}
      <select class="gsel" data-railfield="bracketStyle" ${dn} style="flex:0 0 auto;width:auto" title="How the brackets mount">
        <option value="glass" ${r.bracketStyle !== 'wall' ? 'selected' : ''}>Glass-mount</option>
        <option value="wall" ${r.bracketStyle === 'wall' ? 'selected' : ''}>Wall-mount</option>
      </select>
      ${(r.brackets || 0) > 0 ? `<select class="gsel" data-railfield="bracketSide" ${dn} style="flex:0 0 auto;width:auto" title="Which side the brackets sit / project toward">
        <option value="left" ${r.bracketSide !== 'right' ? 'selected' : ''}>◀ side</option>
        <option value="right" ${r.bracketSide === 'right' ? 'selected' : ''}>side ▶</option>
      </select>` : ''}
    </div>
  </div>`;
}

function panelCard(p, pn, i, selectedId) {
  const dn = `data-panel="${pn.id}"`;
  const cost = panelCost(pn, p.pricing).total;
  const sel = pn.id === selectedId ? 'panel-card--sel' : '';
  const d = panelDims(pn);
  // Freeform polygon panels swap the width/height/quad inputs for a compact readout.
  const dims = pn.poly
    ? `<div class="pc-dims">
        ${field('panel.thickness', pn.thickness ?? 0.5, pn.id, 'Thk', 'in', 0.0625, 0.0625)}
        <span class="poly-meta">⬡ ${pn.points.length} pts · ${len(d.wMax)} × ${len(d.hMax)}</span>
      </div>
      <div class="pc-shape">
        <button class="btn btn--xs" data-act="editPoly" ${dn}>${icon('poly')}Edit polygon…</button>
        <button class="btn btn--xs" data-act="clearPoly" ${dn}>Reset to rectangle</button>
      </div>`
    : `<div class="pc-dims">
        ${field('panel.width', pn.width, pn.id, pn.customShape ? 'W↓' : 'W', 'in', 1, 0.125)}
        ${field('panel.height', pn.height, pn.id, pn.customShape ? 'H←' : 'H', 'in', 1, 0.125)}
        ${field('panel.thickness', pn.thickness ?? 0.5, pn.id, 'Thk', 'in', 0.0625, 0.0625)}
      </div>
      ${pn.customShape ? `<div class="pc-dims">
        ${field('panel.widthTop', pn.widthTop ?? pn.width, pn.id, 'W↑', 'in', 1, 0.125)}
        ${field('panel.heightRight', pn.heightRight ?? pn.height, pn.id, 'H→', 'in', 1, 0.125)}
        ${field('panel.baseRise', pn.baseRise ?? 0, pn.id, 'Rise', 'in', null, 0.125)}
      </div>
      <p class="feats-hint">Stair panel: keep W↓=W↑ and H←=H→, then set <b>Rise</b> to how much the right side climbs across the panel (negative = down to the right).</p>` : ''}
      <div class="pc-shape">
        <label class="chk chk--sm"><input type="checkbox" data-field="panel.customShape" data-panel="${pn.id}" ${pn.customShape ? 'checked' : ''}> Tapered / stair shape</label>
        <button class="btn btn--xs" data-act="editPoly" ${dn} title="Draw any outline (e.g. an angled or stepped panel)">${icon('poly')}Custom polygon…</button>
      </div>`;
  const channels = pn.poly ? '' : `<div class="pc-channels">
      <span class="ch-lbl">Channels</span>
      ${chTog(pn, 'top', 'Top')}${chTog(pn, 'bottom', 'Bottom')}${chTog(pn, 'left', 'Left')}${chTog(pn, 'right', 'Right')}
      <label class="ch-thk" title="Channel thickness (visible width)"><span>Thk</span><input class="num" type="number" min="0.25" step="0.125" value="${pn.channelThickness ?? 1.5}" data-field="panel.channelThickness" data-panel="${pn.id}"><i>in</i></label>
    </div>`;
  return `<div class="panel-card ${sel}" data-act="selectPanel" ${dn}>
    <div class="pc-head">
      <span class="pcode" style="--c:${GLASS_TYPES[pn.glassType]?.swatch}">${esc(panelLabel(pn, i))}</span>
      <input class="pname" data-field="panel.name" ${dn} value="${attr(pn.name)}" placeholder="Label (optional)">
      ${hasNote(pn) ? `<span class="pc-notedot" title="Has a note">${icon('note')}</span>` : ''}
      <button class="icon-btn ${pn.locked ? 'on' : ''}" tabindex="-1" data-act="toggleLock" ${dn} title="${pn.locked ? 'Unlock' : 'Lock'} position">${icon(pn.locked ? 'lock' : 'unlock')}</button>
      <button class="icon-btn" tabindex="-1" data-act="dupPanel" ${dn} title="Duplicate">${icon('copy')}</button>
      <button class="icon-btn" tabindex="-1" data-act="removePanel" ${dn} title="Delete">${icon('x')}</button>
    </div>
    <div class="pc-glass">
      <select class="gsel" data-field="panel.glassType" ${dn}>
        ${GLASS_ORDER.map((g) => `<option value="${g}" ${g === pn.glassType ? 'selected' : ''}>${GLASS_TYPES[g].name}</option>`).join('')}
      </select>
      <span class="pcost">${money(cost)}</span>
    </div>
    ${dims}
    <div class="pc-pos">
      ${field('panel.x', round(pn.x), pn.id, 'X', 'in', null, 0.25)}
      ${field('panel.z', round(pn.z), pn.id, 'Z', 'in', null, 0.25)}
      ${field('panel.rotationY', round(pn.rotationY), pn.id, '∠', '°', null, 1)}
      ${field('panel.y', round(pn.y), pn.id, 'Elev', 'in', 0, 0.25)}
    </div>
    ${channels}
    <div class="pc-channels">
      <label class="ch-tog ${pn.baseShoe ? 'on' : ''}" title="Bottom mounting shoe (raises the glass)"><input type="checkbox" tabindex="-1" data-baseshoe data-panel="${pn.id}" ${pn.baseShoe ? 'checked' : ''}>Base shoe</label>
    </div>
    ${noteBlock(pn)}
    ${featuresBlock(pn)}
  </div>`;
}

// Per-panel note + who it's for. Internal = shop sheet only; Client = also on client PDFs.
function noteBlock(pn) {
  const dn = `data-panel="${pn.id}"`;
  const forClient = pn.noteFor === 'client';
  return `<div class="pc-note">
    <div class="note-row">
      <span class="ch-lbl">${icon('note')}Note</span>
      <div class="mini-seg" role="group" aria-label="Who sees this note">
        <button class="${forClient ? '' : 'on'}" tabindex="-1" data-act="noteFor" data-for="internal" ${dn} title="Shop sheet only — never printed on client PDFs">Internal</button>
        <button class="${forClient ? 'on' : ''}" tabindex="-1" data-act="noteFor" data-for="client" ${dn} title="Also printed on the client quote / design PDFs">Client</button>
      </div>
    </div>
    <textarea class="note-input" rows="2" data-field="panel.note" ${dn} placeholder="Add a note for this panel…">${esc(pn.note)}</textarea>
  </div>`;
}

function chTog(pn, edge, label) {
  const on = pn.channels && pn.channels[edge];
  return `<label class="ch-tog ${on ? 'on' : ''}"><input type="checkbox" tabindex="-1" data-channel="${edge}" data-panel="${pn.id}" ${on ? 'checked' : ''}>${label}</label>`;
}

function featuresBlock(pn) {
  const list = (pn.features || []).map((f) => featureRow(pn, f)).join('');
  return `<div class="pc-feats">
    <div class="feats-head">
      <span>Holes &amp; cut-outs${pn.features?.length ? ` · ${pn.features.length}` : ''}</span>
      <span class="feats-actions">
        <button class="btn btn--xs" data-act="railThisPanel" data-panel="${pn.id}" title="Lay a handrail across this panel's top edge, at the right height">${icon('rail')}Rail</button>
        <button class="btn btn--xs" data-act="addSpigots3" data-panel="${pn.id}" title="Add 3 spigots: 6&quot; in from each end + one dead-centre">${icon('spigot')}3 Spigots</button>
        <button class="btn btn--xs" data-act="addFeatureCenter" data-kind="hole" data-panel="${pn.id}" title="Add a hole at center">${icon('hole')}Hole</button>
      </span>
    </div>
    ${list || `<p class="feats-hint">Use the <b>Stamp</b> tool above the 3D view to place these on the panel.</p>`}
  </div>`;
}

function featureRow(pn, f) {
  const t = featureType(f.kind);
  const c = featureFromCorner(pn, f);
  const d = panelDims(pn);
  const dn = `data-panel="${pn.id}" data-feat="${f.id}"`;
  // position + size inputs are bounded to THIS panel's own dimensions
  const size = t.shape === 'circle'
    ? `${fnum('feat.d', f.d ?? t.d, dn, '⌀', 0.0625, round(Math.min(d.wBottom, d.hMax)))}`
    : t.shape === 'handle'
      ? `<label class="fnum" title="Standard pulls: ${HANDLE_SIZES.join('/')}″"><span>len</span>
          <input class="num" type="number" min="1" max="${round(d.hMax)}" step="1" list="handle-sizes" value="${f.len ?? t.len}" data-field="feat.len" ${dn}></label>`
      : t.shape === 'spigot'
        // spigot carries four dimensions: width, height, thk (depth/projection), base (plate)
        ? `${fnum('feat.w', f.w ?? t.w, dn, 'w', 0.0625, round(d.wBottom))}${fnum('feat.h', f.h ?? t.h, dn, 'h', 0.0625, round(d.hMax))}${fnum('feat.len', f.len ?? t.len, dn, 'thk', 0.0625, 24)}${fnum('feat.base', f.base ?? t.base, dn, 'base', 0.0625, 12)}`
        : `${fnum('feat.w', f.w ?? t.w, dn, 'w', 0.0625, round(d.wBottom))}${fnum('feat.h', f.h ?? t.h, dn, 'h', 0.0625, round(d.hMax))}`;
  return `<div class="feat-row" ${dn}>
    <span class="feat-tag">${t.short}</span>
    ${fnum('feat.fromLeft', round(c.fromLeft), dn, 'L', 0, round(d.wBottom))}
    ${fnum('feat.fromBottom', round(c.fromBottom), dn, 'B', 0, round(d.hMax))}
    ${size}
    <button class="icon-btn" tabindex="-1" data-act="dupFeature" ${dn} title="Duplicate">${icon('copy')}</button>
    <button class="icon-btn" tabindex="-1" data-act="removeFeature" ${dn} title="Remove">${icon('x')}</button>
  </div>`;
}

function field(name, value, id, label, suffix, min, step, kind = 'panel') {
  const minAttr = min != null ? `min="${min}"` : '';
  const idAttr = kind === 'rail' ? `data-rail="${id}"` : `data-panel="${id}"`;
  return `<label class="dim"><span>${label}</span>
    <input class="num" type="number" ${minAttr} step="${step}" value="${value}" data-field="${name}" ${idAttr}>${suffix ? `<i>${suffix}</i>` : ''}</label>`;
}
function fnum(name, value, dn, label, min, max) {
  const a = (min != null ? `min="${min}" ` : '') + (max != null ? `max="${max}" ` : '');
  return `<label class="fnum"><span>${label}</span><input class="num" type="number" ${a}step="0.125" value="${value}" data-field="${name}" ${dn}></label>`;
}

// ---- hardware --------------------------------------------------------------
function hardwareSection(p) {
  const libs = allLibraries();
  const options = libs.map((l) => l.items.length
    ? `<optgroup label="${esc(l.name)}">${l.items.map((it) => `<option value="${l.id}|${it.id}">${esc(it.name)}${it.unit ? ` (${esc(it.unit)})` : ''} — ${money(it.price)}</option>`).join('')}</optgroup>`
    : '').join('');
  const lines = (p.hardware || []).map(hwLine).join('') || `<p class="feats-hint">No hardware added yet.</p>`;
  return section('hardware', `Hardware${p.hardware?.length ? ` <span class="count">${p.hardware.length}</span>` : ''}`, `
    <div class="hw-pick">
      <select data-hw="pick">${options}</select>
      <button class="btn btn--sm" data-act="addHardware">${icon('plus')}Add</button>
    </div>
    <div class="hw-list">${lines}</div>
    <details class="hw-custom"><summary>New item → My Hardware</summary>
      <div class="hw-newitem">
        <input data-hw="custName" placeholder="Item name">
        <span class="suffix">$<input class="num" data-hw="custPrice" type="number" min="0" step="0.5" value="0"></span>
        <button class="btn btn--sm" data-act="saveCustomHw">Save</button>
      </div>
      <p class="feats-hint">Saved items appear under “My Hardware” in the picker and persist across projects. CRL/FMF prices are placeholders — edit each line to your real cost.</p>
    </details>
  `, false);
}

function hwLine(l) {
  const dn = `data-hw-line="${l.id}"`;
  return `<div class="hw-line" ${dn}>
    <input class="hw-name" data-hwfield="name" ${dn} value="${attr(l.name)}">
    <span class="hw-lib">${esc(libraryName(l.lib))}</span>
    <label class="fnum"><span>×</span><input class="num" type="number" min="0" step="1" data-hwfield="qty" ${dn} value="${l.qty ?? 1}"></label>
    <label class="fnum"><span>$</span><input class="num" type="number" min="0" step="0.5" data-hwfield="price" ${dn} value="${l.price ?? 0}"></label>
    <span class="hw-total">${money((l.qty || 0) * (l.price || 0))}</span>
    <button class="icon-btn" tabindex="-1" data-act="removeHardware" ${dn} title="Remove">${icon('x')}</button>
  </div>`;
}

// ---- pricing ---------------------------------------------------------------
function pricingSection(p) {
  const r = p.pricing, fc = r.featureCosts || {};
  const rateRows = GLASS_ORDER.map((g) => `
    <label class="fld rate">
      <span><i class="sw" style="background:${GLASS_TYPES[g].swatch}"></i>${GLASS_TYPES[g].name}</span>
      <span class="suffix">$<input class="num" type="number" min="0" step="0.5" value="${r.rates[g]}" data-field="rate" data-glass="${g}">/ft²</span>
    </label>`).join('');
  const featRows = FEATURE_ORDER.map((k) => {
    const t = FEATURE_TYPES[k];
    return `<label class="fld rate">
      <span>${t.name}</span>
      <span class="suffix">$<input class="num" type="number" min="0" step="0.5" value="${fc[t.costKey] ?? 0}" data-field="featCost" data-fkey="${t.costKey}">/ea</span>
    </label>`;
  }).join('');
  return section('pricing', 'Glass, cut-outs &amp; pricing', `
    <div class="sub-label">Glass — $/ft²</div>
    ${rateRows}
    <div class="sub-label">Holes &amp; cut-outs — $ each</div>
    ${featRows}
    <div class="grid2">
      <label class="fld"><span>Tempering</span><span class="suffix">$<input class="num" type="number" min="0" step="0.5" value="${r.temperPerSqFt}" data-field="temperPerSqFt">/ft²</span></label>
      <label class="fld"><span>Handrail</span><span class="suffix">$<input class="num" type="number" min="0" step="0.5" value="${r.railPerFt ?? 0}" data-field="railPerFt">/ft</span></label>
      <label class="fld"><span>Markup</span><span class="suffix"><input class="num" type="number" min="0" step="1" value="${r.markupPct}" data-field="markupPct">%</span></label>
    </div>`, false);
}

// ---- options ---------------------------------------------------------------
function optionsSection(p) {
  const o = p.options;
  const opt = (key, label) => `<label class="chk"><input type="checkbox" data-opt="${key}" ${o[key] ? 'checked' : ''}> ${label}</label>`;
  const a = p.area || { width: 0, depth: 0 };
  return section('options', 'View &amp; work area', `
    <label class="fld"><span>Dimension units</span>
      <select data-opt-units>
        <option value="ftin" ${o.units === 'ftin' || (o.units !== 'inch' && o.units !== 'inchfrac') ? 'selected' : ''}>Feet + inches (3' 6 1/2")</option>
        <option value="inchfrac" ${o.units === 'inchfrac' ? 'selected' : ''}>Inches, fractions (42 1/2")</option>
        <option value="inch" ${o.units === 'inch' ? 'selected' : ''}>Inches, decimal (42.5")</option>
      </select></label>
    <label class="fld"><span>Label position (3D view)</span>
      <select data-opt-labelpos>
        <option value="center" ${(o.labelPos || 'center') === 'center' ? 'selected' : ''}>On panel (center)</option>
        <option value="top" ${o.labelPos === 'top' ? 'selected' : ''}>Above panel (top)</option>
        <option value="bottom" ${o.labelPos === 'bottom' ? 'selected' : ''}>Below panel (bottom)</option>
      </select></label>
    <label class="fld"><span>Panel notes (3D view)</span>
      <select data-opt-notes>
        <option value="hover" ${(o.notes || 'hover') === 'hover' ? 'selected' : ''}>On hover / when selected</option>
        <option value="always" ${o.notes === 'always' ? 'selected' : ''}>Always shown (for screenshots &amp; PNG)</option>
        <option value="off" ${o.notes === 'off' ? 'selected' : ''}>Hidden</option>
      </select></label>
    <div class="sub-label">Work area on the floor (0 = off)</div>
    <div class="grid2">
      <label class="fld"><span>Width</span><span class="suffix"><input class="num" type="number" min="0" step="1" value="${a.width || 0}" data-field="area.width">in</span></label>
      <label class="fld"><span>Depth</span><span class="suffix"><input class="num" type="number" min="0" step="1" value="${a.depth || 0}" data-field="area.depth">in</span></label>
    </div>
    <div class="opts">
      ${opt('showGrid', 'Reference grid')}
      ${opt('showLabels', 'Panel labels')}
      ${opt('snap', 'Snap when dragging / stamping (1″ / 15°)')}
      ${opt('topRail', 'Top rail / header')}
    </div>`, false);
}

// ---- totals (live) ---------------------------------------------------------
export function totalsHTML(project) {
  const q = quote(project);
  return `
    <div class="tot-row"><span>${q.panelCount} panel${q.panelCount !== 1 ? 's' : ''} · ${q.totalArea.toFixed(1)} ft²${q.totalFeatures ? ' · ' + q.totalFeatures + ' cut-outs' : ''}${q.railCount ? ' · ' + q.railFt.toFixed(1) + ' ft rail' : ''}</span></div>
    <div class="tot-row"><span>Glass &amp; fab</span><b>${money(q.glassSubtotal)}</b></div>
    ${q.railSubtotal ? `<div class="tot-row"><span>Handrail</span><b>${money(q.railSubtotal)}</b></div>` : ''}
    ${q.hardwareSubtotal ? `<div class="tot-row"><span>Hardware</span><b>${money(q.hardwareSubtotal)}</b></div>` : ''}
    ${q.markup ? `<div class="tot-row"><span>Markup</span><b>${money(q.markup)}</b></div>` : ''}
    <div class="tot-row tot-grand"><span>Total</span><b>${money(q.total)}</b></div>`;
}

// ---- helpers ---------------------------------------------------------------
function section(id, title, body, open) {
  const pinned = !!(UI && UI.pinned && UI.pinned.has(id));
  const isOpen = pinned || (UI && UI.open ? UI.open.has(id) : open);
  return `<details class="sec ${pinned ? 'sec--pinned' : ''}" data-sec="${id}" ${isOpen ? 'open' : ''}>
    <summary><span class="sec-t">${title}</span><button class="sec-pin ${pinned ? 'on' : ''}" type="button" data-pin="${id}" aria-pressed="${pinned}" title="${pinned ? 'Unpin group' : 'Pin group — stays open at the top'}">${icon('pin')}</button></summary>
    <div class="sec-body">${body}</div>
  </details>`;
}
const round = (n) => Math.round((n || 0) * 100) / 100;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
const attr = (s) => esc(s).replace(/"/g, '&quot;');
