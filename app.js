// ── Clock ──────────────────────────────────────────────────────────────
function updateTime() {
  const now = new Date();
  document.getElementById('live-date').textContent = now.toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'short',year:'numeric'});
  document.getElementById('live-time').textContent = now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
}
updateTime(); setInterval(updateTime, 1000);

// ── Tab switching ──────────────────────────────────────────────────────
let currentTab = 'exam';
function switchTab(tab) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('panel-' + tab).classList.add('active');
  const activeBtn = document.getElementById('tbtn-' + tab);
  activeBtn.classList.add('active');
  activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  currentTab = tab;
  updateProgress();
  updateTabArrows();

  // ── Lazy init for referred tab ──────────────────────────────────────
  // Wire selector must be built after the panel is visible (display:block)
  if (tab === 'referred') {
    const rws = document.getElementById('ref-wire-selector');
    if (rws && !rws.children.length) {
      buildWireSelector('ref-wire-selector');
      // Restore saved wire state if present
      const saved = localStorage.getItem('ortho_v4_referred');
      if (saved) {
        try {
          const data = JSON.parse(saved);
          const ws = data['wires__ref-wire-selector'];
          if (ws && wireState['ref-wire-selector']) {
            ['upper','lower'].forEach(arch => {
              if (!ws[arch]) return;
              wireState['ref-wire-selector'][arch] = ws[arch];
              if (ws[arch].size) {
                const chip = [...rws.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="size"]`)]
                  .find(c => c.dataset.val === ws[arch].size);
                if (chip) {
                  rws.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="size"]`)
                    .forEach(c => c.classList.remove('sel-size'));
                  chip.classList.add('sel-size');
                }
              }
              if (ws[arch].mat) {
                const chip = [...rws.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="mat"]`)]
                  .find(c => c.dataset.val === ws[arch].mat);
                if (chip) {
                  rws.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="mat"]`)
                    .forEach(c => c.classList.remove('sel-mat'));
                  chip.classList.add('sel-mat');
                }
              }
            });
          }
        } catch(e) { /* ignore */ }
      }
    }
    // Build ext chart if Other was previously selected
    const extVal = document.querySelector('[name="ref-prev-ext"]:checked')?.value;
    if (extVal === 'Other') {
      const uw = document.getElementById('ref-ext-chart-upper');
      const lw = document.getElementById('ref-ext-chart-lower');
      if (uw && !uw.children.length) buildRefExtRow(uw, upperTeeth);
      if (lw && !lw.children.length) buildRefExtRow(lw, lowerTeeth);
    }
  }

  // ── Lazy init for referral tab ──────────────────────────────────────
  if (tab === 'referral') {
    initRflChart();
    // Restore selected teeth labels after chart is built
    if (rflChartSet.size) {
      const lbl = document.getElementById('rfl-chart-selected');
      if (lbl) {
        const sorted = [...rflChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
        lbl.textContent = sorted.join(', ');
      }
    }
  }
}

// ── Tab arrow scroll buttons ───────────────────────────────────────────
function scrollTabs(dir) {
  const wrap = document.getElementById('tab-nav-wrap');
  if (!wrap) return;
  wrap.scrollBy({ left: dir * 160, behavior: 'smooth' });
  setTimeout(updateTabArrows, 320);
}

function updateTabArrows() {
  const outer = document.getElementById('tab-nav-outer');
  const wrap  = document.getElementById('tab-nav-wrap');
  const btnL  = document.getElementById('tab-arrow-left');
  const btnR  = document.getElementById('tab-arrow-right');
  if (!outer || !wrap || !btnL || !btnR) return;

  const isScrollable = wrap.scrollWidth > wrap.clientWidth + 4;
  outer.classList.toggle('scrollable', isScrollable);

  btnL.classList.toggle('hidden', wrap.scrollLeft < 8);
  btnR.classList.toggle('hidden', wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 8);
}

// ── Tab nav: observe size changes ─────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const wrap  = document.getElementById('tab-nav-wrap');
  const outer = document.getElementById('tab-nav-outer');
  if (!wrap) return;
  wrap.addEventListener('scroll', updateTabArrows, { passive: true });
  updateTabArrows();
  if (window.ResizeObserver) {
    new ResizeObserver(updateTabArrows).observe(wrap);
  }

  // ── Fix gap: set tab-nav-outer top = actual header height ──
  function syncStickyTops() {
    const header = document.querySelector('.page-header');
    if (!header || !outer) return;
    const h = header.getBoundingClientRect().height;
    outer.style.top = h + 'px';
    // progress bar sits below tab nav (~42px tall)
    const pbWrap = document.querySelector('.progress-bar-wrap');
    if (pbWrap) pbWrap.style.top = (h + 42) + 'px';
  }
  syncStickyTops();
  window.addEventListener('resize', syncStickyTops);
});

// ── Tab nav: remove mask-related code (gradient removed) ───────────────

// ── Section toggle ─────────────────────────────────────────────────────
function toggleSection(id) { document.getElementById(id).classList.toggle('collapsed'); }

// ── Progress bar ───────────────────────────────────────────────────────
function updateProgress() {
  const panel = document.querySelector('.tab-panel.active');
  const inputs = panel.querySelectorAll('input:not([type="radio"]):not([type="checkbox"]), select, textarea');
  let filled = 0;
  inputs.forEach(i => { if (i.value && i.value.trim()) filled++; });
  document.getElementById('progressBar').style.width = inputs.length ? Math.min(100, Math.round((filled/inputs.length)*100)) + '%' : '0%';
}
document.addEventListener('input', updateProgress);
document.addEventListener('change', updateProgress);

// ── Wire sizes & materials ─────────────────────────────────────────────
const WIRE_SIZES = ['0.012','0.014','0.016','0.018','0.020','0.016×0.016','0.016×0.022','0.017×0.025','0.018×0.025','0.019×0.025','0.021×0.025'];
const WIRE_MATS  = ['NiTi','SS','RCS NiTi','TMA'];

// Wire state: { containerId: { upper: {size, mat}, lower: {size, mat} } }
const wireState = {};

function buildWireSelector(containerId) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wireState[containerId] = { upper: { size:'', mat:'' }, lower: { size:'', mat:'' } };

  ['upper','lower'].forEach(arch => {
    const row = document.createElement('div');
    row.className = 'wire-arch-row';

    const lbl = document.createElement('div');
    lbl.className = 'wire-arch-label';
    lbl.textContent = arch.charAt(0).toUpperCase() + arch.slice(1);

    const sizeCol = document.createElement('div');
    const sizeHdr = document.createElement('div');
    sizeHdr.className = 'wire-col-label';
    sizeHdr.textContent = 'Size';
    const sizeChips = document.createElement('div');
    sizeChips.className = 'wire-chips';
    WIRE_SIZES.forEach(s => {
      const chip = document.createElement('div');
      chip.className = 'wire-chip';
      chip.textContent = s;
      chip.dataset.arch = arch;
      chip.dataset.type = 'size';
      chip.dataset.val = s;
      chip.onclick = () => selectWireChip(containerId, arch, 'size', s, chip);
      sizeChips.appendChild(chip);
    });
    sizeCol.appendChild(sizeHdr);
    sizeCol.appendChild(sizeChips);

    const matCol = document.createElement('div');
    const matHdr = document.createElement('div');
    matHdr.className = 'wire-col-label';
    matHdr.textContent = 'Material';
    const matChips = document.createElement('div');
    matChips.className = 'wire-chips';
    WIRE_MATS.forEach(m => {
      const chip = document.createElement('div');
      chip.className = 'wire-chip';
      chip.textContent = m;
      chip.dataset.arch = arch;
      chip.dataset.type = 'mat';
      chip.dataset.val = m;
      chip.onclick = () => selectWireChip(containerId, arch, 'mat', m, chip);
      matChips.appendChild(chip);
    });
    matCol.appendChild(matHdr);
    matCol.appendChild(matChips);

    row.appendChild(lbl);
    row.appendChild(sizeCol);
    row.appendChild(matCol);
    wrap.appendChild(row);
  });
}

function selectWireChip(containerId, arch, type, val, chip) {
  // Deselect siblings of same type+arch
  const wrap = document.getElementById(containerId);
  wrap.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="${type}"]`).forEach(c => c.classList.remove('sel-size','sel-mat'));
  chip.classList.add(type === 'size' ? 'sel-size' : 'sel-mat');
  wireState[containerId][arch][type] = val;
}

function getWireText(containerId, arch) {
  const s = wireState[containerId]?.[arch];
  if (!s) return '';
  const parts = [s.size, s.mat].filter(Boolean);
  return parts.join(' ');
}

// Build wire selectors for all forms
// Note: ref-wire-selector is built lazily on first tab activation (see switchTab)
['bond-wire-selector','fuf-wire-selector','em-wire-selector'].forEach(buildWireSelector);


// ══════════════════════════════════════════════════════════════
// GMD — Growth Modification Device helper functions
// ══════════════════════════════════════════════════════════════

// updateGmdCategory: إظهار/إخفاء قوائم الأجهزة بحسب الفئة المختارة
// ── Occlusal Cant visibility ───────────────────────────────────────────
function updateOccCantVisibility() {
  const val = document.querySelector('[name="occCant"]:checked')?.value || '';
  const details = document.getElementById('occ-cant-details');
  if (!details) return;
  details.style.display = (val && val !== 'None') ? '' : 'none';
}

function updateGmdCategory() {
  const val = document.querySelector('[name="gmd-category"]:checked')?.value || '';
  const isRemovable = val === 'functional-removable';
  const isFixed     = val === 'functional-fixed';
  const isHG        = val === 'headgear';

  const remWrap = document.getElementById('gmd-removable-wrap');
  const fixWrap = document.getElementById('gmd-fixed-wrap');
  const hgWrap  = document.getElementById('gmd-headgear-wrap');

  if (remWrap) remWrap.style.display = isRemovable ? '' : 'none';
  if (fixWrap) fixWrap.style.display = isFixed     ? '' : 'none';
  if (hgWrap)  hgWrap.style.display  = isHG        ? '' : 'none';

  // إخفاء كل detail sections ثم إظهار المناسب بحسب الجهاز المختار
  updateGmdDetailSection();
}

// updateGmdDetailSection: إظهار قسم التفاصيل بحسب الجهاز المختار
function updateGmdDetailSection() {
  const category = document.querySelector('[name="gmd-category"]:checked')?.value || '';
  const remType  = document.querySelector('[name="gmd-removable-type"]:checked')?.value || '';
  const fixType  = document.querySelector('[name="gmd-fixed-type"]:checked')?.value || '';

  const tbWrap      = document.getElementById('gmd-detail-twinblock');
  const herbstWrap  = document.getElementById('gmd-detail-herbst');
  const genericWrap = document.getElementById('gmd-detail-generic-removable');

  if (tbWrap)      tbWrap.style.display      = 'none';
  if (herbstWrap)  herbstWrap.style.display  = 'none';
  if (genericWrap) genericWrap.style.display = 'none';

  if (category === 'functional-removable') {
    if (remType === 'Twin Block' || remType === 'Modified Twin Block') {
      if (tbWrap) tbWrap.style.display = '';
    } else if (remType) {
      if (genericWrap) genericWrap.style.display = '';
    }
  } else if (category === 'functional-fixed') {
    if (fixType === 'Herbst' || fixType === 'Forsus') {
      if (herbstWrap) herbstWrap.style.display = '';
    } else if (fixType) {
      if (genericWrap) genericWrap.style.display = '';
    }
  }
}

// highlightCS: تلوين الـ CS stage المختار
function highlightCS() {
  const val = document.querySelector('[name="gmd-cs-stage"]:checked')?.value || '';
  for (let i = 1; i <= 6; i++) {
    const lbl = document.getElementById('cs-lbl-' + i);
    if (!lbl) continue;
    if (val === 'CS' + i) {
      lbl.style.borderColor = 'var(--teal)';
      lbl.style.background  = 'var(--teal-light)';
    } else {
      lbl.style.borderColor = '';
      lbl.style.background  = '';
    }
  }
}

// calcGmdChange: حساب التغيير في OJ/OB/LFH مقارنة بالقياسات الأساسية
function calcGmdChange() {
  const baseOJ  = parseFloat(document.getElementById('gmd-base-oj')?.value)  || null;
  const baseOB  = parseFloat(document.getElementById('gmd-base-ob')?.value)  || null;
  const baseLFH = parseFloat(document.getElementById('gmd-base-lfh')?.value) || null;

  const nowOJ  = parseFloat(document.getElementById('fug-oj-now')?.value)  || null;
  const nowOB  = parseFloat(document.getElementById('fug-ob-now')?.value)  || null;
  const nowLFH = parseFloat(document.getElementById('fug-lfh-now')?.value) || null;

  const ojEl  = document.getElementById('fug-oj-change');
  const obEl  = document.getElementById('fug-ob-change');
  const lfhEl = document.getElementById('fug-lfh-change');

  if (ojEl) {
    if (baseOJ !== null && nowOJ !== null) {
      const diff = parseFloat((baseOJ - nowOJ).toFixed(1));
      ojEl.textContent = diff > 0 ? `▼ ${diff} mm reduction` : diff < 0 ? `▲ ${Math.abs(diff)} mm increase` : '— No change';
      ojEl.style.color = diff > 0 ? 'var(--green)' : diff < 0 ? 'var(--red)' : 'var(--grey-400)';
    } else { ojEl.textContent = ''; }
  }

  if (obEl) {
    if (baseOB !== null && nowOB !== null) {
      const diff = parseFloat((baseOB - nowOB).toFixed(1));
      obEl.textContent = diff > 0 ? `▼ ${diff} mm reduction` : diff < 0 ? `▲ ${Math.abs(diff)} mm increase` : '— No change';
      obEl.style.color = diff > 0 ? 'var(--green)' : diff < 0 ? 'var(--red)' : 'var(--grey-400)';
    } else { obEl.textContent = ''; }
  }

  if (lfhEl) {
    if (baseLFH !== null && nowLFH !== null) {
      const diff = parseFloat((nowLFH - baseLFH).toFixed(1));
      lfhEl.textContent = diff > 0 ? `▲ ${diff} mm increase` : diff < 0 ? `▼ ${Math.abs(diff)} mm decrease` : '— No change';
      lfhEl.style.color = 'var(--teal)';
    } else { lfhEl.textContent = ''; }
  }
}

// updateGmdDecision: إظهار/إخفاء قسم Phase II عند اختيار قرار الانتقال
function updateGmdDecision() {
  const val = document.querySelector('[name="fug-decision"]:checked')?.value || '';
  const transitionDetail = document.getElementById('fug-transition-detail');
  if (!transitionDetail) return;
  const isTransition = val.includes('transition') || val.includes('retention');
  transitionDetail.style.display = isTransition ? '' : 'none';
}

// gmdPlanSummaryLines: توليد سطور الملخص لخطة GMD
function gmdPlanSummaryLines() {
  const lines = [];
  const category  = document.querySelector('[name="gmd-category"]:checked')?.value  || '';
  const remType   = document.querySelector('[name="gmd-removable-type"]:checked')?.value || '';
  const fixType   = document.querySelector('[name="gmd-fixed-type"]:checked')?.value    || '';
  const hgType    = document.querySelector('[name="gmd-hg-type"]:checked')?.value       || '';
  const csStage   = document.querySelector('[name="gmd-cs-stage"]:checked')?.value      || '';
  const growthSt  = document.querySelector('[name="gmd-growth-status"]:checked')?.value || '';
  const skelClass = document.querySelector('[name="gmd-skeletal-class"]:checked')?.value || '';
  const vertPat   = document.querySelector('[name="gmd-vert-pattern"]:checked')?.value  || '';
  const phase     = document.querySelector('[name="gmd-phase"]:checked')?.value          || '';

  const appliance = remType || fixType || hgType;
  if (category)  lines.push(`  · Category: ${category}`);
  if (appliance) lines.push(`  · Appliance: ${appliance}`);
  if (csStage)   lines.push(`  · Cervical Vertebrae Stage: ${csStage}`);
  if (growthSt)  lines.push(`  · Growth Status: ${growthSt}`);
  if (skelClass) lines.push(`  · Skeletal Class: ${skelClass}`);
  if (vertPat)   lines.push(`  · Vertical Pattern: ${vertPat}`);

  const baseOJ  = document.getElementById('gmd-base-oj')?.value;
  const baseOB  = document.getElementById('gmd-base-ob')?.value;
  const baseLFH = document.getElementById('gmd-base-lfh')?.value;
  if (baseOJ)  lines.push(`  · Baseline OJ: ${baseOJ} mm`);
  if (baseOB)  lines.push(`  · Baseline OB: ${baseOB} mm`);
  if (baseLFH) lines.push(`  · Baseline LFH: ${baseLFH} mm`);

  if (phase) lines.push(`  · Treatment Phase: ${phase}`);
  const dur = document.getElementById('gmd-duration')?.value;
  if (dur)   lines.push(`  · Est. Duration: ${dur}`);
  const goals = document.getElementById('gmd-goals')?.value;
  if (goals) lines.push(`  · Goals: ${goals}`);

  return lines;
}

// ── Appliance card toggling ────────────────────────────────────────────
function updateApplianceCard() {
  const val = document.querySelector('[name="plan-appliance-type"]:checked')?.value;
  const pff = document.getElementById('plan-fixed-fields');
  const paf = document.getElementById('plan-aligner-fields');
  const pgf = document.getElementById('plan-gmd-fields');
  if (pff) pff.style.display = val === 'fixed'   ? '' : 'none';
  if (paf) paf.style.display = val === 'aligner' ? '' : 'none';
  if (pgf) pgf.style.display = val === 'gmd'     ? '' : 'none';
  document.getElementById('card-fixed')?.classList.toggle('selected',   val === 'fixed');
  document.getElementById('card-aligner')?.classList.toggle('selected', val === 'aligner');
  document.getElementById('card-gmd')?.classList.toggle('selected',     val === 'gmd');
}

function updateBondCard() {
  const val = document.querySelector('[name="bond-type"]:checked')?.value;
  document.getElementById('bond-fixed-section').style.display = val === 'fixed' ? '' : 'none';
  document.getElementById('bond-aligner-section').style.display = val === 'aligner' ? '' : 'none';
  document.getElementById('bcard-fixed').classList.toggle('selected', val === 'fixed');
  document.getElementById('bcard-aligner').classList.toggle('selected', val === 'aligner');
}

// ── Bond summary auto-text ─────────────────────────────────────────────
function updateBondSummary() {
  const arch  = document.querySelector('[name="bond-arch"]:checked')?.value || 'Upper 6-6 & Lower 6-6';
  const rx    = document.querySelector('[name="bond-rx"]:checked')?.value   || 'MBT';
  const brand = document.querySelector('[name="bond-brand"]:checked')?.value || 'OrthoTech';
  document.getElementById('bond-fixed-summary').textContent =
    `${arch} fixed orthodontic appliance with 0.022 × 0.028" slot and ${rx} prescription (${brand}) was bonded.`;
}

// ── Aligner progress ───────────────────────────────────────────────────
function updateAlignerProgress() {
  const cur = parseInt(document.getElementById('fua-current-aligner').value) || 0;
  const tot = parseInt(document.getElementById('fua-total-aligners').value)  || 0;
  if (tot > 0) {
    const pct = Math.min(100, Math.round((cur / tot) * 100));
    document.getElementById('aligner-fill').style.width = pct + '%';
    document.getElementById('aligner-pct').textContent = `Aligner ${cur} of ${tot} — ${pct}% complete`;
  }
}

// ── Emergency tooth charts ─────────────────────────────────────────────
const emChartPills = ['De-bonded bracket','De-bonded molar tube','De-bonded retainer','Loose band'];
const emChartSets  = {};
emChartPills.forEach(p => emChartSets[p] = new Set());

// ── Rebond tooth charts ────────────────────────────────────────────────
const rebondActions = [
  'fuf-rebond-bracket','fuf-rebond-rebond','fuf-rebond-replace-bracket',
  'fuf-rebond-tube','fuf-rebond-retube','fuf-rebond-replace-tube',
  'fuf-rebond-button','fuf-rebond-rebutton','fuf-rebond-replace-button'
];
const rebondLabels = {
  'fuf-rebond-bracket':'Bond bracket','fuf-rebond-rebond':'Re-bond bracket',
  'fuf-rebond-replace-bracket':'Replace bracket','fuf-rebond-tube':'Bond molar tube',
  'fuf-rebond-retube':'Re-bond molar tube','fuf-rebond-replace-tube':'Replace molar tube',
  'fuf-rebond-button':'Bond button','fuf-rebond-rebutton':'Re-bond button',
  'fuf-rebond-replace-button':'Replace button'
};
const rebondChartSets = {};
rebondActions.forEach(a => rebondChartSets[a] = new Set());

// Extraction chart (plan tab)
const extChartSet = new Set();

function toggleRebondChart(id) {
  const wrap = document.getElementById(`${id}-chart-wrap`);
  if (!wrap) return;
  const checked = document.getElementById(id)?.checked;
  wrap.style.display = checked ? '' : 'none';
  if (checked) {
    const subset = molarActions.has(id) ? molarTeeth : null;
    buildMiniChart(`${id}-chart-row`, rebondChartSets[id], () => {
      const lbl = document.getElementById(`${id}-chart-selected`);
      if (lbl) lbl.textContent = selectedLabel(rebondChartSets[id]);
    }, subset);
  }
}

function toggleEmChart(pill) {
  const val = pill.dataset.val;
  const wasActive = pill.classList.contains('active');
  pill.classList.toggle('active');
  if (wasActive) activeEmPills.delete(val);
  else activeEmPills.add(val);
  // Show/hide chart for this pill if applicable
  const chartKey = val.replace(/[^a-z0-9]/gi,'-').toLowerCase();
  const wrap = document.getElementById(`em-chart-wrap-${chartKey}`);
  if (wrap) {
    wrap.style.display = pill.classList.contains('active') ? '' : 'none';
    if (pill.classList.contains('active')) {
      const isMolarPill = (val === 'De-bonded molar tube');
      const subset = isMolarPill ? molarTeeth : null;
      buildMiniChart(`em-chart-row-${chartKey}`, emChartSets[val], () => {
        const lbl = document.getElementById(`em-chart-sel-${chartKey}`);
        if (lbl) lbl.textContent = selectedLabel(emChartSets[val]);
      }, subset);
    }
  }
}
const activeEmPills = new Set();
function toggleEmPill(el) { toggleEmChart(el); }
function getEmTypes() { return [...activeEmPills].join(', '); }

// ── Notation system (FDI / Palmer / Universal) ─────────────────────────
let NOTATION = localStorage.getItem('ortho_notation') || 'FDI';

const PALMER_MAP = {
  18:'UR8',17:'UR7',16:'UR6',15:'UR5',14:'UR4',13:'UR3',12:'UR2',11:'UR1',
  21:'UL1',22:'UL2',23:'UL3',24:'UL4',25:'UL5',26:'UL6',27:'UL7',28:'UL8',
  48:'LR8',47:'LR7',46:'LR6',45:'LR5',44:'LR4',43:'LR3',42:'LR2',41:'LR1',
  31:'LL1',32:'LL2',33:'LL3',34:'LL4',35:'LL5',36:'LL6',37:'LL7',38:'LL8'
};

// Universal (ADA) numbering — upper right to upper left, then lower left to lower right
const UNIVERSAL_MAP = {
  18:1,  17:2,  16:3,  15:4,  14:5,  13:6,  12:7,  11:8,
  21:9,  22:10, 23:11, 24:12, 25:13, 26:14, 27:15, 28:16,
  38:17, 37:18, 36:19, 35:20, 34:21, 33:22, 32:23, 31:24,
  41:25, 42:26, 43:27, 44:28, 45:29, 46:30, 47:31, 48:32
};

function toothLabel(num) {
  if (NOTATION === 'Palmer')    return PALMER_MAP[num]    || num;
  if (NOTATION === 'Universal') return UNIVERSAL_MAP[num] || num;
  return num; // FDI
}

function applyNotationToCharts() {
  // Main dental chart
  [...upperTeeth,...lowerTeeth].forEach(num => {
    const btn = document.getElementById('tooth-'+num);
    if (btn) btn.textContent = toothLabel(num);
  });
  // Mini charts (ligature, rebond, emergency)
  document.querySelectorAll('.mini-tooth[data-fdi]').forEach(el => {
    el.textContent = toothLabel(parseInt(el.dataset.fdi));
  });
  // IPR contact chart (Aligner Follow-Up)
  if (typeof iprRenderAll === 'function') iprRenderAll();
}

function setNotation(system) {
  NOTATION = system;
  localStorage.setItem('ortho_notation', system);
  applyNotationToCharts();
}

// ── Dental chart ───────────────────────────────────────────────────────
const upperTeeth = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
const lowerTeeth = [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
const toothState = {};
const toothStates = ['normal','carious','rcted','missing','restored'];

function buildRow(teeth, rowId) {
  const row = document.getElementById(rowId);
  teeth.forEach((num, i) => {
    if (i === 8) { const m = document.createElement('div'); m.className='midline-indicator'; row.appendChild(m); }
    const wrap = document.createElement('div');
    const btn  = document.createElement('button');
    btn.className='tooth-btn'; btn.type='button'; btn.id='tooth-'+num;
    btn.textContent=toothLabel(num); btn.dataset.fdi=num; toothState[num]=0;
    btn.onclick = () => {
      toothState[num] = (toothState[num]+1) % toothStates.length;
      const s = toothStates[toothState[num]];
      btn.className = 'tooth-btn' + (s!=='normal' ? ' '+s : '');
      btn.title = s!=='normal' ? toothLabel(num)+': '+s : '';
    };
    wrap.appendChild(btn); row.appendChild(wrap);
  });
}
buildRow(upperTeeth,'upper-row');
buildRow(lowerTeeth,'lower-row');

// ── Helpers ────────────────────────────────────────────────────────────
const get   = id => document.getElementById(id)?.value.trim() || '';
const radio = (name, scope) => { const el = (scope||document).querySelector(`[name="${name}"]:checked`); return el ? el.value : ''; };
const isChk = id => !!document.getElementById(id)?.checked;
const chkList = name => [...document.querySelectorAll(`[name="${name}"]:checked`)].map(e=>e.value);

function chartSummary() {
  const g = { carious:[], rcted:[], missing:[], restored:[] };
  // FIX: convert FDI numbers to the active notation via toothLabel()
  [...upperTeeth,...lowerTeeth].forEach(n => { const s=toothStates[toothState[n]]; if(s!=='normal') g[s].push(toothLabel(n)); });
  const out = [];
  if(g.carious.length)  out.push(`  · Carious teeth: ${g.carious.join(', ')}`);
  if(g.rcted.length)    out.push(`  · RCTed teeth: ${g.rcted.join(', ')}`);
  if(g.missing.length)  out.push(`  · Missing teeth: ${g.missing.join(', ')}`);
  if(g.restored.length) out.push(`  · Restored / Crowned: ${g.restored.join(', ')}`);
  if(get('chartNotes')) out.push(`  · Notes: ${get('chartNotes')}`);
  return out;
}

function elasticText(typeName, sizeName, forceName) {
  const type  = radio(typeName);
  const size  = radio(sizeName);
  const force = radio(forceName);
  if (!type || type === 'None') return '';
  return [type, size, force].filter(Boolean).join(' — ');
}

// ── Summary builders ───────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════
// UNIFIED DATA LAYER
// collectFormData(tab) → [ { title, rows: [{label, value, aseptic, bold}] } ]
// renderAsText(sections)   → plain text for clipboard
// renderAsPrintSections(sections) → same array used by buildPrintHTML
// ═══════════════════════════════════════════════════════════════════

function collectFormData(tab) {
  const sections = [];
  let sec = null;

  // Helpers
  const S  = title => { sec = { title, rows:[] }; sections.push(sec); };
  const R  = (label, value) => {
    if (!value && value !== 0) return;
    const v = String(value).trim();
    if (!v) return;
    sec.rows.push({ label: String(label), value: v });
  };
  const RA = value => { if (!value) return; sec.rows.push({ label:'', value: String(value), aseptic:true }); };
  const RB = value => { if (!String(value||'').trim()) return; sec.rows.push({ label:'', value: String(value), bold:true }); };

  switch(tab) {

    // ══════════════════════════════════════
    case 'exam': {
      S('Patient Information');
      R('Name', get('patientName'));
      R('Age',  get('age') ? get('age')+' years' : '');
      R('Sex',  radio('sex'));

      const conds=[];
      if(isChk('mhx-nil'))     conds.push('NAD');
      if(isChk('mhx-dm'))      conds.push('Diabetes Mellitus');
      if(isChk('mhx-htn'))     conds.push('Hypertension');
      if(isChk('mhx-thyroid')) conds.push('Thyroid Disorder');
      if(isChk('mhx-asthma'))  conds.push('Asthma');
      if(isChk('mhx-cardiac')) conds.push('Cardiac Condition');
      if(isChk('mhx-cleft'))   conds.push('Cleft Lip/Palate');
      if(isChk('mhx-growth'))  conds.push('Growth Disorder');
      if(isChk('mhx-other'))   conds.push('Other (see notes)');
      S('Medical History');
      R('Medical Hx',   conds.length ? conds.join(', ') : 'NAD');
      R('Medications',  get('medications'));
      R('Allergies',    get('allergies'));
      R('Previous orthodontic treatment', get('prevOrtho'));
      R('Notes',        get('mhxNotes'));

      const ccItems = chkList('cc');
      S('Chief Complaint');
      R('Chief complaint', ccItems.length ? ccItems.join(', ') : '');
      R('Description',  get('ccFree'));
      R('Motivation',   radio('motivation'));

      S('Facial Analysis');
      const prof=radio('profile'), vert=radio('vertPattern');
      if(prof||vert) R('Profile', [prof, vert?'with '+vert+' pattern':''].filter(Boolean).join(' '));
      R('Symmetry', radio('facialSym'));

      S('Smile & Lips');
      R('Smile arc',          radio('smileArc'));
      R('Gingival display',   radio('gingiDisplay'));
      R('Buccal corridors',   radio('buccalCorridor'));
      R('Lip competence',     radio('lipComp'));
      R('Lip position — Upper', radio('lipUpper'));
      R('Lip position — Lower', radio('lipLower'));
      R('Nasolabial angle',   radio('nasoAngle'));

      // Occlusal Cant — only include detail fields if cant is present
      const occCantVal = radio('occCant');
      if (occCantVal) {
        S('Occlusal Plane / Canting');
        R('Occlusal cant',      occCantVal);
        R('Assessment method',  radio('occCantMethod'));
        if (occCantVal !== 'None') {
          R('Cant side',        radio('occCantSide'));
          R('Cant location',    radio('occCantLocation'));
          R('Suspected origin', radio('occCantOrigin'));
        }
      }

      S('Dental Classification');
      R('Incisors', radio('incisorClass'));
      const br=radio('buccalRight'), bl=radio('buccalLeft');
      if(br||bl) R('Buccal relation', `Right: ${br||'—'}   |   Left: ${bl||'—'}`);

      S('Crowding & Spacing');
      const cU=radio('crowding-upper'), cL=radio('crowding-lower');
      const sU=radio('spacing-upper'),  sL=radio('spacing-lower');
      if(cU||cL) R('Crowding', [cU?`Upper: ${cU}`:'', cL?`Lower: ${cL}`:''].filter(Boolean).join('   |   '));
      if(sU||sL) R('Spacing',  [sU?`Upper: ${sU}`:'', sL?`Lower: ${sL}`:''].filter(Boolean).join('   |   '));

      S('Key Measurements');
      const ojVal=radio('oj'), ojN=get('ojNote');
      R('Overjet (OJ)',   ojVal?(ojN?`${ojVal} (${ojN} mm)`:ojVal):'');
      const obVal=radio('ob'), obN=get('obNote');
      R('Overbite (OB)',  obVal?(obN?`${obVal} (${obN} mm)`:obVal):'');
      R('Curve of Spee', radio('cos'));
      const txVal=get('transverse'), txN=get('transverseNote');
      R('Transverse',    txVal?(txN?`${txVal} (${txN})`:txVal):'');
      const uM=radio('upperMid'), uN=get('upperMidNote');
      const lM=radio('lowerMid'), lN=get('lowerMidNote');
      R('Upper midline', uM?[uM,uN?uN+' mm':''].filter(Boolean).join(', '):'');
      R('Lower midline', lM?[lM,lN?lN+' mm':''].filter(Boolean).join(', '):'');

      // Dental chart
      const gC={carious:[],rcted:[],missing:[],restored:[]};
      [...upperTeeth,...lowerTeeth].forEach(n=>{ const st=toothStates[toothState[n]]; if(st!=='normal') gC[st].push(toothLabel(n)); });
      if(Object.values(gC).some(a=>a.length)||get('chartNotes')){
        S('Dental Chart');
        if(gC.carious.length)  R('Carious teeth',       gC.carious.join(', '));
        if(gC.rcted.length)    R('RCTed teeth',          gC.rcted.join(', '));
        if(gC.missing.length)  R('Missing teeth',        gC.missing.join(', '));
        if(gC.restored.length) R('Restored / Crowned',   gC.restored.join(', '));
        R('Notes', get('chartNotes'));
      }

      S('Periodontal & Soft Tissue');
      R('Gingival biotype', radio('ginBiotype'));
      R('Oral hygiene',     radio('oralHygiene'));
      R('Gingival health',  radio('ginHealth'));
      R('Tongue', [radio('tongueSize'),radio('tongueScallop')].filter(Boolean).join(', '));
      const fren=[];
      if(isChk('frenal-upper'))   fren.push('High upper labial frenum');
      if(isChk('frenal-lower'))   fren.push('Low lower labial frenum');
      if(isChk('frenal-lingual')) fren.push('Tongue tie');
      if(fren.length) R('Frenal attachments', fren.join(', '));
      R('Perio notes', get('perioNotes'));

      const hab=[];
      if(isChk('habit-nil'))          hab.push('None identified');
      if(isChk('habit-thumbsuck'))    hab.push('Thumb sucking');
      if(isChk('habit-dummy'))        hab.push('Dummy use');
      if(isChk('habit-nailbite'))     hab.push('Nail biting');
      if(isChk('habit-liplick'))      hab.push('Lip licking');
      if(isChk('habit-mouthbreathe')) hab.push('Mouth breathing');
      if(isChk('habit-tongue'))       hab.push('Tongue thrusting');
      if(isChk('habit-brux'))         hab.push('Bruxism');
      if(isChk('habit-pencil'))       hab.push('Pencil biting');
      if(hab.length||get('habitNotes')){ S('Habits'); if(hab.length) R('Habits', hab.join(', ')); R('Notes', get('habitNotes')); }

      S('Radiographic Findings — OPG');
      R('Bone level',           radio('boneLevel'));
      R('Condylar morphology',  radio('condylar'));
      R('Root morphology',      radio('rootMorph'));
      const ws=[];
      if(isChk('wis-18'))ws.push('18'); if(isChk('wis-28'))ws.push('28');
      if(isChk('wis-38'))ws.push('38'); if(isChk('wis-48'))ws.push('48');
      if(ws.length) R('Third molars present', ws.join(', '));
      R('Unerupted / Impacted', get('unerupted'));
      R('OPG notes', get('radioNotes'));

      const recs=[];
      if(isChk('rec-photos')) recs.push('Clinical photographs');
      if(isChk('rec-opg'))    recs.push('OPG');
      if(isChk('rec-ceph'))   recs.push('Lateral cephalogram');
      if(isChk('rec-iopa'))   recs.push('IOPA');
      if(isChk('rec-cbct'))   recs.push('CBCT');
      if(isChk('rec-models')) recs.push('Study models');
      if(isChk('rec-scan'))   recs.push('Intraoral scan');
      if(isChk('rec-consent'))recs.push('Consent signed');
      if(isChk('rec-video'))  recs.push('Intraoral video');
      if(recs.length||isChk('aseptic-confirm')){
        S('Records & Aseptic');
        if(recs.length) R('Records taken', recs.join(', '));
        if(isChk('aseptic-confirm')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      }

      S('Assessment & Plan');
      R('Diagnosis',         get('diagnosis'));
      R('Referral',          get('referral'));
      R('Next visit purpose',get('nextVisitPurpose'));
      R('Cost',              get('cost')?'SAR '+get('cost'):'');
      R('Notes',             get('addNotes'));
      break;
    }

    // ══════════════════════════════════════
    case 'plan': {
      S('Treatment Plan');
      R('Patient',   get('plan-name'));
      R('Age',       get('plan-age')?get('plan-age')+' years':'');
      R('Clinician', get('plan-clinician'));
      R('Date',      get('plan-date'));

      const appType = document.querySelector('[name="plan-appliance-type"]:checked')?.value||'';
      S('Appliance & Prescription');
      if(appType==='fixed'){
        R('Treatment type',     get('plan-tx-type'));
        R('Slot',               radio('plan-slot'));
        R('Prescription',       radio('plan-rx'));
        R('Brand',              radio('plan-brand'));
        R('Arch coverage',      radio('plan-arch-cov'));
        R('Bracket modification',get('plan-bracket-mod'));
      } else if(appType==='aligner'){
        R('System',             get('plan-aligner-brand'));
        R('Scope',              radio('plan-aligner-scope'));
        R('Est. aligners',      get('plan-aligner-count'));
      } else if(appType==='gmd'){
        gmdPlanSummaryLines().forEach(line => {
          const trimmed = line.trim().replace(/^·\s*/,'');
          const colonIdx = trimmed.indexOf(':');
          if(colonIdx>0) R(trimmed.slice(0,colonIdx).trim(), trimmed.slice(colonIdx+1).trim());
          else if(trimmed) RB(trimmed);
        });
      }

      S('Anchorage & Extractions');
      R('Anchorage requirement', radio('plan-anch'));
      const ar=[];
      if(isChk('plan-anch-tad'))ar.push('TADs'); if(isChk('plan-anch-hg'))ar.push('Headgear');
      if(isChk('plan-anch-tpa'))ar.push('TPA/Nance'); if(isChk('plan-anch-elastic'))ar.push('Elastics');
      if(ar.length) R('Anchorage reinforcement', ar.join(', '));
      const extVal = radio('plan-ext');
      if (extVal === 'Other') {
        const teeth = [...extChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
        R('Extractions', teeth.length ? teeth.join(', ') : 'Other (no teeth selected)');
      } else {
        R('Extractions', extVal);
      }
      R('Notes',       get('plan-ext-notes'));

      S('Treatment Stages');
      R('Alignment & leveling', get('plan-stage1'));
      R('OJ/OB correction',     get('plan-stage2'));
      R('Finishing',            get('plan-stage3'));
      R('Retention',            get('plan-stage4'));
      R('Estimated duration',   get('plan-duration'));

      S('Clinical Considerations');
      const hab2=[];
      if(isChk('plan-habit-thumb')) hab2.push('Thumb sucking');
      if(isChk('plan-habit-mouth')) hab2.push('Mouth breathing');
      if(isChk('plan-habit-tongue'))hab2.push('Tongue thrusting');
      if(isChk('plan-habit-brux'))  hab2.push('Bruxism');
      if(isChk('plan-habit-none'))  hab2.push('None');
      if(hab2.length) R('Habits to address', hab2.join(', '));
      R('Midline',               radio('plan-midline'));
      R('Lip prominence',        radio('plan-lip-prom'));
      R('Facial symmetry goal',  radio('plan-sym'));
      R('Smile line',            radio('plan-smile'));
      R('Referrals',             get('plan-referral'));
      R('Plan details',          get('plan-details'));

      S('Financial Plan');
      R('Total cost',    get('plan-cost-total')?'SAR '+get('plan-cost-total'):'');
      R('First payment', get('plan-cost-first')?'SAR '+get('plan-cost-first'):'');
      R('Monthly payment',get('plan-cost-monthly')?'SAR '+get('plan-cost-monthly'):'');
      R('Payment notes', get('plan-cost-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'bond': {
      S('Bond-Up Visit');
      R('Patient',   get('bond-name'));
      R('Visit #',   get('bond-visit-no'));
      R('Date',      get('bond-date'));
      R('Clinician', get('bond-clinician'));

      const bondType = document.querySelector('[name="bond-type"]:checked')?.value||'';
      if(bondType==='fixed'){
        S('Fixed Appliance Bonding');
        const sumTxt = document.getElementById('bond-fixed-summary')?.textContent||'';
        if(sumTxt) RB(sumTxt);
        R('Upper archwire', getWireText('bond-wire-selector','upper'));
        R('Lower archwire', getWireText('bond-wire-selector','lower'));
        const ax=[];
        if(isChk('bond-aux-spring'))ax.push('Open coil spring');
        if(isChk('bond-aux-chain'))ax.push('Elastic chain');
        if(isChk('bond-aux-bite-ramp'))ax.push('Bite ramps');
        if(isChk('bond-aux-lace'))ax.push('Lacebacks');
        if(isChk('bond-aux-piggyback'))ax.push('Piggyback wire');
        if(ax.length) R('Auxiliaries', ax.join(', '));
        R('Bracket notes', get('bond-bracket-notes'));
      } else if(bondType==='aligner'){
        S('Aligner Start Session');
        R('Total aligners',  get('bond-total-aligners'));
        R('Aligners given',  get('bond-aligners-given'));
        R('Wear protocol',   radio('bond-aligner-wear'));
        R('Attachments',     get('bond-attachments'));
        R('Buttons',         get('bond-buttons'));
        R('IPR',             radio('bond-ipr'));
        iprSummaryRows('bond').forEach(([l, v]) => R(l, v));
        R('IPR details',     get('bond-ipr-notes'));
      }

      S('Elastics & Instructions');
      if(radio('bond-elastic-config')==='asymmetric'){
        R('Elastics — Right', [radio('bond-elastic-r'),radio('bond-el-size-r'),radio('bond-el-force-r')].filter(Boolean).join(' — '));
        R('Elastics — Left',  [radio('bond-elastic-l'),radio('bond-el-size-l'),radio('bond-el-force-l')].filter(Boolean).join(' — '));
      } else {
        R('Elastics', elasticText('bond-elastic','bond-el-size','bond-el-force'));
      }
      R('Elastic notes', get('bond-elastic-notes'));
      if(isChk('bond-elastic-inst')) R('Elastic instructions','Proper use and timing instructed to the patient');
      R('Oral hygiene',  radio('bond-oh'));
      const inst=[];
      if(isChk('bond-inst-appliance'))inst.push('Appliance instructions');
      if(isChk('bond-inst-elastic'))  inst.push('Elastic use');
      if(isChk('bond-inst-aligner'))  inst.push('Aligner instructions');
      if(isChk('bond-inst-diet'))     inst.push('Dietary restrictions');
      if(inst.length) R('Instructions given', inst.join(', '));
      R('Next visit',  get('bond-nv'));
      R('Referral',    get('bond-referral'));
      if(isChk('bond-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes',       get('bond-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'fu-fixed': {
      S('Fixed Follow-Up Visit');
      R('Patient',   get('fuf-name'));
      R('Visit #',   get('fuf-visit-no'));
      R('Date',      get('fuf-date'));
      R('Clinician', get('fuf-clinician'));

      // Bond / Rebond
      const rbList = rebondActions.filter(a=>isChk(a));
      if(rbList.length){
        S('Bond / Re-bond / Replace');
        rbList.forEach(a => {
          const teeth=[...rebondChartSets[a]].sort((x,y)=>x-y).map(n=>toothLabel(n)).join(', ');
          RB(teeth ? `${rebondLabels[a]} on ${teeth}` : rebondLabels[a]);
        });
        R('Reason for failure', radio('fuf-rebond-reason'));
        R('Notes',              get('fuf-rebond-notes'));
      }

      S('Archwires');
      // Upper
      const upperLines=[];
      const uw=getWireText('fuf-wire-selector','upper');
      if(uw) upperLines.push('Archwire: '+uw);
      if(isChk('fuf-aux-wire-upper-en')){const auw=getWireText('fuf-aux-wire-upper','upper');if(auw)upperLines.push('Auxiliary: '+auw);}
      if(get('fuf-wire-notes-upper')) upperLines.push('Notes: '+get('fuf-wire-notes-upper'));
      const ligU=[];
      const rU=radio('fuf-lig-upper'); if(rU) ligU.push(rU);
      if(isChk('fuf-lig-upper-short')){const t=[...ligSelectedTeeth.upper.short].sort((a,b)=>a-b).map(n=>toothLabel(n)).join(', ');ligU.push('Short ligature'+(t?' on '+t:''));}
      if(isChk('fuf-lig-upper-fig8')) {const t=[...ligSelectedTeeth.upper.fig8].sort((a,b)=>a-b).map(n=>toothLabel(n)).join(', ');ligU.push('Figure of 8'+(t?' on '+t:''));}
      if(ligU.length) upperLines.push('Ligature: '+ligU.join(', '));
      if(upperLines.length) R('Upper', upperLines.join(' · '));

      // Lower
      const lowerLines=[];
      const lw=getWireText('fuf-wire-selector','lower');
      if(lw) lowerLines.push('Archwire: '+lw);
      if(isChk('fuf-aux-wire-lower-en')){const alw=getWireText('fuf-aux-wire-lower','lower');if(alw)lowerLines.push('Auxiliary: '+alw);}
      if(get('fuf-wire-notes-lower')) lowerLines.push('Notes: '+get('fuf-wire-notes-lower'));
      const ligL=[];
      const rL=radio('fuf-lig-lower'); if(rL) ligL.push(rL);
      if(isChk('fuf-lig-lower-short')){const t=[...ligSelectedTeeth.lower.short].sort((a,b)=>a-b).map(n=>toothLabel(n)).join(', ');ligL.push('Short ligature'+(t?' on '+t:''));}
      if(isChk('fuf-lig-lower-fig8')) {const t=[...ligSelectedTeeth.lower.fig8].sort((a,b)=>a-b).map(n=>toothLabel(n)).join(', ');ligL.push('Figure of 8'+(t?' on '+t:''));}
      if(ligL.length) lowerLines.push('Ligature: '+ligL.join(', '));
      if(lowerLines.length) R('Lower', lowerLines.join(' · '));

      S('Active Mechanics');
      R('Treatment stage', radio('fuf-stage'));
      const ax2=[];
      if(isChk('fuf-aux-chain'))     ax2.push('Elastic chain');
      if(isChk('fuf-aux-spring'))    ax2.push('Open coil spring');
      if(isChk('fuf-aux-tad'))       ax2.push('TAD force');
      if(isChk('fuf-aux-powerarm'))  ax2.push('Power arm');
      if(isChk('fuf-aux-tpa'))       ax2.push('TPA/Nance');
      if(isChk('fuf-aux-bite-plate'))ax2.push('Bite plate');
      if(ax2.length) R('Auxiliaries', ax2.join(', '));
      if(radio('fuf-elastic-config')==='asymmetric'){
        R('Elastics — Right', [radio('fuf-elastic-r'),radio('fuf-el-size-r'),radio('fuf-el-force-r')].filter(Boolean).join(' — '));
        R('Elastics — Left',  [radio('fuf-elastic-l'),radio('fuf-el-size-l'),radio('fuf-el-force-l')].filter(Boolean).join(' — '));
      } else {
        R('Elastics', elasticText('fuf-elastic','fuf-el-size','fuf-el-force'));
      }
      R('Elastic notes', get('fuf-elastic-notes'));
      if(isChk('fuf-elastic-inst')) R('Elastic instructions','Proper use and timing instructed to the patient');
      R('Mechanics notes', get('fuf-mech-notes'));

      if (radio('fuf-ipr')) {
        S('IPR — Interproximal Reduction');
        R('IPR', radio('fuf-ipr'));
        iprSummaryRows('fuf').forEach(([l, v]) => R(l, v));
        const iprM = [];
        if (isChk('fuf-ipr-strips')) iprM.push('Strips');
        if (isChk('fuf-ipr-disc'))   iprM.push('Disc');
        if (isChk('fuf-ipr-bur'))    iprM.push('Bur');
        if (iprM.length) R('IPR method', iprM.join(', '));
        R('IPR notes', get('fuf-ipr-notes'));
      }

      S('Progress Assessment');
      R('Alignment progress', radio('fuf-align-prog'));
      R('Patient compliance', radio('fuf-compliance'));
      R('Oral hygiene',       radio('fuf-oh'));
      if(isChk('fuf-has-tad') && fuTadState['fuf'].length){
        S('TAD / Mini-screw Status');
        fuTadSummaryLines('fuf').forEach(line => RB(line));
      }

      S('Visit Completion');
      R('Next visit', get('fuf-nv'));
      R('Referral',   get('fuf-referral'));
      if(isChk('fuf-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes',      get('fuf-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'fu-aligner': {
      S('Aligner Follow-Up Visit');
      R('Patient',   get('fua-name'));
      R('Visit #',   get('fua-visit-no'));
      R('Date',      get('fua-date'));
      R('Clinician', get('fua-clinician'));

      S('Aligner Progress');
      const cur=get('fua-current-aligner'), tot=get('fua-total-aligners');
      if(cur||tot) R('Current aligner', `#${cur} of ${tot}`);
      if(cur&&tot){ const pct=Math.min(100,Math.round((parseInt(cur)||0)/(parseInt(tot)||1)*100)); R('Progress', pct+'% complete'); }
      R('Aligners given',   get('fua-given'));
      R('Tracking',         radio('fua-tracking'));
      R('Non-tracking teeth',get('fua-nontrack'));

      S('Procedures This Visit');
      R('IPR',        radio('fua-ipr'));
      iprSummaryRows('fua').forEach(([l, v]) => R(l, v));
      R('IPR details',get('fua-ipr-detail'));
      const att=[];
      if(isChk('fua-att-add'))    att.push('Added');
      if(isChk('fua-att-remove')) att.push('Removed');
      if(isChk('fua-att-replace'))att.push('Replaced');
      if(isChk('fua-att-none'))   att.push('No change');
      if(att.length) R('Attachments', att.join(', '));
      R('Attachment details', get('fua-att-notes'));
      const btn2=[];
      if(isChk('fua-btn-add'))    btn2.push('Added');
      if(isChk('fua-btn-remove')) btn2.push('Removed');
      if(isChk('fua-btn-none'))   btn2.push('No change');
      if(btn2.length) R('Buttons', btn2.join(', '));
      R('Button details', get('fua-btn-notes'));
      if(radio('fua-elastic-config')==='asymmetric'){
        R('Elastics — Right',[radio('fua-elastic-r'),radio('fua-el-size-r'),radio('fua-el-force-r')].filter(Boolean).join(' — '));
        R('Elastics — Left', [radio('fua-elastic-l'),radio('fua-el-size-l'),radio('fua-el-force-l')].filter(Boolean).join(' — '));
      } else {
        R('Elastics', elasticText('fua-elastic','fua-el-size','fua-el-force'));
      }
      R('Elastic notes', get('fua-elastic-notes'));
      if(isChk('fua-elastic-inst')) R('Elastic instructions','Proper use and timing instructed to the patient');

      S('Visit Completion');
      R('Oral hygiene',      radio('fua-oh'));
      R('Wear compliance',   radio('fua-wear-comply'));
      if(isChk('fua-has-tad') && fuTadState['fua'].length){
        S('TAD / Mini-screw Status');
        fuTadSummaryLines('fua').forEach(line => RB(line));
      }
      R('Next visit', get('fua-nv'));
      R('Referral',   get('fua-referral'));
      if(isChk('fua-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes',      get('fua-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'fu-gmd': {
      S('Growth Modification Device Follow-Up');
      R('Patient',   get('fug-name'));
      R('Visit #',   get('fug-visit-no'));
      R('Date',      get('fug-date'));
      R('Clinician', get('fug-clinician'));
      R('Appliance', document.querySelector('[name="fug-appliance-reminder"]:checked')?.value||'');

      S('Progress Assessment');
      R('Compliance',      radio('fug-compliance'));
      R('Reported wear',   get('fug-wear-hrs') ? get('fug-wear-hrs')+' hrs/day' : '');
      R('Patient comfort', radio('fug-comfort'));

      const ojN=get('fug-oj-now'), obN=get('fug-ob-now'), lfhN=get('fug-lfh-now');
      const baseOJ=get('gmd-base-oj'), baseOB=get('gmd-base-ob'), baseLFH=get('gmd-base-lfh');
      if(ojN)  R('OJ now', ojN+' mm'+(baseOJ?' (was '+baseOJ+' mm → change: '+parseFloat((baseOJ-ojN).toFixed(1))+' mm)':''));
      if(obN)  R('OB now', obN+' mm'+(baseOB?' (was '+baseOB+' mm → change: '+parseFloat((baseOB-obN).toFixed(1))+' mm)':''));
      if(lfhN) R('LFH now', lfhN+' mm'+(baseLFH?' (change: '+parseFloat((lfhN-baseLFH).toFixed(1))+' mm)':''));
      R('Molar R', radio('fug-molar-r')); R('Molar L', radio('fug-molar-l'));
      R('Canine R', radio('fug-canine-r')); R('Canine L', radio('fug-canine-l'));
      R('Skeletal response',  radio('fug-skeletal-resp'));
      R('Soft tissue',        radio('fug-soft-tissue'));
      R('Overall progress',   radio('fug-overall'));

      const adjs=[];
      if(isChk('fug-adj-trim'))    adjs.push('Trim bite block');
      if(isChk('fug-adj-activate'))adjs.push('Activate expansion screw');
      if(isChk('fug-adj-advance')) adjs.push('Advance rod');
      if(isChk('fug-adj-new-bite'))adjs.push('New bite registration');
      if(isChk('fug-adj-repair'))  adjs.push('Repair appliance');
      if(isChk('fug-adj-polish'))  adjs.push('Polish / Smooth');
      if(isChk('fug-adj-hg-force'))adjs.push('Adjust HG force');
      if(isChk('fug-adj-replace')) adjs.push('Replace broken component');
      if(isChk('fug-adj-none'))    adjs.push('No adjustment');
      if(adjs.length) R('Adjustments', adjs.join(', '));
      R('Adjustment details', get('fug-adj-notes'));
      R('Oral hygiene',       radio('fug-oh'));

      S('Transition Decision');
      R('Decision', radio('fug-decision'));
      const objs=[];
      if(isChk('fug-obj-oj'))      objs.push('OJ corrected');
      if(isChk('fug-obj-molar'))   objs.push('Molar Class I');
      if(isChk('fug-obj-canine'))  objs.push('Canine Class I');
      if(isChk('fug-obj-skeletal'))objs.push('Skeletal improvement');
      if(isChk('fug-obj-soft'))    objs.push('Soft tissue improvement');
      if(isChk('fug-obj-vert'))    objs.push('Vertical control');
      if(objs.length) R('Objectives achieved', objs.join(', '));
      R('Phase I duration', get('fug-phase-duration'));
      R('Phase II start',   radio('fug-phase2-start'));
      const ret=[];
      if(isChk('fug-ret-same'))  ret.push('Continue as retainer');
      if(isChk('fug-ret-vfr'))   ret.push('VFR / Essix');
      if(isChk('fug-ret-hawley'))ret.push('Hawley');
      if(isChk('fug-ret-none'))  ret.push('None');
      if(ret.length) R('Interim retention', ret.join(', '));
      R('Next visit', get('fug-nv'));
      R('Referral',   get('fug-referral'));
      if(isChk('fug-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes',      get('fug-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'emergency': {
      S('Emergency Visit');
      R('Patient',    get('em-name'));
      R('Pain level', get('em-pain')?get('em-pain')+'/10':'');
      R('Date',       get('em-date'));
      R('Clinician',  get('em-clinician'));

      S('Chief Complaint');
      const emTypes=[...activeEmPills].map(val=>{
        const chartKey=val.replace(/[^a-z0-9]/gi,'-').toLowerCase();
        const teethSet=emChartSets[val];
        const teeth=teethSet?[...teethSet].sort((a,b)=>a-b).map(n=>toothLabel(n)).join(', '):'';
        return teeth?`${val} (${teeth})`:val;
      }).join('; ');
      R('Emergency type',      emTypes);
      R('Tooth / Location',    get('em-tooth'));
      R('Duration of problem', radio('em-duration'));

      S('Treatment Performed');
      const tx=[];
      if(isChk('em-tx-rebond-bracket'))  tx.push('Re-bond bracket');
      if(isChk('em-tx-rebond-tube'))     tx.push('Re-bond molar tube');
      if(isChk('em-tx-rebond-retainer')) tx.push('Re-bond retainer');
      if(isChk('em-tx-cut-wire'))        tx.push('Cut/trim excess wire');
      if(isChk('em-tx-replace-wire'))    tx.push('Replace archwire');
      if(isChk('em-tx-remove-appliance'))tx.push('Remove loose appliance');
      if(isChk('em-tx-wax'))             tx.push('Place wax');
      if(isChk('em-tx-rebond-chain'))    tx.push('Replace elastic chain');
      if(isChk('em-tx-new-aligner'))     tx.push('Issue replacement aligner');
      if(isChk('em-tx-analgesia'))       tx.push('Analgesia advised');
      if(tx.length) R('Actions taken', tx.join(', '));
      const ew=getWireText('em-wire-selector','upper')||getWireText('em-wire-selector','lower');
      if(ew) R('Replacement wire', ew+' — '+(radio('em-wire-arch')||''));
      R('Description', get('em-tx-desc'));

      S('Completion & Follow-Up');
      const inst2=[];
      if(isChk('em-inst-wax'))       inst2.push('Wax use');
      if(isChk('em-inst-diet'))      inst2.push('Soft diet');
      if(isChk('em-inst-analgesic')) inst2.push('OTC analgesic');
      if(isChk('em-inst-callback'))  inst2.push('Call if worsens');
      if(inst2.length) R('Instructions given', inst2.join(', '));
      R('Follow-up plan', radio('em-return'));
      if(isChk('em-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes',    get('em-notes'));
      R('Referral', get('em-referral'));
      break;
    }

    // ══════════════════════════════════════
    case 'debond': {
      S('Debond & Retainer Visit');
      R('Patient',                 get('db-name'));
      R('Total treatment duration',get('db-duration'));
      R('Date',                    get('db-date'));
      R('Clinician',               get('db-clinician'));

      S('Debonding Procedure');
      const rem=[];
      if(isChk('db-remove-full'))    rem.push('Upper and lower fixed appliance de-bonded');
      if(isChk('db-remove-upper'))   rem.push('Upper fixed appliance de-bonded');
      if(isChk('db-remove-lower'))   rem.push('Lower fixed appliance de-bonded');
      if(isChk('db-remove-aligner')) rem.push('Final aligner — clear aligner treatment complete');
      rem.forEach(r=>RB(r));
      const cm=[];
      if(isChk('db-bur-round'))  cm.push('Large round low-speed bur');
      if(isChk('db-bur-fg'))     cm.push('FG bur');
      if(isChk('db-polishing'))  cm.push('Polishing discs/pumice');
      if(isChk('db-scaler'))     cm.push('Ultrasonic scaler');
      if(cm.length) R('Composite removal', cm.join(', '));
      R('Enamel condition', radio('db-enamel'));
      const imp=[];
      if(isChk('db-imp-alginate'))imp.push('Upper & lower alginate impressions');
      if(isChk('db-imp-scan'))   imp.push('Intraoral scan');
      if(isChk('db-imp-upper'))  imp.push('Upper impression');
      if(isChk('db-imp-lower'))  imp.push('Lower impression');
      if(imp.length) R('Impressions taken', imp.join(', ')+(get('db-imp-purpose')?' — '+get('db-imp-purpose'):''));

      S('Retainers');
      R('Fixed retainer — Upper',  radio('db-fr-upper'));
      R('Fixed retainer — Lower',  radio('db-fr-lower'));
      const rr=[];
      if(isChk('db-rr-vfr'))    rr.push('Vacuum-formed (VFR)');
      if(isChk('db-rr-hawley')) rr.push('Hawley');
      if(isChk('db-rr-spring')) rr.push('Spring retainer');
      if(isChk('db-rr-none'))   rr.push('None at this visit');
      if(rr.length) R('Removable retainer', rr.join(', '));
      R('Removable retainer arch', radio('db-rr-arch'));
      R('Wear protocol',           radio('db-rr-wear'));
      R('Retainer notes',          get('db-retainer-notes'));

      S('Outcome & Discharge');
      R('Treatment objectives', radio('db-outcome'));
      R('Oral hygiene',         radio('db-oh'));
      const di=[];
      if(isChk('db-inst-retainer')) di.push('Retainer wear instructions');
      if(isChk('db-inst-hygiene'))  di.push('Oral hygiene');
      if(isChk('db-inst-emergency'))di.push('Emergency contacts');
      if(isChk('db-inst-review'))   di.push('Annual retention review');
      if(di.length) R('Instructions given', di.join(', '));
      R('Next visit', get('db-nv'));
      R('Referral',   get('db-referral'));
      if(isChk('db-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Treatment summary', get('db-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'referred': {
      S('Referred Patient Assessment');
      R('Patient',   get('ref-name'));
      R('Age',       get('ref-age') ? get('ref-age')+' years' : '');
      R('Clinician', get('ref-clinician'));
      R('Date',      get('ref-date'));

      S('Referral Details');
      R('Referring clinician', get('ref-referring-clinician'));
      R('Referring practice',  get('ref-referring-practice'));
      const reasons = [...document.querySelectorAll('[name="ref-reason"]:checked')].map(e=>e.value);
      R('Reason for referral', reasons.join(', '));
      R('Referral reason details', get('ref-reason-detail'));
      const recs=[];
      if(isChk('ref-rec-opg'))    recs.push('OPG');
      if(isChk('ref-rec-ceph'))   recs.push('Lateral cephalogram');
      if(isChk('ref-rec-photos')) recs.push('Clinical photographs');
      if(isChk('ref-rec-models')) recs.push('Study models / scans');
      if(isChk('ref-rec-plan'))   recs.push('Previous treatment plan');
      if(isChk('ref-rec-letter')) recs.push('Referral letter');
      if(isChk('ref-rec-consent'))recs.push('Previous consent forms');
      if(isChk('ref-rec-xrays')) recs.push('Periapical X-rays');
      if(isChk('ref-rec-none'))   recs.push('No records received');
      if(recs.length) R('Records received', recs.join(', '));
      R('Records quality',    radio('ref-rec-quality'));
      R('New records required', get('ref-new-records'));

      S('Previous Treatment History');
      R('Previous appliance',   radio('ref-prev-appliance'));
      R('Previous prescription', radio('ref-prev-rx'));
      R('Previous slot size',   radio('ref-prev-slot'));
      R('Duration of previous treatment', get('ref-prev-duration'));
      R('Approx. visits',       get('ref-prev-visits'));
      R('Assessment interval',  get('ref-prev-interval'));
      R('Stage at transfer',    radio('ref-prev-stage'));
      const prevExt = radio('ref-prev-ext');
      if (prevExt === 'Other') {
        const teeth = [...refExtChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
        R('Extractions performed', teeth.length ? 'Other — '+teeth.join(', ') : 'Other (no teeth selected)');
      } else {
        R('Extractions performed', prevExt + (get('ref-prev-ext-detail') ? ' — '+get('ref-prev-ext-detail') : ''));
      }
      const aux=[];
      if(isChk('ref-aux-tad'))        aux.push('TADs / mini-screws');
      if(isChk('ref-aux-elastics'))   aux.push('Elastics');
      if(isChk('ref-aux-hg'))         aux.push('Headgear');
      if(isChk('ref-aux-functional')) aux.push('Fixed functional');
      if(isChk('ref-aux-tpa'))        aux.push('TPA / Nance');
      if(isChk('ref-aux-none'))       aux.push('None documented');
      if(aux.length) R('Active auxiliaries at transfer', aux.join(', '));
      R('Auxiliary details', get('ref-aux-detail'));
      R('Previous compliance', radio('ref-prev-compliance'));
      R('Previous treatment summary', get('ref-prev-summary'));

      S('Clinical Assessment at Transfer');
      R('Appliance condition', radio('ref-appliance-cond'));
      R('Bracket integrity',   radio('ref-bracket-cond'));
      const rwU = getWireText('ref-wire-selector','upper');
      const rwL = getWireText('ref-wire-selector','lower');
      if(rwU) R('Archwire — Upper', rwU);
      if(rwL) R('Archwire — Lower', rwL);
      R('Wire appropriateness', radio('ref-wire-appropriate'));
      const ojV=get('ref-oj-val'), ojS=radio('ref-oj-status');
      R('Overjet at transfer',  [ojS, ojV?ojV+' mm':''].filter(Boolean).join(' — '));
      const obV=get('ref-ob-val'), obS=radio('ref-ob-status');
      R('Overbite at transfer', [obS, obV?obV+' mm':''].filter(Boolean).join(' — '));
      const bR=radio('ref-buccal-r'), bL=radio('ref-buccal-l');
      if(bR||bL) R('Buccal relation', `Right: ${bR||'—'}   |   Left: ${bL||'—'}`);
      R('Upper midline', radio('ref-upper-mid'));
      R('Lower midline', radio('ref-lower-mid'));
      R('White spot lesions', radio('ref-wsl'));
      R('Periodontal status', radio('ref-perio'));
      R('Root resorption',    radio('ref-root-resorption'));
      R('Root parallelism',   radio('ref-root-parallel'));
      R('Clinical notes',     get('ref-clinical-notes'));

      S('Treatment Progress Audit');
      R('Original objectives', get('ref-orig-objectives'));
      const objs=[];
      if(isChk('ref-obj-align'))     objs.push('Alignment completed');
      if(isChk('ref-obj-level'))     objs.push('Leveling completed');
      if(isChk('ref-obj-space'))     objs.push('Space closure completed');
      if(isChk('ref-obj-oj'))        objs.push('OJ correction completed');
      if(isChk('ref-obj-ob'))        objs.push('OB correction completed');
      if(isChk('ref-obj-midline'))   objs.push('Midline corrected');
      if(isChk('ref-obj-transverse'))objs.push('Transverse corrected');
      if(isChk('ref-obj-molar'))     objs.push('Molar Class I achieved');
      if(isChk('ref-obj-none'))      objs.push('None completed yet');
      if(objs.length) R('Objectives achieved so far', objs.join(', '));
      R('Estimated remaining time', radio('ref-remaining-time'));
      R('Complexity at transfer',   radio('ref-complexity'));

      S('Clinical Decision');
      R('Treatment decision', radio('ref-decision'));
      const mods=[];
      if(isChk('ref-mod-rebracket'))   mods.push('Change bracket prescription / re-bracket');
      if(isChk('ref-mod-reposition'))  mods.push('Bracket repositioning');
      if(isChk('ref-mod-extract'))     mods.push('Extract teeth not previously extracted');
      if(isChk('ref-mod-tad'))         mods.push('Add TAD / mini-screw anchorage');
      if(isChk('ref-mod-retention'))   mods.push('Modify retention plan');
      if(isChk('ref-mod-objectives'))  mods.push('Alter finishing objectives (compromise)');
      if(isChk('ref-mod-perio'))       mods.push('Perio treatment required');
      if(isChk('ref-mod-restorative')) mods.push('Restorative work required');
      if(mods.length) R('Modifications required', mods.join(', '));
      R('Modification details', get('ref-mod-detail'));
      R('Consent status',       radio('ref-consent'));
      R('Financial arrangement', radio('ref-financial'));
      R('Agreed fee', get('ref-fee') ? 'SAR '+get('ref-fee') : '');

      S('Communication & Documentation');
      R('Communication with referring clinician', radio('ref-comm'));
      R('Patient / parent concerns', get('ref-patient-concerns'));
      R('Plan moving forward',        get('ref-plan-forward'));
      R('Next visit purpose',         get('ref-next-visit'));
      if(isChk('ref-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Additional notes', get('ref-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'referral': {
      // ── جمع البيانات الخام ────────────────────────────────────────
      const rflPatient    = get('rfl-name')            || '';
      const rflAge        = get('rfl-age')             || '';
      const rflSex        = radio('rfl-sex')           || '';
      const rflClinician  = get('rfl-clinician')       || '';
      const rflDateVal    = get('rfl-date')            || '';
      const rflDateStr    = rflDateVal
        ? new Date(rflDateVal + 'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'})
        : new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'});
      const rflSpecialty  = radio('rfl-specialty')     || '';
      const rflOtherSpec  = get('rfl-specialty-other') || '';
      const rflUrgency    = radio('rfl-urgency')       || '';
      const rflUrgReason  = get('rfl-urgency-reason')  || '';
      const rflDestClin   = get('rfl-dest-clinician')  || '';
      const rflDestClinic = get('rfl-dest-clinic')     || '';
      const rflDiagnosis  = get('rfl-diagnosis')       || '';
      const rflStage      = radio('rfl-ortho-stage')   || '';
      const rflMedHx      = get('rfl-medical-hx')      || '';
      const rflMeds       = get('rfl-medications')     || '';
      const rflAllergies  = get('rfl-allergies')       || 'NKDA';
      const rflPrevDental = get('rfl-prev-dental')     || '';
      const rflReq        = get('rfl-specific-request')|| '';
      const rflFollowup   = radio('rfl-followup')      || '';
      const rflTiming     = radio('rfl-timing')        || '';
      const rflOutcome    = get('rfl-expected-outcome')|| '';
      const rflNotes      = get('rfl-notes')           || '';

      const rflProcs = [];
      if(isChk('rfl-proc-ext-simple'))        rflProcs.push('simple extraction');
      if(isChk('rfl-proc-ext-surgical'))      rflProcs.push('surgical extraction');
      if(isChk('rfl-proc-exposure'))          rflProcs.push('surgical exposure of impacted tooth');
      if(isChk('rfl-proc-uprighting'))        rflProcs.push('surgical uprighting');
      if(isChk('rfl-proc-frenectomy-labial')) rflProcs.push('labial frenectomy');
      if(isChk('rfl-proc-frenectomy-lingual'))rflProcs.push('lingual frenectomy (tongue tie release)');
      if(isChk('rfl-proc-gingivectomy'))      rflProcs.push('gingivectomy / gingival recontouring');
      if(isChk('rfl-proc-crown-lengthening')) rflProcs.push('crown lengthening');
      if(isChk('rfl-proc-bone-graft'))        rflProcs.push('bone grafting / ridge augmentation');
      if(isChk('rfl-proc-perio-nonsurg'))     rflProcs.push('non-surgical periodontal treatment');
      if(isChk('rfl-proc-perio-surg'))        rflProcs.push('periodontal surgery');
      if(isChk('rfl-proc-caries'))            rflProcs.push('caries management and restoration');
      if(isChk('rfl-proc-rct'))               rflProcs.push('root canal treatment');
      if(isChk('rfl-proc-bleaching'))         rflProcs.push('tooth bleaching / whitening');
      if(isChk('rfl-proc-prosthetic'))        rflProcs.push('crown / bridge / veneer');
      if(isChk('rfl-proc-implant-place'))     rflProcs.push('implant placement');
      if(isChk('rfl-proc-implant-restore'))   rflProcs.push('implant crown / restoration');
      if(isChk('rfl-proc-biopsy'))            rflProcs.push('biopsy and lesion assessment');
      if(isChk('rfl-proc-tmj'))               rflProcs.push('TMJ assessment and management');
      if(isChk('rfl-proc-cbct'))              rflProcs.push('CBCT / advanced radiographic assessment');
      if(isChk('rfl-proc-sleep'))             rflProcs.push('sleep apnoea assessment');
      if(isChk('rfl-proc-other') && get('rfl-proc-other-detail')) rflProcs.push(get('rfl-proc-other-detail'));

      const rflTeeth = [...rflChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));

      const rflXrays = [];
      if(isChk('rfl-xray-opg'))  rflXrays.push('OPG');
      if(isChk('rfl-xray-pa'))   rflXrays.push('periapical radiograph');
      if(isChk('rfl-xray-cbct')) rflXrays.push('CBCT');
      if(isChk('rfl-xray-ceph')) rflXrays.push('lateral cephalogram');
      if(isChk('rfl-xray-bw'))   rflXrays.push('bitewing radiographs');
      const rflRecs = [];
      if(isChk('rfl-rec-photos'))  rflRecs.push('clinical photographs');
      if(isChk('rfl-rec-models'))  rflRecs.push('study models / digital scans');
      if(isChk('rfl-rec-letter'))  rflRecs.push('previous referral letters');
      if(isChk('rfl-rec-consent')) rflRecs.push('consent form');

      // ── بناء نص الرسالة السردية ──────────────────────────────────
      const rflSpecialtyStr = rflSpecialty === 'Other' ? (rflOtherSpec||'Specialist') : (rflSpecialty||'Specialist');
      const rflSalutation   = rflDestClin
        ? 'Dear Dr. ' + rflDestClin.replace(/^Dr\.?\s*/i,'') + ','
        : 'Dear Colleague,';
      const rflPatDesc = [
        rflPatient || '___________',
        rflAge     ? 'a ' + rflAge + '-year-old' : '',
        rflSex     ? rflSex.toLowerCase() : '',
      ].filter(Boolean).join(', ');
      const rflUnderCare = (rflStage && rflStage !== 'Not under orthodontic treatment')
        ? ' who is currently under our care for orthodontic treatment (' + rflStage + ')'
        : '';
      const rflProcStr  = rflProcs.length ? rflProcs.join('; ') : 'assessment and management';
      const rflTeethStr = rflTeeth.length ? ' — teeth: ' + rflTeeth.join(', ') : '';
      const rflDestStr  = (rflDestClin ? 'Dr. ' + rflDestClin.replace(/^Dr\.?\s*/i,'') : 'Colleague')
                        + (rflDestClinic ? ' — ' + rflDestClinic : '');

      const rflLines = [
        rflSalutation, '',
        'Thank you for seeing ' + rflPatDesc + rflUnderCare
          + '. We would be grateful if you could undertake the following: '
          + rflProcStr + rflTeethStr + '.',
      ];
      if(rflDiagnosis)     rflLines.push('', 'Clinical findings / Diagnosis: ' + rflDiagnosis);
      if(rflMedHx)         rflLines.push('', 'Relevant medical history: '       + rflMedHx);
      if(rflMeds)          rflLines.push('Current medications: '                + rflMeds);
      rflLines.push('Allergies: ' + rflAllergies);
      if(rflPrevDental)    rflLines.push('Relevant previous dental treatment: ' + rflPrevDental);
      if(rflXrays.length)  rflLines.push('', 'Radiographs enclosed / available: ' + rflXrays.join(', ') + '.');
      if(rflRecs.length)   rflLines.push('Enclosed records: ' + rflRecs.join(', ') + '.');
      if(rflTiming)        rflLines.push('', 'Timing: This procedure is required ' + rflTiming.toLowerCase() + '.');
      if(rflReq)           rflLines.push('', 'Specific instructions: ' + rflReq);
      if(rflFollowup)      rflLines.push('Following the procedure, we would ask that you ' + rflFollowup.toLowerCase() + '.');
      if(rflOutcome)       rflLines.push('', 'Expected outcome: ' + rflOutcome);
      if(rflNotes)         rflLines.push('', 'Additional notes: ' + rflNotes);
      rflLines.push(
        '', 'Please do not hesitate to contact us should you require any further information. We look forward to your report.',
        '', 'Yours sincerely,',
        '', '',
        '___________________________',
        rflClinician || '___________',
        'Orthodontist'
      );

      // ── إخراج بـ S() و R() ───────────────────────────────────────
      S('Referral Letter');
      R('Date',      rflDateStr);
      R('From',      rflClinician);
      R('To',        rflDestStr);
      R('Specialty', rflSpecialtyStr);
      if(rflUrgency) R('Urgency', rflUrgency + (rflUrgReason ? ' \u2014 ' + rflUrgReason : ''));

      S('Re: Patient');
      R('Name', rflPatient);
      R('Age',  rflAge ? rflAge + ' years' : '');
      R('Sex',  rflSex);

      S('Letter');
      RA(rflLines.join('\n'));
      break;
    }

    case 'retention': {
      S('Retention Follow-Up Visit');
      R('Patient',          get('ret-name'));
      R('Retention visit #', get('ret-visit-no'));
      R('Clinician',        get('ret-clinician'));
      R('Date',             get('ret-date'));
      R('Time since debond', get('ret-time-since-debond'));

      S('Retention Phase & Protocol');
      R('Current phase', radio('ret-phase'));
      const proto=[];
      if(isChk('ret-proto-fixed-upper')) proto.push('Fixed retainer — Upper');
      if(isChk('ret-proto-fixed-lower')) proto.push('Fixed retainer — Lower');
      if(isChk('ret-proto-vfr'))         proto.push('VFR / Essix');
      if(isChk('ret-proto-hawley'))      proto.push('Hawley retainer');
      if(isChk('ret-proto-spring'))      proto.push('Spring retainer');
      if(proto.length) R('Protocol in place', proto.join(', '));

      S('Fixed Retainer Assessment');
      // Upper
      const frUI = radio('ret-fr-upper-integrity');
      const frUP = radio('ret-fr-upper-plaque');
      if(frUI) {
        const upperTeethSel = [...retChartSets.upper].sort((a,b)=>a-b).map(n=>toothLabel(n));
        const teethStr = upperTeethSel.length ? ` — teeth: ${upperTeethSel.join(', ')}` : '';
        R('Upper fixed retainer — integrity', frUI + teethStr);
      }
      R('Upper — plaque / calculus', frUP);
      // Lower
      const frLI = radio('ret-fr-lower-integrity');
      const frLP = radio('ret-fr-lower-plaque');
      if(frLI) {
        const lowerTeethSel = [...retChartSets.lower].sort((a,b)=>a-b).map(n=>toothLabel(n));
        const teethStr = lowerTeethSel.length ? ` — teeth: ${lowerTeethSel.join(', ')}` : '';
        R('Lower fixed retainer — integrity', frLI + teethStr);
      }
      R('Lower — plaque / calculus', frLP);
      // Actions
      const frActions=[];
      if(isChk('ret-action-rebond'))         frActions.push('Re-bond');
      if(isChk('ret-action-replace-same'))   frActions.push('Replace wire — same design');
      if(isChk('ret-action-replace-diff'))   frActions.push('Replace wire — different design');
      if(isChk('ret-action-sap'))            frActions.push('Scale & polish around retainer');
      if(isChk('ret-action-trim'))           frActions.push('Wire trimmed / adjusted');
      if(isChk('ret-action-none'))           frActions.push('No action required');
      if(isChk('ret-action-remove-patient')) frActions.push('Removed — patient request');
      if(isChk('ret-action-remove-perio'))   frActions.push('Removed — periodontal reasons');
      if(isChk('ret-action-remove-end'))     frActions.push('Removed — planned end of retention');
      if(frActions.length) R('Action taken on fixed retainer', frActions.join(', '));
      R('Wire type used',              radio('ret-wire-type'));
      R('Occlusal interference',       radio('ret-occlusal-interference'));
      R('Fixed retainer notes',        get('ret-fixed-notes'));

      S('Removable Retainer Assessment');
      R('Fit',                    radio('ret-removable-fit'));
      R('Condition',              radio('ret-removable-condition'));
      R('Wear compliance',        radio('ret-wear-compliance'));
      R('Compliance evidence',    radio('ret-compliance-evidence'));
      R('Action taken',           radio('ret-removable-action'));
      R('Removable retainer notes', get('ret-removable-notes'));

      S('Occlusal Stability Assessment');
      R('Upper arch alignment',   radio('ret-align-upper'));
      R('Lower arch alignment',   radio('ret-align-lower'));
      const ojV=get('ret-oj-val'), ojS=radio('ret-oj-status');
      R('Overjet',  [ojV?ojV+' mm':'', ojS].filter(Boolean).join(' — '));
      const obV=get('ret-ob-val'), obS=radio('ret-ob-status');
      R('Overbite', [obV?obV+' mm':'', obS].filter(Boolean).join(' — '));
      const bR=radio('ret-buccal-r'), bL=radio('ret-buccal-l');
      if(bR||bL) R('Buccal occlusion', `Right: ${bR||'—'}   |   Left: ${bL||'—'}`);
      R('Midline', radio('ret-midline'));
      const spVal=radio('ret-spaces'), spDet=get('ret-spaces-detail');
      R('Spaces', spVal?(spDet?`${spVal} — ${spDet}`:spVal):'');
      const risks=[];
      if(isChk('ret-risk-3rd-molar'))    risks.push('Third molar eruption pressure');
      if(isChk('ret-risk-growth'))        risks.push('Continued mandibular growth');
      if(isChk('ret-risk-perio'))         risks.push('Periodontal / bone loss');
      if(isChk('ret-risk-parafunction'))  risks.push('Parafunction');
      if(isChk('ret-risk-habit'))         risks.push('Tongue thrust / lip habit');
      if(isChk('ret-risk-compliance'))    risks.push('Poor retainer compliance');
      if(isChk('ret-risk-failure'))       risks.push('Retainer failure');
      if(isChk('ret-risk-none'))          risks.push('No risk factors identified');
      if(risks.length) R('Relapse risk factors', risks.join(', '));
      R('Overall relapse severity', radio('ret-relapse'));
      const wslVal=radio('ret-wsl');
      const wslTx=[];
      if(isChk('ret-wsl-fluoride')) wslTx.push('Fluoride varnish applied');
      if(isChk('ret-wsl-cppacp'))   wslTx.push('CPP-ACP prescribed');
      R('WSL status', [wslVal, ...wslTx].filter(Boolean).join('; '));

      S('Clinical Decision');
      R('Decision', radio('ret-decision'));
      R('Next visit interval', radio('ret-next-interval'));
      // Discharge criteria
      const dc=[];
      if(isChk('ret-dc-stable'))          dc.push('Occlusion stable ≥2 years');
      if(isChk('ret-dc-lifelong'))        dc.push('Lifelong wear discussed');
      if(isChk('ret-dc-fixed-ok'))        dc.push('Fixed retainer intact');
      if(isChk('ret-dc-removable-given')) dc.push('Removable provided as backup');
      if(isChk('ret-dc-signs'))           dc.push('Signs of relapse discussed');
      if(isChk('ret-dc-gp'))              dc.push('GDP notified');
      if(dc.length) R('Discharge criteria met', dc.join(', '));
      R('Referral', get('ret-referral'));

      S('Visit Completion');
      R('Oral hygiene', radio('ret-oh'));
      R('Patient concerns', get('ret-patient-concerns'));
      if(isChk('ret-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes', get('ret-notes'));
      break;
    }

    // ══════════════════════════════════════
    case 'tad': {
      if(tadActiveScrewIdx >= 0) tadCollectScrew(tadActiveScrewIdx);
      const purposeMap={anch:'Anchorage',intr:'Intrusion',dist:'Distalization',
        retr:'En-masse retraction',molar:'Molar uprighting',midline:'Midline correction',other:'Other'};

      S('TAD / Mini-screw Visit');
      R('Patient',       get('tad-name'));
      R('Visit #',       get('tad-visit-no'));
      R('Date',          get('tad-date'));
      R('Clinician',     get('tad-clinician'));
      if(tadScrews.length) R('Total screws', String(tadScrews.length));

      tadScrews.forEach((sc, i) => {
        S(sc.label+(tadScrews.length>1?' ('+(i+1)+' of '+tadScrews.length+')':''));
        R('Jaw', sc.jaw);
        if(sc.jaw==='Maxilla'){
          R('Site', sc.maxSite);
          if(sc.maxTeeth&&sc.maxTeeth.length) R('Between teeth', sc.maxTeeth.map(n=>toothLabel(n)).join(' & '));
          R('Side',           sc.maxSide||sc.izcSide||'');
          R('IZC vertical',   sc.izcVert);
          R('Palatal position',sc.palatalAP);
        } else {
          R('Site',  sc.mandSite);
          if(sc.mandTeeth&&sc.mandTeeth.length) R('Between teeth', sc.mandTeeth.map(n=>toothLabel(n)).join(' & '));
          R('Side',  sc.mandSide||sc.mandOtherSide||'');
        }
        R('Site notes', sc.siteNotes);
        R('Screw specifications', [sc.diameter,sc.length,sc.head,sc.brand].filter(Boolean).join(' · '));
        if(sc.purposes&&sc.purposes.length) R('Purpose', sc.purposes.map(k=>purposeMap[k]||k).join(', '));
        R('Anaesthesia',        sc.anaes);
        R('Pilot hole',         sc.pilot);
        R('Insertion torque',   sc.torque);
        R('Primary stability',  sc.stability);
        R('Insertion angle',    sc.angle);
        R('Post-insertion X-ray',sc.xray);
        R('Procedure notes',    sc.procNotes);
        R('Loading timing',     sc.loadingTime);
        if(sc.loadingTime && sc.loadingTime!=='Not loaded yet — passive only'){
          R('Force type',       sc.forceType);
          R('Force magnitude',  sc.forceMag);
          R('Force direction',  sc.forceDir);
        }
        R('Loading notes', sc.loadingNotes);
      });

      S('Session Follow-Up');
      R('Next visit', get('tad-nv'));
      R('Referral',   get('tad-referral'));
      if(isChk('tad-aseptic')) RA('Aseptic technique and appropriate PPE were maintained and observed throughout the entire procedure. Confirmed by Clinician.');
      R('Notes',      get('tad-notes'));
      break;
    }
  }

  return sections.filter(s => s.rows.length > 0);
}

// ── Render sections as plain text (for clipboard) ──────────────────────
function renderAsText(sections) {
  const lines = [];
  sections.forEach(sec => {
    lines.push('\n' + sec.title);
    sec.rows.forEach(r => {
      if(r.aseptic) lines.push('  🛡️ ' + r.value);
      else if(r.bold) lines.push('  · ' + r.value);
      else lines.push('  · ' + r.label + ': ' + r.value);
    });
  });
  return lines.join('\n').trim();
}

// ── Render sections as print HTML ─────────────────────────────────────
function pe(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}



function getCurrentSummary() {
  const sections = collectFormData(currentTab);
  return renderAsText(sections);
}


// ── Toast ──────────────────────────────────────────────────────────────
function showToast(msg, type='success') {
  const t = document.getElementById('toast');
  t.textContent=msg; t.className='toast '+type;
  setTimeout(()=>t.classList.add('show'),10);
  setTimeout(()=>t.classList.remove('show'),2800);
}

// ── Copy ───────────────────────────────────────────────────────────────
async function copyCurrentSummary() {
  const text = getCurrentSummary();
  if(!text||text.length<10){ showToast('⚠️ Nothing to copy yet','error'); return; }
  try {
    await navigator.clipboard.writeText(text);
    showToast('✅ Summary copied to clipboard!','success');
  } catch {
    const ta=document.createElement('textarea');
    ta.value=text; ta.style.cssText='position:fixed;top:0;left:0;opacity:0;';
    document.body.appendChild(ta); ta.focus(); ta.select();
    try{ document.execCommand('copy'); showToast('✅ Summary copied!','success'); }
    catch{ showToast('❌ Could not copy','error'); }
    document.body.removeChild(ta);
  }
}

// ── Professional Print ─────────────────────────────────────────────────
const TAB_LABELS = {
  'exam':       'Clinical Examination',
  'plan':       'Treatment Plan',
  'bond':       'Bond-Up Visit',
  'fu-fixed':   'Fixed Follow-Up',
  'fu-aligner': 'Aligner Follow-Up',
  'fu-gmd':     'GMD Follow-Up',
  'emergency':  'Emergency Visit',
  'debond':     'Debond & Retainer',
  'tad':        'TAD / Mini-screw',
  'referred':   'Referred Patient Assessment',
  'retention':  'Retention Follow-Up',
  'referral':   'Interdisciplinary Referral',
};


function buildPrintSections() {
  return collectFormData(currentTab);
}


function buildPrintHTML() {
  const sections = buildPrintSections();
  if (!sections || !sections.length) return null;

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
  const timeStr = now.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' });
  const visitLabel = TAB_LABELS[currentTab] || currentTab;
  const notationLabel = NOTATION === 'Universal' ? 'Universal (ADA)' : NOTATION;
  const clinicEl = document.getElementById('clinic-name-display');
  const clinicName = (clinicEl && clinicEl.textContent !== 'Orthodontic Clinical Records')
    ? clinicEl.textContent : 'EasyOrtho';

  let sectionsHTML = sections.map(sec => {
    const rowsHTML = sec.rows.map(r => {
      if (r.aseptic) {
        return `<div class="print-aseptic">🛡️ <span>${pe(r.value)}</span></div>`;
      }
      if (r.bold) {
        return `<div class="print-row"><span class="print-label"></span><span class="print-value" style="font-weight:600;color:#0d1b2a;">${pe(r.value)}</span></div>`;
      }
      return `<div class="print-row">
        <span class="print-label">${r.label ? pe(r.label)+':' : ''}</span>
        <span class="print-value">${pe(r.value)}</span>
      </div>`;
    }).join('');
    return `<div class="print-section">
      <div class="print-section-title">${pe(sec.title)}</div>
      ${rowsHTML}
    </div>`;
  }).join('');

  return `
    <div class="print-header">
      <div class="print-logo">
        <div class="print-logo-icon" style="background:none;padding:0;overflow:hidden;"><img src="data:image/png;base64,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" alt="" style="width:38px;height:38px;display:block;"></div>
        <div class="print-logo-text">
          <span class="print-logo-title">${pe(clinicName)}</span>
          <span class="print-logo-sub">Clinical Documentation · Notation: ${notationLabel}</span>
        </div>
      </div>
      <div class="print-meta">
        <strong>${dateStr}</strong>
        Printed at ${timeStr}
      </div>
    </div>
    <div class="print-visit-badge">${visitLabel}</div>
    ${sectionsHTML}
    <div style="display:flex;justify-content:flex-end;margin-top:24px;">
      <div class="print-sig-box">Clinician Signature</div>
    </div>
    <div class="print-footer">
      <span>Dr. Mohammed Homam Alsamman — EasyOrtho System</span>
      <span>© ${now.getFullYear()} All Rights Reserved</span>
    </div>
    <div class="print-confidential">⚠ Confidential Medical Record — Not for Unauthorized Distribution</div>
  `;
}

function printSummary() {
  const html = buildPrintHTML();
  if (!html) { showToast('⚠️ Nothing to print yet','error'); return; }

  // ── فتح نافذة طباعة منفصلة مع styles مضمنة ─────────────────────────
  // هذا يضمن أن الـ CSS يعمل بغض النظر عن كيفية تحميل الملفات
  const printWin = window.open('', '_blank', 'width=900,height=700');
  if (!printWin) {
    // fallback: استخدام الـ overlay إذا منع المتصفح النافذة الجديدة
    const overlay = document.getElementById('print-overlay');
    const doc     = document.getElementById('print-doc-content');
    doc.innerHTML = html;
    overlay.classList.add('preview-mode');
    setTimeout(() => {
      overlay.classList.remove('preview-mode');
      overlay.style.display = 'block';
      window.print();
      overlay.style.display = '';
      doc.innerHTML = '';
    }, 220);
    return;
  }

  // جلب الـ CSS الخارجي وتضمينه في نافذة الطباعة
  fetch(document.querySelector('link[rel="stylesheet"][href*="app.css"]')?.href || './app.css', { cache: 'no-cache' })
    .then(r => r.text())
    .then(css => {
      printWin.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>EasyOrtho — Clinical Summary</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet">
<style>
${css}
/* ── Override للطباعة: إظهار كل شيء ── */
body > * { display: block !important; }
#print-overlay { display: block !important; position: static !important; }
body { background: white !important; }
</style>
</head>
<body>
<div id="print-overlay" style="display:block;position:static;">
  <div class="print-doc">
    ${html}
  </div>
</div>
</body>
</html>`);
      printWin.document.close();
      // انتظر تحميل الـ fonts ثم اطبع
      printWin.onload = () => {
        setTimeout(() => {
          printWin.focus();
          printWin.print();
          setTimeout(() => printWin.close(), 1000);
        }, 600);
      };
      // fallback إذا لم يُطلق onload
      setTimeout(() => {
        if (!printWin.closed) {
          printWin.focus();
          printWin.print();
          setTimeout(() => printWin.close(), 1000);
        }
      }, 1500);
    })
    .catch(() => {
      // إذا فشل جلب CSS، اطبع بدونه
      printWin.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>EasyOrtho</title></head><body>${html}</body></html>`);
      printWin.document.close();
      setTimeout(() => { printWin.print(); setTimeout(() => printWin.close(), 500); }, 400);
    });
}

// ── Save / Load / Clear ────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════
// UNIFIED TAB PERSISTENCE
// ONE collector used by BOTH manual save and auto-save, so they can never
// drift apart again (the old auto-save silently skipped several states).
// ══════════════════════════════════════════════════════════════
const TAB_WIRE_IDS = {
  'bond':     ['bond-wire-selector'],
  'fu-fixed': ['fuf-wire-selector','fuf-aux-wire-upper','fuf-aux-wire-lower'],
  'emergency':['em-wire-selector'],
  'referred': ['ref-wire-selector'],
};

function collectTabData(tab) {
  const panel = document.getElementById('panel-' + tab);
  if (!panel) return null;
  if (tab === 'tad' && tadActiveScrewIdx >= 0 && tadScrews[tadActiveScrewIdx]) tadCollectScrew(tadActiveScrewIdx);

  const data = { _tab: tab };
  panel.querySelectorAll('input,select,textarea').forEach(el => {
    if (!el.id && !el.name) return;
    if (el.closest('#tad-screws-container')) return; // TAD screws are saved as structured state below
    if (el.type === 'checkbox') data[el.id] = el.checked;
    else if (el.type === 'radio') { if (el.checked) data['radio__' + el.name] = el.value; }
    else if (el.id) data[el.id] = el.value;
  });

  (TAB_WIRE_IDS[tab] || []).forEach(cid => {
    if (wireState[cid]) data['wires__' + cid] = wireState[cid];
  });

  if (tab === 'exam')      data['__teeth'] = { ...toothState };
  if (tab === 'plan')      data['_ext_chart'] = [...extChartSet];
  if (tab === 'referred')  data['_ref_ext_chart'] = [...refExtChartSet];
  if (tab === 'referral')  data['_rfl_chart'] = [...rflChartSet];
  if (tab === 'retention') {
    data['_ret_chart_upper'] = [...retChartSets.upper];
    data['_ret_chart_lower'] = [...retChartSets.lower];
  }
  if (tab === 'emergency') {
    data['_em_pills'] = [...activeEmPills];
    const sets = {};
    Object.keys(emChartSets).forEach(k => { sets[k] = [...emChartSets[k]]; });
    data['_em_chart_sets'] = sets;
  }
  if (tab === 'fu-fixed') {
    data['_lig_upper_short'] = [...ligSelectedTeeth.upper.short];
    data['_lig_upper_fig8']  = [...ligSelectedTeeth.upper.fig8];
    data['_lig_lower_short'] = [...ligSelectedTeeth.lower.short];
    data['_lig_lower_fig8']  = [...ligSelectedTeeth.lower.fig8];
    data['_fu_tad_fuf'] = fuTadState['fuf'];
    data['_ipr_contacts'] = JSON.parse(JSON.stringify(iprState.fuf));
    const rb = {};
    rebondActions.forEach(a => { rb[a] = [...rebondChartSets[a]]; });
    data['_rebond_sets'] = rb;
  }
  if (tab === 'fu-aligner') {
    data['_fu_tad_fua'] = fuTadState['fua'];
    data['_ipr_contacts'] = JSON.parse(JSON.stringify(iprState.fua));
  }
  if (tab === 'bond') data['_ipr_contacts'] = JSON.parse(JSON.stringify(iprState.bond));
  if (tab === 'tad') data['_tad_screws'] = JSON.parse(JSON.stringify(tadScrews));
  return data;
}

// Returns true on success. Never throws (localStorage may be full / blocked).
function persistTab(tab) {
  try {
    const data = collectTabData(tab);
    if (!data) return false;
    localStorage.setItem('ortho_v4_' + tab, JSON.stringify(data));
    localStorage.setItem('ortho_v4_autosave_time', Date.now().toString());
    return true;
  } catch (err) {
    console.warn('persistTab failed for', tab, err);
    return false;
  }
}

function saveCurrentForm() {
  if (persistTab(currentTab)) showToast('💾 Draft saved!','success');
  else showToast('❌ Could not save — browser storage unavailable or full','error');
}

function loadForm(tab) {
  const saved = localStorage.getItem('ortho_v4_'+tab);
  if(!saved) return;
  let data;
  try { data = JSON.parse(saved); } catch(err) { console.warn('Corrupt draft for', tab, err); return; }
  const panel = document.getElementById('panel-'+tab);
  if(!panel) return;
  let restoredScrews = null;

  Object.keys(data).forEach(key=>{
    if(key==='_tab') return;
    if(key.startsWith('wires__')){
      const cid = key.slice(7);
      const ws = data[key];
      if(ws && wireState[cid]){
        ['upper','lower'].forEach(arch=>{
          if(ws[arch]){
            wireState[cid][arch] = ws[arch];
            const wrap = document.getElementById(cid);
            if(wrap){
              if(ws[arch].size){
                const chip = [...wrap.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="size"]`)].find(c=>c.dataset.val===ws[arch].size);
                if(chip){ wrap.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="size"]`).forEach(c=>c.classList.remove('sel-size')); chip.classList.add('sel-size'); }
              }
              if(ws[arch].mat){
                const chip = [...wrap.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="mat"]`)].find(c=>c.dataset.val===ws[arch].mat);
                if(chip){ wrap.querySelectorAll(`.wire-chip[data-arch="${arch}"][data-type="mat"]`).forEach(c=>c.classList.remove('sel-mat')); chip.classList.add('sel-mat'); }
              }
            }
          }
        });
      }
      return;
    }
    if(key==='_rfl_chart'){
      rflChartSet.clear();
      (data[key]||[]).forEach(n => rflChartSet.add(n));
      // Rebuild chart labels if tab was already visited
      setTimeout(() => {
        const upper = document.getElementById('rfl-chart-upper');
        if (upper && upper.children.length) {
          upper.querySelectorAll('.mini-tooth').forEach(btn => {
            const n = parseInt(btn.dataset.fdi);
            btn.classList.toggle('selected', rflChartSet.has(n));
          });
          document.getElementById('rfl-chart-lower')?.querySelectorAll('.mini-tooth').forEach(btn => {
            const n = parseInt(btn.dataset.fdi);
            btn.classList.toggle('selected', rflChartSet.has(n));
          });
          const lbl = document.getElementById('rfl-chart-selected');
          if(lbl){
            const sorted=[...rflChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
            lbl.textContent=sorted.length?sorted.join(', '):'—';
          }
        }
      }, 100);
      return;
    }
    if(key==='_ret_chart_upper'){
      retChartSets.upper.clear();
      (data[key]||[]).forEach(n => retChartSets.upper.add(n));
      // Rebuild chart if visible (tab was active)
      setTimeout(() => {
        const intVal = document.querySelector('[name="ret-fr-upper-integrity"]:checked')?.value || '';
        if(intVal && intVal !== 'Intact — all bonding points secure' && intVal !== 'No upper fixed retainer') {
          toggleRetChart('upper');
        }
      }, 100);
      return;
    }
    if(key==='_ret_chart_lower'){
      retChartSets.lower.clear();
      (data[key]||[]).forEach(n => retChartSets.lower.add(n));
      setTimeout(() => {
        const intVal = document.querySelector('[name="ret-fr-lower-integrity"]:checked')?.value || '';
        if(intVal && intVal !== 'Intact — all bonding points secure' && intVal !== 'No lower fixed retainer') {
          toggleRetChart('lower');
        }
      }, 100);
      return;
    }
    if(key==='_ref_ext_chart'){
      refExtChartSet.clear();
      (data[key]||[]).forEach(n => refExtChartSet.add(n));
      // إعادة بناء الـ chart إذا كان Other مختاراً وكان التبويب مرئياً
      const extVal = data['radio__ref-prev-ext'];
      if (extVal === 'Other') {
        setTimeout(() => {
          toggleRefExtChart();
          const lbl = document.getElementById('ref-ext-chart-selected');
          if (lbl) {
            const sorted = [...refExtChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
            lbl.textContent = sorted.length ? sorted.join(', ') : '—';
          }
        }, 100);
      }
      return;
    }
    if(key==='_ext_chart'){
      extChartSet.clear();
      (data[key]||[]).forEach(n => extChartSet.add(n));
      // إعادة بناء الـ chart إذا كان Other مختاراً
      const extVal = data['radio__plan-ext'];
      if (extVal === 'Other') {
        setTimeout(() => {
          toggleExtChart();
          const lbl = document.getElementById('plan-ext-chart-selected');
          if (lbl) {
            const sorted = [...extChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
            lbl.textContent = sorted.length ? sorted.join(', ') : '—';
          }
        }, 100);
      }
      return;
    }
    if(key==='_ipr_contacts'){
      const ip = iprPrefixOfTab(tab);
      if (ip) {
        Object.keys(iprState[ip]).forEach(k => delete iprState[ip][k]);
        Object.assign(iprState[ip], data[key] || {});
      }
      return;
    }
    if(key==='_em_chart_sets'){
      Object.keys(data[key] || {}).forEach(val => {
        if (!emChartSets[val]) emChartSets[val] = new Set();
        emChartSets[val].clear();
        data[key][val].forEach(n => emChartSets[val].add(n));
      });
      return;
    }
    if(key==='_rebond_sets'){
      Object.keys(data[key] || {}).forEach(a => {
        if (!rebondChartSets[a]) return;
        rebondChartSets[a].clear();
        data[key][a].forEach(n => rebondChartSets[a].add(n));
      });
      return;
    }
    if(key==='_tad_screws'){
      restoredScrews = Array.isArray(data[key]) ? data[key] : null;
      return;
    }
    if(key==='_fu_tad_fuf'){
      fuTadState['fuf'] = data[key] || [];
      if(isChk('fuf-has-tad')) fuTadRender('fuf');
      return;
    }
    if(key==='_fu_tad_fua'){
      fuTadState['fua'] = data[key] || [];
      if(isChk('fua-has-tad')) fuTadRender('fua');
      return;
    }
    if(key==='_em_pills'){
      data[key].forEach(val=>{
        const pill=document.querySelector(`#em-type-pills [data-val="${val}"]`);
        if(pill){ pill.classList.add('active'); activeEmPills.add(val); }
      });
      return;
    }
    if(key==='_lig_upper_short'||key==='_lig_upper_fig8'||key==='_lig_lower_short'||key==='_lig_lower_fig8'){
      // FIX: restore separate short/fig8 sets
      const parts = key.split('_'); // ['','lig','upper','short'] or similar
      const arch  = key.includes('upper') ? 'upper' : 'lower';
      const type  = key.includes('short') ? 'short' : 'fig8';
      ligSelectedTeeth[arch][type].clear();
      (data[key] || []).forEach(n => ligSelectedTeeth[arch][type].add(n));
      // Re-draw chart if visible
      const chartEl = document.getElementById(`fuf-lig-chart-${arch}`);
      if(chartEl && chartEl.style.display !== 'none') buildLigMiniChart(arch);
      return;
    }
    // Legacy key support (old saved data before fix)
    if(key==='_lig_upper'||key==='_lig_lower'){
      const arch = key==='_lig_upper'?'upper':'lower';
      ligSelectedTeeth[arch].short.clear();
      ligSelectedTeeth[arch].fig8.clear();
      // Put all into short set (best-effort recovery)
      (data[key] || []).forEach(n => ligSelectedTeeth[arch].short.add(n));
      const chartEl = document.getElementById(`fuf-lig-chart-${arch}`);
      if(chartEl && chartEl.style.display !== 'none') buildLigMiniChart(arch);
      return;
    }
    if(key==='__teeth'){
      Object.keys(data[key]).forEach(num=>{
        toothState[num]=data[key][num];
        const btn=document.getElementById('tooth-'+num);
        if(btn){ const st=toothStates[toothState[num]]; btn.className='tooth-btn'+(st!=='normal'?' '+st:''); }
      });
      return;
    }
    if(key.startsWith('radio__')){
      const r=panel.querySelector(`[name="${key.slice(7)}"][value="${data[key]}"]`);
      if(r){ r.checked=true; r.dispatchEvent(new Event('change')); }
    } else {
      const el=document.getElementById(key);
      if(!el) return;
      if(el.type==='checkbox') el.checked=data[key];
      else el.value=data[key];
    }
  });
  // ── Post-restore: re-draw charts / cards that depend on restored state ──
  if (tab === 'emergency') {
    activeEmPills.forEach(val => {
      const chartKey = val.replace(/[^a-z0-9]/gi,'-').toLowerCase();
      const wrap = document.getElementById(`em-chart-wrap-${chartKey}`);
      if (!wrap || !emChartSets[val]) return;
      wrap.style.display = '';
      buildMiniChart(`em-chart-row-${chartKey}`, emChartSets[val], () => {
        const lbl = document.getElementById(`em-chart-sel-${chartKey}`);
        if (lbl) lbl.textContent = selectedLabel(emChartSets[val]);
      }, val === 'De-bonded molar tube' ? molarTeeth : null);
      const lbl = document.getElementById(`em-chart-sel-${chartKey}`);
      if (lbl) lbl.textContent = selectedLabel(emChartSets[val]);
    });
  }
  if (tab === 'fu-fixed') {
    rebondActions.forEach(a => {
      if (!isChk(a)) return;
      toggleRebondChart(a);
      const lbl = document.getElementById(`${a}-chart-selected`);
      if (lbl) lbl.textContent = selectedLabel(rebondChartSets[a]);
    });
  }
  if (tab === 'tad' && restoredScrews && restoredScrews.length) {
    tadScrews = restoredScrews;
    tadActiveScrewIdx = -1;
    tadRenderTabs();
    tadSwitchScrew(0);
  }
  { const ip = iprPrefixOfTab(tab); if (ip) iprRender(ip); }

  updateProgress();
  updateBondSummary();
  // استعادة حالة occ cant details بعد تحميل المسودة
  if(tab==='exam') updateOccCantVisibility();
}

function clearCurrentForm() {
  if(!confirm('Clear all data in this form? This cannot be undone.')) return;

  // ── Step 1: حذف localStorage للتبويب الحالي ──
  localStorage.removeItem('ortho_v4_' + currentTab);

  // ── Step 2: إعادة تهيئة الحالة في الذاكرة ──
  // Wire state
  ['bond-wire-selector','fuf-wire-selector','em-wire-selector'].forEach(cid=>{
    wireState[cid] = { upper:{size:'',mat:''}, lower:{size:'',mat:''} };
  });
  // Ligature sets
  ['upper','lower'].forEach(arch=>{
    ligSelectedTeeth[arch].short.clear();
    ligSelectedTeeth[arch].fig8.clear();
    delete wireState[`fuf-aux-wire-${arch}`];
  });
  // Tooth chart (exam)
  if(currentTab==='exam'){
    [...upperTeeth,...lowerTeeth].forEach(num=>{ toothState[num]=0; });
  }
  // Extraction charts
  extChartSet.clear();
  refExtChartSet.clear();
  rflChartSet.clear();
  // Retention charts
  retChartSets.upper.clear();
  retChartSets.lower.clear();
  // Emergency pills
  activeEmPills.clear();
  Object.keys(emChartSets).forEach(val => emChartSets[val].clear());
  // Rebond chart sets
  Object.keys(rebondChartSets).forEach(a => rebondChartSets[a].clear());
  // Multi-TAD state
  fuTadState['fuf'] = [];
  fuTadState['fua'] = [];
  // TAD screws
  if(currentTab==='tad'){
    tadScrews=[];
    tadActiveScrewIdx=-1;
  }

  // ── Step 3: إعادة رسم DOM كاملاً ──
  const panel = document.querySelector('.tab-panel.active');

  // 3a. كل inputs/selects/textareas
  panel.querySelectorAll('input,select,textarea').forEach(el=>{
    if(el.type==='checkbox'||el.type==='radio') el.checked=false;
    else el.value='';
  });

  // 3b. Wire chips
  panel.querySelectorAll('.wire-chip').forEach(c=>c.classList.remove('sel-size','sel-mat'));

  // 3c. Tooth chart buttons
  panel.querySelectorAll('.tooth-btn').forEach(btn=>{
    btn.className='tooth-btn';
    btn.title='';
  });
  panel.querySelectorAll('.mini-tooth').forEach(btn=>{
    btn.classList.remove('selected');
  });

  // 3d. Ligature charts — إخفاء وتفريغ
  ['upper','lower'].forEach(arch=>{
    const chartEl = document.getElementById(`fuf-lig-chart-${arch}`);
    if(chartEl) chartEl.style.display='none';
    ['short','fig8'].forEach(type=>{
      const row = document.getElementById(`fuf-lig-chart-${arch}-${type}-row`);
      if(row) row.innerHTML='';
      const selEl = document.getElementById(`fuf-lig-${arch}-${type}-selected`);
      if(selEl) selEl.textContent='—';
    });
    // Aux wire
    const auxWrap = document.getElementById(`fuf-aux-wire-${arch}-wrap`);
    if(auxWrap) auxWrap.style.display='none';
    const auxEl = document.getElementById(`fuf-aux-wire-${arch}`);
    if(auxEl) auxEl.innerHTML='';
  });

  // 3e. Rebond charts — إخفاء وتفريغ
  panel.querySelectorAll('[id^="fuf-rebond-"][id$="-chart-wrap"]').forEach(wrap=>{
    wrap.style.display='none';
    const key = wrap.id.replace('-chart-wrap','');
    const row = document.getElementById(key+'-chart-row');
    if(row) row.innerHTML='';
    const sel = document.getElementById(key+'-chart-selected');
    if(sel) sel.textContent='—';
  });

  // 3f. Emergency pills وcharts
  panel.querySelectorAll('.emergency-pill').forEach(p=>p.classList.remove('active'));
  panel.querySelectorAll('[id^="em-chart-wrap-"]').forEach(wrap=>{
    wrap.style.display='none';
    const key = wrap.id.replace('em-chart-wrap-','');
    const row = document.getElementById('em-chart-row-'+key);
    if(row) row.innerHTML='';
    const sel = document.getElementById('em-chart-sel-'+key);
    if(sel) sel.textContent='—';
  });

  // 3g. Extraction chart (plan)
  const extUpper = document.getElementById('plan-ext-chart-upper');
  const extLower = document.getElementById('plan-ext-chart-lower');
  const extWrap  = document.getElementById('plan-ext-chart-wrap');
  const extLbl   = document.getElementById('plan-ext-chart-selected');
  if(extUpper) extUpper.innerHTML='';
  if(extLower) extLower.innerHTML='';
  if(extWrap)  extWrap.style.display='none';
  if(extLbl)   extLbl.textContent='—';

  // 3h. Appliance cards
  panel.querySelectorAll('.appliance-card').forEach(c=>c.classList.remove('selected'));

  // 3i. Plan section visibility
  const pff=document.getElementById('plan-fixed-fields');
  const paf=document.getElementById('plan-aligner-fields');
  const pgf=document.getElementById('plan-gmd-fields');
  if(pff) pff.style.display='';
  if(paf) paf.style.display='none';
  if(pgf) pgf.style.display='none';

  // 3j. Bond sections
  const bfs=document.getElementById('bond-fixed-section');
  const bas=document.getElementById('bond-aligner-section');
  if(bfs) bfs.style.display='';
  if(bas) bas.style.display='none';

  // 3k. GMD sub-sections
  ['gmd-removable-wrap','gmd-fixed-wrap','gmd-headgear-wrap',
   'gmd-detail-twinblock','gmd-detail-herbst','gmd-detail-generic-removable',
   'fug-transition-detail'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.style.display='none';
  });

  // 3l. CS stage highlights
  for(let i=1;i<=6;i++){
    const lbl=document.getElementById('cs-lbl-'+i);
    if(lbl){ lbl.style.borderColor=''; lbl.style.background=''; }
  }

  // 3m. Wire selectors — إعادة بناء
  ['bond-wire-selector','fuf-wire-selector','em-wire-selector'].forEach(cid=>{
    const el=document.getElementById(cid);
    if(el){ el.innerHTML=''; buildWireSelector(cid); }
  });

  // 3n. TAD cards
  const fufCards=document.getElementById('fuf-tad-cards');
  const fuaCards=document.getElementById('fua-tad-cards');
  if(fufCards) fufCards.innerHTML='';
  if(fuaCards) fuaCards.innerHTML='';
  const fufWrap=document.getElementById('fuf-tad-status-wrap');
  const fuaWrap=document.getElementById('fua-tad-status-wrap');
  if(fufWrap) fufWrap.style.display='none';
  if(fuaWrap) fuaWrap.style.display='none';

  // 3o. TAD tab — إعادة بدء بمسمار واحد فارغ
  if(currentTab==='tad'){
    tadAddScrew();
    const tadContainer=document.getElementById('tad-screws-container');
    if(tadContainer) tadContainer.innerHTML='';
    tadScrews=[];
    tadActiveScrewIdx=-1;
    tadAddScrew();
  }

  // 3p. Elastic config — إظهار symmetric بشكل افتراضي
  ['bond','fuf','fua'].forEach(pfx=>{
    const sym=document.getElementById(`${pfx}-elastic-sym`);
    const asy=document.getElementById(`${pfx}-elastic-asym`);
    if(sym) sym.style.display='';
    if(asy) asy.style.display='none';
  });

  // 3q. Aligner progress bar
  const alignerFill=document.getElementById('aligner-fill');
  const alignerPct=document.getElementById('aligner-pct');
  if(alignerFill) alignerFill.style.width='0%';
  if(alignerPct)  alignerPct.textContent='Fill in aligner numbers above';

  // 3q-2. IPR contacts (Aligner Follow-Up)
  iprClearAll();
  iprRenderAll();

  // 3r. GMD change indicators
  ['fug-oj-change','fug-ob-change','fug-lfh-change'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.textContent='';
  });

  // ── Step 4: إعادة تفعيل aseptic checkboxes ──
  ['aseptic-confirm','bond-aseptic','fuf-aseptic','fua-aseptic',
   'fug-aseptic','em-aseptic','db-aseptic','tad-aseptic','ref-aseptic','ret-aseptic'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.checked=true;
  });

  // إعادة إخفاء occ cant details عند مسح الـ exam form
  if(currentTab==='exam'){
    const cd=document.getElementById('occ-cant-details');
    if(cd) cd.style.display='none';
  }

  // ── Step 4b: إعادة تهيئة referred tab ──
  if(currentTab==='referred'){
    const dd=document.getElementById('ref-decision-detail');
    if(dd) dd.style.display='none';
    const rws=document.getElementById('ref-wire-selector');
    if(rws && rws.children.length){
      rws.innerHTML=''; delete wireState['ref-wire-selector']; buildWireSelector('ref-wire-selector');
    }
    const refExtWrap  = document.getElementById('ref-ext-chart-wrap');
    const refExtUpper = document.getElementById('ref-ext-chart-upper');
    const refExtLower = document.getElementById('ref-ext-chart-lower');
    const refExtLbl   = document.getElementById('ref-ext-chart-selected');
    if(refExtWrap)  refExtWrap.style.display='none';
    if(refExtUpper) refExtUpper.innerHTML='';
    if(refExtLower) refExtLower.innerHTML='';
    if(refExtLbl)   refExtLbl.textContent='—';
  }

  // ── Step 4c: إعادة تهيئة retention tab ──
  if(currentTab==='retention'){
    // إخفاء discharge wrap و debond charts
    const retDischarge = document.getElementById('ret-discharge-wrap');
    if(retDischarge) retDischarge.style.display='none';
    ['upper','lower'].forEach(arch=>{
      const wrap = document.getElementById(`ret-chart-${arch}-wrap`);
      const row  = document.getElementById(`ret-chart-${arch}-row`);
      const lbl  = document.getElementById(`ret-chart-${arch}-selected`);
      if(wrap) wrap.style.display='none';
      if(row)  row.innerHTML='';
      if(lbl)  lbl.textContent='—';
    });
  }

  // ── Step 4d: إعادة بناء referral tooth chart بعد clear ──
  if(currentTab==='referral'){
    const upperRow = document.getElementById('rfl-chart-upper');
    const lowerRow = document.getElementById('rfl-chart-lower');
    const lbl      = document.getElementById('rfl-chart-selected');
    if(upperRow) upperRow.innerHTML='';
    if(lowerRow) lowerRow.innerHTML='';
    if(lbl)      lbl.textContent='—';
    initRflChart();
  }

  // ── Step 5: تحديثات UI نهائية ──
  markSaved(currentTab);
  updateProgress();
  showToast('🗑 Form cleared','success');
}

// ── Auxiliary wire toggle ──────────────────────────────────────────────
function toggleAuxWire(arch) {
  const en   = document.getElementById(`fuf-aux-wire-${arch}-en`);
  const wrap = document.getElementById(`fuf-aux-wire-${arch}-wrap`);
  if (!en || !wrap) return;
  wrap.style.display = en.checked ? 'flex' : 'none';
  if (en.checked && !wireState[`fuf-aux-wire-${arch}`]) {
    buildWireSelectorSingle(`fuf-aux-wire-${arch}`, arch);
  }
}

// Build a single-arch wire selector (no arch label row)
function buildWireSelectorSingle(containerId, arch) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wireState[containerId] = { [arch]: { size:'', mat:'' } };
  const row = document.createElement('div');
  row.className = 'wire-arch-row';
  row.style.gridTemplateColumns = '1fr 1fr';

  const sizeCol = document.createElement('div');
  const sizeHdr = document.createElement('div');
  sizeHdr.className = 'wire-col-label'; sizeHdr.textContent = 'Size';
  const sizeChips = document.createElement('div'); sizeChips.className = 'wire-chips';
  WIRE_SIZES.forEach(s => {
    const chip = document.createElement('div');
    chip.className = 'wire-chip'; chip.textContent = s;
    chip.dataset.arch = arch; chip.dataset.type = 'size'; chip.dataset.val = s;
    chip.onclick = () => selectWireChip(containerId, arch, 'size', s, chip);
    sizeChips.appendChild(chip);
  });
  sizeCol.appendChild(sizeHdr); sizeCol.appendChild(sizeChips);

  const matCol = document.createElement('div');
  const matHdr = document.createElement('div');
  matHdr.className = 'wire-col-label'; matHdr.textContent = 'Material';
  const matChips = document.createElement('div'); matChips.className = 'wire-chips';
  WIRE_MATS.forEach(m => {
    const chip = document.createElement('div');
    chip.className = 'wire-chip'; chip.textContent = m;
    chip.dataset.arch = arch; chip.dataset.type = 'mat'; chip.dataset.val = m;
    chip.onclick = () => selectWireChip(containerId, arch, 'mat', m, chip);
    matChips.appendChild(chip);
  });
  matCol.appendChild(matHdr); matCol.appendChild(matChips);

  row.appendChild(sizeCol); row.appendChild(matCol);
  wrap.appendChild(row);
}

// ── Universal mini chart builder ──────────────────────────────────────
// selectedSet: a Set of selected FDI numbers
// onUpdate: callback(selectedSet) called on change
function buildMiniChart(containerId, selectedSet, onUpdate, teethSubset) {
  const rowEl = document.getElementById(containerId);
  if (!rowEl) return;
  rowEl.innerHTML = '';

  if (!teethSubset) {
    // Full mouth — two rows with midline, each row scrollable on mobile
    const upperWrap = document.createElement('div');
    upperWrap.className = 'mini-chart-row';
    upperWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-bottom:4px;';
    upperTeeth.forEach((num, i) => {
      if (i === 8) { const sp=document.createElement('div'); sp.style.cssText='width:4px;border-left:2px dashed var(--gold);margin:0 1px;flex-shrink:0;'; upperWrap.appendChild(sp); }
      upperWrap.appendChild(makeMiniTooth(num, selectedSet, onUpdate));
    });
    rowEl.appendChild(upperWrap);
    const lowerWrap = document.createElement('div');
    lowerWrap.className = 'mini-chart-row';
    lowerWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;';
    lowerTeeth.forEach((num, i) => {
      if (i === 8) { const sp=document.createElement('div'); sp.style.cssText='width:4px;border-left:2px dashed var(--gold);margin:0 1px;flex-shrink:0;'; lowerWrap.appendChild(sp); }
      lowerWrap.appendChild(makeMiniTooth(num, selectedSet, onUpdate));
    });
    rowEl.appendChild(lowerWrap);

  } else if (teethSubset === upperTeeth || teethSubset === lowerTeeth) {
    // Single arch — one row with midline at position 8
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;';
    teethSubset.forEach((num, i) => {
      if (i === 8) { const sp=document.createElement('div'); sp.style.cssText='width:4px;border-left:2px dashed var(--gold);margin:0 1px;'; wrap.appendChild(sp); }
      wrap.appendChild(makeMiniTooth(num, selectedSet, onUpdate));
    });
    rowEl.appendChild(wrap);

  } else {
    // Custom subset (e.g. molars) — single row, group upper then lower
    // Separate upper molars vs lower molars for visual grouping
    const upperM = teethSubset.filter(n => n < 30);
    const lowerM = teethSubset.filter(n => n >= 30);
    if (upperM.length) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-bottom:4px;';
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:0.62rem;color:var(--grey-400);font-weight:600;align-self:center;margin-right:4px;';
      lbl.textContent = 'Upper:';
      wrap.appendChild(lbl);
      upperM.forEach(num => wrap.appendChild(makeMiniTooth(num, selectedSet, onUpdate)));
      rowEl.appendChild(wrap);
    }
    if (lowerM.length) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;';
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:0.62rem;color:var(--grey-400);font-weight:600;align-self:center;margin-right:4px;';
      lbl.textContent = 'Lower:';
      wrap.appendChild(lbl);
      lowerM.forEach(num => wrap.appendChild(makeMiniTooth(num, selectedSet, onUpdate)));
      rowEl.appendChild(wrap);
    }
  }
}

function makeMiniTooth(num, selectedSet, onUpdate) {
  const btn = document.createElement('div');
  btn.className = 'mini-tooth' + (selectedSet.has(num) ? ' selected' : '');
  btn.textContent = toothLabel(num);
  btn.dataset.fdi = num;
  btn.onclick = () => {
    if (selectedSet.has(num)) selectedSet.delete(num);
    else selectedSet.add(num);
    btn.classList.toggle('selected');
    if (onUpdate) onUpdate(selectedSet);
  };
  return btn;
}

function selectedLabel(set) {
  const arr = [...set].sort((a,b)=>a-b);
  return arr.length ? arr.map(n=>toothLabel(n)).join(', ') : '—';
}

// Ligature charts — now one Set per ligature type per arch
const ligSelectedTeeth = {
  upper: { short: new Set(), fig8: new Set() },
  lower: { short: new Set(), fig8: new Set() }
};

// ── Tooth subsets ──────────────────────────────────────────────────────
const molarTeeth = [18,17,16, 26,27,28, 48,47,46, 36,37,38]; // all molars FDI — lower: right→left
const molarActions = new Set([
  'fuf-rebond-tube','fuf-rebond-retube','fuf-rebond-replace-tube'
]);

function buildLigMiniChart(arch) {
  // Use only the teeth of this arch
  const archTeeth = arch === 'upper' ? upperTeeth : lowerTeeth;
  // Short ligature chart
  if (document.getElementById(`fuf-lig-chart-${arch}-short-row`)) {
    buildMiniChart(`fuf-lig-chart-${arch}-short-row`, ligSelectedTeeth[arch].short, () => {
      const el = document.getElementById(`fuf-lig-${arch}-short-selected`);
      if (el) el.textContent = selectedLabel(ligSelectedTeeth[arch].short);
    }, archTeeth);
  }
  // Figure of 8 chart
  if (document.getElementById(`fuf-lig-chart-${arch}-fig8-row`)) {
    buildMiniChart(`fuf-lig-chart-${arch}-fig8-row`, ligSelectedTeeth[arch].fig8, () => {
      const el = document.getElementById(`fuf-lig-${arch}-fig8-selected`);
      if (el) el.textContent = selectedLabel(ligSelectedTeeth[arch].fig8);
    }, archTeeth);
  }
}

function updateLigSelectedLabel(arch) {
  // kept for compatibility but now handled per-type above
}

function toggleLigChart(arch) {
  const shortEl  = document.getElementById(`fuf-lig-${arch}-short`);
  const fig8El   = document.getElementById(`fuf-lig-${arch}-fig8`);
  const chartWrap= document.getElementById(`fuf-lig-chart-${arch}`);
  const shortChart = document.getElementById(`fuf-lig-chart-${arch}-short-wrap`);
  const fig8Chart  = document.getElementById(`fuf-lig-chart-${arch}-fig8-wrap`);
  if (!chartWrap) return;
  const shortOn = shortEl?.checked;
  const fig8On  = fig8El?.checked;
  chartWrap.style.display   = (shortOn || fig8On) ? '' : 'none';
  if (shortChart) shortChart.style.display = shortOn ? '' : 'none';
  if (fig8Chart)  fig8Chart.style.display  = fig8On  ? '' : 'none';
  if (shortOn || fig8On) buildLigMiniChart(arch);
}


// ══════════════════════════════════════════════════════════════
// IPR CONTACT CHART — shared by several tabs
// The user selects the contact areas BETWEEN adjacent teeth and records
// the IPR amount (mm) for each. One independent instance per prefix:
//   fua  → Aligner Follow-Up  (radio name "fua-ipr")
//   bond → Bond-Up / Aligner Start Session (radio name "bond-ipr")
//   fuf  → Fixed Follow-Up (radio name "fuf-ipr")
// To add another tab: add an entry to IPR_CFG + iprState, and put a block
// with ids "<prefix>-ipr-chart-wrap / -row-upper / -row-lower / -list / -total".
// State key = "<FDI a>-<FDI b>" (always FDI, so it survives notation changes)
// ══════════════════════════════════════════════════════════════
const IPR_CFG = {
  fua:  { radio: 'fua-ipr',  tab: 'fu-aligner', active: ['Done this visit', 'Partially done'] },
  bond: { radio: 'bond-ipr', tab: 'bond',       active: ['Done — Stage 1'] },
  fuf:  { radio: 'fuf-ipr',  tab: 'fu-fixed',   active: ['Done this visit'] },
};
const iprState = { fua: {}, bond: {}, fuf: {} };   // { "11-21": { arch:'upper', a:11, b:21, mm:'0.3' } }
const iprPrefixOfTab = tab => Object.keys(IPR_CFG).find(p => IPR_CFG[p].tab === tab);

function iprPairs(arch) {
  const teeth = arch === 'upper' ? upperTeeth : lowerTeeth;
  const pairs = [];
  for (let i = 0; i < teeth.length - 1; i++) pairs.push([teeth[i], teeth[i + 1]]);
  return pairs;
}

function iprFormatMm(v) {
  const n = parseFloat(v);
  return isNaN(n) ? '' : String(parseFloat(n.toFixed(2)));
}

function iprRenderAll() { Object.keys(IPR_CFG).forEach(p => iprRender(p)); }
function iprClearAll()  { Object.keys(iprState).forEach(p => Object.keys(iprState[p]).forEach(k => delete iprState[p][k])); }

function iprRender(p) {
  const wrap = document.getElementById(p + '-ipr-chart-wrap');
  if (!wrap) return;
  const on = IPR_CFG[p].active.includes(radio(IPR_CFG[p].radio));
  wrap.style.display = on ? '' : 'none';
  if (!on) return;
  const contacts = iprState[p];

  ['upper', 'lower'].forEach(arch => {
    const row = document.getElementById(`${p}-ipr-row-${arch}`);
    if (!row) return;
    const prevScroll = row.scrollLeft;   // keep position — every tap re-draws the row
    row.innerHTML = '';
    const teeth = arch === 'upper' ? upperTeeth : lowerTeeth;
    teeth.forEach((num, i) => {
      const t = document.createElement('div');
      t.className = 'ipr-tooth';
      t.textContent = toothLabel(num);
      row.appendChild(t);
      if (i < teeth.length - 1) {
        const next = teeth[i + 1];
        const key  = num + '-' + next;
        const btn  = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ipr-contact' + (i === 7 ? ' midline' : '') + (contacts[key] ? ' selected' : '');
        btn.dataset.key = key;
        btn.title = toothLabel(num) + ' / ' + toothLabel(next);
        btn.textContent = contacts[key] ? (iprFormatMm(contacts[key].mm) || '•') : '';
        btn.onclick = () => iprToggle(p, arch, num, next);
        row.appendChild(btn);
      }
    });
    if (row.dataset.centered) row.scrollLeft = prevScroll;
    else if (row.clientWidth && row.scrollWidth > row.clientWidth) {
      row.scrollLeft = (row.scrollWidth - row.clientWidth) / 2;   // first open: start at the midline
      row.dataset.centered = '1';
    }
  });
  iprSyncRows(p);
  iprRenderList(p);
}

// Upper and lower rows scroll together so contacts stay aligned
function iprSyncRows(p) {
  const rows = ['upper', 'lower'].map(a => document.getElementById(`${p}-ipr-row-${a}`)).filter(Boolean);
  rows.forEach(r => {
    r.onscroll = () => rows.forEach(o => { if (o !== r && Math.abs(o.scrollLeft - r.scrollLeft) > 1) o.scrollLeft = r.scrollLeft; });
  });
}

function iprToggle(p, arch, a, b) {
  const contacts = iprState[p];
  const key = a + '-' + b;
  const adding = !contacts[key];
  if (adding) contacts[key] = { arch, a, b, mm: '' };
  else delete contacts[key];
  iprRender(p);
  if (adding) {
    const inp = document.querySelector(`#${p}-ipr-list input[data-key="${key}"]`);
    if (inp) inp.focus({ preventScroll: true });
  }
}

function iprRenderList(p) {
  const list = document.getElementById(p + '-ipr-list');
  if (!list) return;
  const contacts = iprState[p];
  list.innerHTML = '';
  ['upper', 'lower'].forEach(arch => {
    iprPairs(arch).forEach(([a, b]) => {
      const key = a + '-' + b;
      const c = contacts[key];
      if (!c) return;
      const item = document.createElement('div');
      item.className = 'ipr-item';

      const lbl = document.createElement('span');
      lbl.className = 'ipr-item-label';
      lbl.innerHTML = '<small>' + (arch === 'upper' ? 'U' : 'L') + '</small>' + toothLabel(a) + ' / ' + toothLabel(b);

      const inp = document.createElement('input');
      inp.type = 'number'; inp.step = '0.05'; inp.min = '0'; inp.max = '2';
      inp.placeholder = 'mm'; inp.value = c.mm || '';
      inp.dataset.key = key;
      inp.setAttribute('inputmode', 'decimal');
      inp.oninput = () => {
        c.mm = inp.value;
        const btn = document.querySelector(`#${p}-ipr-chart-wrap .ipr-contact[data-key="${key}"]`);
        if (btn) btn.textContent = iprFormatMm(c.mm) || '•';
        iprRenderTotal(p);
      };

      const unit = document.createElement('span');
      unit.className = 'ipr-item-unit'; unit.textContent = 'mm';

      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ipr-item-del'; del.title = 'Remove'; del.textContent = '✕';
      del.onclick = () => iprToggle(p, arch, a, b);

      item.append(lbl, inp, unit, del);
      list.appendChild(item);
    });
  });
  iprRenderTotal(p);
}

function iprSummary(p) {
  const out = { upper: [], lower: [], count: 0, total: 0 };
  ['upper', 'lower'].forEach(arch => {
    iprPairs(arch).forEach(([a, b]) => {
      const c = iprState[p][a + '-' + b];
      if (!c) return;
      const mm = iprFormatMm(c.mm);
      out[arch].push(toothLabel(a) + '/' + toothLabel(b) + (mm ? ' ' + mm + ' mm' : ''));
      out.count++;
      if (mm) out.total += parseFloat(mm);
    });
  });
  out.total = parseFloat(out.total.toFixed(2));
  return out;
}

// Rows for the summary / print / copy: [[label, value], ...] (empty if IPR not active)
function iprSummaryRows(p) {
  if (!IPR_CFG[p].active.includes(radio(IPR_CFG[p].radio))) return [];
  const s = iprSummary(p), rows = [];
  if (s.upper.length) rows.push(['IPR — Upper', s.upper.join(',  ')]);
  if (s.lower.length) rows.push(['IPR — Lower', s.lower.join(',  ')]);
  if (s.count) rows.push(['IPR total', (s.total ? s.total + ' mm' : '— mm') + ' across ' + s.count + ' contact' + (s.count > 1 ? 's' : '')]);
  return rows;
}

function iprRenderTotal(p) {
  const el = document.getElementById(p + '-ipr-total');
  if (!el) return;
  const s = iprSummary(p);
  el.textContent = s.count
    ? `Total IPR: ${s.total} mm — ${s.count} contact${s.count > 1 ? 's' : ''}`
    : '';
}

// ── Extraction chart toggle (Treatment Plan tab) ───────────────────────
function toggleExtChart() {
  const val  = document.querySelector('[name="plan-ext"]:checked')?.value || '';
  const wrap = document.getElementById('plan-ext-chart-wrap');
  if (!wrap) return;

  if (val === 'Other') {
    wrap.style.display = '';
    // بناء الـ chart إذا لم يكن مبنياً بعد
    const upperRow = document.getElementById('plan-ext-chart-upper');
    const lowerRow = document.getElementById('plan-ext-chart-lower');
    if (upperRow && !upperRow.children.length) {
      buildExtRow(upperRow, upperTeeth);
    }
    if (lowerRow && !lowerRow.children.length) {
      buildExtRow(lowerRow, lowerTeeth);
    }
  } else {
    wrap.style.display = 'none';
  }
}

function buildExtRow(rowEl, teeth) {
  rowEl.innerHTML = '';
  teeth.forEach((num, i) => {
    if (i === 8) {
      const sp = document.createElement('div');
      sp.style.cssText = 'width:4px;border-left:2px dashed var(--gold);margin:0 1px;';
      rowEl.appendChild(sp);
    }
    const btn = document.createElement('div');
    btn.className = 'mini-tooth' + (extChartSet.has(num) ? ' selected' : '');
    btn.textContent = toothLabel(num);
    btn.dataset.fdi = num;
    btn.onclick = () => {
      const n = parseInt(btn.dataset.fdi);
      if (extChartSet.has(n)) extChartSet.delete(n);
      else extChartSet.add(n);
      btn.classList.toggle('selected');
      const lbl = document.getElementById('plan-ext-chart-selected');
      if (lbl) {
        const sorted = [...extChartSet].sort((a,b) => a - b).map(n => toothLabel(n));
        lbl.textContent = sorted.length ? sorted.join(', ') : '—';
      }
    };
    rowEl.appendChild(btn);
  });
}

// ── Elastic config asymmetric toggle ──────────────────────────────────
function toggleElasticConfig(prefix) {
  const val    = document.querySelector(`[name="${prefix}-elastic-config"]:checked`)?.value;
  const symEl  = document.getElementById(`${prefix}-elastic-sym`);
  const asymEl = document.getElementById(`${prefix}-elastic-asym`);
  if (symEl)  symEl.style.display  = val === 'asymmetric' ? 'none' : '';
  if (asymEl) asymEl.style.display = val === 'asymmetric' ? ''     : 'none';
}

// ══════════════════════════════════════════════════════════════
// MULTI-TAD STATUS — follow-up tabs (fuf / fua)
// Each TAD gets its own collapsible card with full status fields
// ══════════════════════════════════════════════════════════════
const fuTadState = {
  fuf: [], // array of { stability, loading, tissue, progress, notes, label }
  fua: [],
};
const FU_TAD_COLORS = ['#1a7a7a','#c9a84c','#a02820','#6a1f9e','#1a5c3a','#0d3b6e'];

function toggleTadStatus(prefix) {
  const chk  = document.getElementById(prefix + '-has-tad');
  const wrap = document.getElementById(prefix + '-tad-status-wrap');
  if (!chk || !wrap) return;
  if (chk.checked) {
    wrap.style.display = '';
    // init with one TAD if empty
    if (fuTadState[prefix].length === 0) fuTadAddScrew(prefix);
    else fuTadRender(prefix);
  } else {
    wrap.style.display = 'none';
  }
}

function fuTadAddScrew(prefix) {
  const idx = fuTadState[prefix].length;
  fuTadState[prefix].push({
    label: 'TAD #' + (idx + 1),
    stability: '', loading: '', tissue: '', progress: '', notes: ''
  });
  fuTadRender(prefix);
}

function fuTadRemoveScrew(prefix, idx) {
  if (fuTadState[prefix].length === 1) { showToast('⚠️ At least one TAD required', 'error'); return; }
  fuTadState[prefix].splice(idx, 1);
  fuTadState[prefix].forEach((s, i) => s.label = 'TAD #' + (i + 1));
  fuTadRender(prefix);
}

function fuTadRender(prefix) {
  const container = document.getElementById(prefix + '-tad-cards');
  if (!container) return;
  container.innerHTML = '';

  fuTadState[prefix].forEach((sc, idx) => {
    const color = FU_TAD_COLORS[idx % FU_TAD_COLORS.length];
    const p = prefix; // closure

    const card = document.createElement('div');
    card.style.cssText = `background:var(--grey-50);border:1.5px solid ${color};border-radius:9px;padding:12px 14px;display:grid;gap:9px;margin-bottom:8px;`;

    // Card header
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;align-items:center;gap:8px;';
    hdr.innerHTML = `
      <div style="width:22px;height:22px;border-radius:5px;background:${color};color:white;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;">${idx+1}</div>
      <input type="text" value="${sc.label}"
        style="flex:1;border:1.5px solid var(--grey-200);border-radius:6px;padding:3px 8px;font-size:0.8rem;font-family:'DM Sans',sans-serif;outline:none;"
        oninput="fuTadState['${p}'][${idx}].label=this.value;">
      <button onclick="fuTadRemoveScrew('${p}',${idx})"
        style="background:transparent;border:none;color:var(--grey-400);cursor:pointer;font-size:14px;padding:2px 4px;"
        title="Remove">✕</button>`;
    card.appendChild(hdr);

    // Fields
    const grid = document.createElement('div');
    grid.className = 'grid-2';

    const radioField = (labelTxt, name, options, curVal) => {
      const d = document.createElement('div');
      d.className = 'field';
      d.innerHTML = `<label>${labelTxt}</label>`;
      const tg = document.createElement('div');
      tg.className = 'toggle-group';
      options.forEach(([val, lbl]) => {
        const l = document.createElement('label');
        const inp = document.createElement('input');
        inp.type = 'radio'; inp.name = `${p}-tad-${name}-${idx}`; inp.value = val;
        if (val === curVal) inp.checked = true;
        inp.onchange = () => { fuTadState[p][idx][name] = val; };
        const sp = document.createElement('span');
        sp.textContent = lbl;
        l.appendChild(inp); l.appendChild(sp);
        tg.appendChild(l);
      });
      d.appendChild(tg);
      return d;
    };

    grid.appendChild(radioField('TAD Stability', 'stability', [
      ['Stable — no mobility',       '✅ Stable'],
      ['Slightly mobile — monitor',  '⚠️ Slightly mobile'],
      ['Mobile — needs removal',     '❌ Mobile'],
    ], sc.stability));

    grid.appendChild(radioField('Loading Status', 'loading', [
      ['Active — force applied',       '✅ Active'],
      ['Passive — resting',            '🔵 Passive'],
      ['Force modified this visit',    '🔄 Modified'],
      ['Removed this visit',           '✂️ Removed'],
    ], sc.loading));

    card.appendChild(grid);

    const grid2 = document.createElement('div');
    grid2.className = 'grid-2';

    grid2.appendChild(radioField('Peri-implant Tissue', 'tissue', [
      ['Healthy — no inflammation',              '✅ Healthy'],
      ['Mild inflammation — OH reinforced',      '⚠️ Mild — OH reinforced'],
      ['Moderate — chlorhexidine prescribed',    '🔴 Moderate — CHX'],
      ['Hyperplastic — surgical review',         '❌ Hyperplastic'],
    ], sc.tissue));

    grid2.appendChild(radioField('Mechanical Progress', 'progress', [
      ['On track — objective progressing',          '✅ On track'],
      ['Slower than expected — monitor',            '⚠️ Slower than expected'],
      ['Objective achieved — TAD to be removed',   '🏁 Objective achieved'],
      ['Failed — re-insertion planned',             '❌ Failed — re-insertion planned'],
    ], sc.progress));

    card.appendChild(grid2);

    // Notes
    const notesD = document.createElement('div');
    notesD.className = 'field';
    notesD.innerHTML = '<label>Notes</label>';
    const notesInp = document.createElement('input');
    notesInp.type = 'text';
    notesInp.value = sc.notes || '';
    notesInp.placeholder = 'Force magnitude, attachment point changes, patient feedback...';
    notesInp.oninput = () => { fuTadState[p][idx].notes = notesInp.value; };
    notesD.appendChild(notesInp);
    card.appendChild(notesD);

    container.appendChild(card);
  });
}

// Collect multi-TAD data for summary
function fuTadSummaryLines(prefix) {
  const lines = [];
  fuTadState[prefix].forEach((sc, i) => {
    const parts = [sc.stability, sc.loading, sc.tissue, sc.progress].filter(Boolean);
    if (parts.length || sc.notes) {
      lines.push(`  ${sc.label}: ${parts.join(' · ')}${sc.notes ? ' — ' + sc.notes : ''}`);
    }
  });
  return lines;
}


// ── Admin schema integration ───────────────────────────────────────────
function applyAdminSchema() {
  const saved = localStorage.getItem('ortho_admin_schema');
  if (!saved) return;
  try {
    const schema = JSON.parse(saved);

    // Apply wire sizes & materials
    if (schema.wireSizes) WIRE_SIZES.length = 0, schema.wireSizes.forEach(s => WIRE_SIZES.push(s));
    if (schema.wireMats)  WIRE_MATS.length  = 0, schema.wireMats.forEach(m => WIRE_MATS.push(m));

    // Rebuild wire selectors with new options
    // ref-wire-selector is rebuilt lazily — only if it already has children (tab was visited)
    ['bond-wire-selector','fuf-wire-selector','em-wire-selector'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.innerHTML = ''; delete wireState[id]; buildWireSelector(id); }
    });
    // Rebuild ref-wire-selector only if already built (tab was visited at least once)
    const refWs = document.getElementById('ref-wire-selector');
    if (refWs && refWs.children.length) {
      refWs.innerHTML = ''; delete wireState['ref-wire-selector']; buildWireSelector('ref-wire-selector');
    }

    // Apply field options to toggle groups
    if (schema.fields) {
      Object.values(schema.fields).forEach(fields => {
        fields.forEach(field => {
          if (!field.options || !field.id) return;

          // Handle emergency pills
          if (field.id === 'em-pills') {
            const pillsContainer = document.getElementById('em-type-pills');
            if (pillsContainer) {
              pillsContainer.innerHTML = '';
              field.options.forEach(opt => {
                const pill = document.createElement('div');
                pill.className = 'emergency-pill';
                pill.dataset.val = opt;
                pill.textContent = opt;
                pill.onclick = () => toggleEmPill(pill);
                pillsContainer.appendChild(pill);
              });
            }
            return;
          }

          // Handle radio groups
          // plan-ext مُدار يدوياً — لا نسمح للـ schema بالكتابة فوقه
          if (field.id === 'plan-ext') return;

          document.querySelectorAll(`[name="${field.id}"]`).forEach(el => {
            const group = el.closest('.toggle-group');
            if (!group) return;
            const type = el.type; // radio or checkbox
            group.innerHTML = '';
            field.options.forEach(opt => {
              const lbl = document.createElement('label');
              const inp = document.createElement('input');
              inp.type  = type;
              inp.name  = field.id;
              inp.value = opt;
              const span = document.createElement('span');
              span.textContent = opt;
              lbl.appendChild(inp);
              lbl.appendChild(span);
              group.appendChild(lbl);
            });
          });

          // Handle select dropdowns
          document.querySelectorAll(`#${field.id}`).forEach(el => {
            if (el.tagName !== 'SELECT') return;
            const cur = el.value;
            el.innerHTML = '<option value="">— Select —</option>';
            field.options.forEach(opt => {
              const o = document.createElement('option');
              o.value = opt; o.textContent = opt;
              el.appendChild(o);
            });
            el.value = cur; // restore if still valid
          });
        });
      });
    }

    // Apply notation system
    // FIX: prefer the dedicated ortho_notation key (always most up-to-date)
    // over schema.notation (which may be from an older save)
    const currentNotation = localStorage.getItem('ortho_notation') || schema.notation;
    if (currentNotation) { setNotation(currentNotation); }

    // Apply clinic name to header if provided
    if (schema.clinicName) {
      const sub = document.getElementById('clinic-name-display');
      if (sub) sub.textContent = schema.clinicName;
    }

  } catch(e) { console.warn('Admin schema apply error:', e); }
}

// ══════════════════════════════════════════════════════════════
// TAD / MINI-SCREW — MULTI-SCREW SYSTEM
// ══════════════════════════════════════════════════════════════

let tadScrews = [];
let tadActiveScrewIdx = -1;
const TAD_COLORS = ['#1a7a7a','#c9a84c','#a02820','#6a1f9e','#1a5c3a','#0d3b6e'];

function tadAddScrew() {
  const idx = tadScrews.length;
  tadScrews.push({
    id:'screw_'+Date.now()+'_'+idx, label:'Screw #'+(idx+1),
    jaw:'', maxSite:'', mandSite:'',
    maxSide:'', mandSide:'', mandOtherSide:'',
    izcSide:'', izcVert:'', palatalAP:'', siteNotes:'',
    maxTeeth:[], mandTeeth:[],
    diameter:'', length:'', head:'', brand:'', purposes:[],
    anaes:'', pilot:'', torque:'', stability:'', angle:'', xray:'', procNotes:'',
    loadingTime:'', forceType:'', forceMag:'', forceDir:'', loadingNotes:'',
    status:'', tissue:'',
  });
  tadRenderTabs();
  tadSwitchScrew(idx);
}

function tadRemoveScrew(idx) {
  if (tadScrews.length === 1) { showToast('⚠️ At least one screw is required','error'); return; }
  if (!confirm('Remove '+tadScrews[idx].label+'?')) return;
  tadScrews.splice(idx,1);
  tadScrews.forEach((s,i) => s.label='Screw #'+(i+1));
  const newIdx = Math.min(idx, tadScrews.length-1);
  tadRenderTabs();
  tadSwitchScrew(newIdx);
}

function tadRenderTabs() {
  const bar = document.getElementById('tad-screw-tabs');
  if (!bar) return;
  bar.innerHTML = '';
  tadScrews.forEach((sc,i) => {
    const color = TAD_COLORS[i % TAD_COLORS.length];
    const btn = document.createElement('button');
    btn.className = 'btn btn-sm';
    btn.style.cssText = `background:${i===tadActiveScrewIdx?color:'rgba(255,255,255,0.08)'};color:${i===tadActiveScrewIdx?'white':'rgba(255,255,255,0.6)'};border:1.5px solid ${color};border-radius:8px;transition:all .2s;font-size:0.76rem;gap:6px;`;
    btn.innerHTML = sc.label+` <span style="opacity:.55;font-size:.65rem;" onclick="event.stopPropagation();tadRemoveScrew(${i})">✕</span>`;
    btn.onclick = () => tadSwitchScrew(i);
    bar.appendChild(btn);
  });
}

function tadSwitchScrew(idx) {
  if (tadActiveScrewIdx >= 0 && tadScrews[tadActiveScrewIdx]) tadCollectScrew(tadActiveScrewIdx);
  tadActiveScrewIdx = idx;
  tadRenderTabs();
  tadRenderScrewCard(idx);
}

function tadRenderScrewCard(idx) {
  const container = document.getElementById('tad-screws-container');
  if (!container) return;
  const sc = tadScrews[idx];
  const color = TAD_COLORS[idx % TAD_COLORS.length];
  const fid = f => `tad_${idx}_${f}`;
  const fn  = f => `tad_${idx}_${f}`;
  const v   = f => (sc[f]||'');

  const radioOpts = (name, opts, cur) => opts.map(([val,lbl])=>
    `<label><input type="radio" name="${fn(name)}" value="${val}" ${cur===val?'checked':''}><span>${lbl}</span></label>`
  ).join('');

  container.innerHTML = `
  <div class="section-card" style="border-top:3px solid ${color};">
    <div style="display:flex;align-items:center;gap:10px;padding:11px 15px;background:var(--grey-50);border-bottom:1px solid var(--grey-200);">
      <div style="width:27px;height:27px;border-radius:7px;background:${color};color:white;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0;">${idx+1}</div>
      <span style="font-family:'DM Serif Display',serif;font-size:0.95rem;color:var(--navy);flex:1;">${sc.label}</span>
      <input type="text" id="${fid('label')}" value="${sc.label}" placeholder="Label (e.g. Upper Right Buccal)"
        style="border:1.5px solid var(--grey-200);border-radius:7px;padding:4px 9px;font-size:0.8rem;font-family:'DM Sans',sans-serif;outline:none;width:220px;"
        oninput="tadScrews[${idx}].label=this.value;tadRenderTabs();">
    </div>
    <div style="padding:14px 15px;display:grid;gap:11px;">

      <div class="sub-title" style="color:${color};">📍 Site of Insertion</div>
      <div class="field"><label>Jaw</label>
        <div class="toggle-group">
          <label><input type="radio" name="${fn('jaw')}" value="Maxilla" ${sc.jaw==='Maxilla'?'checked':''} onchange="tadJawChange(${idx},this.value)"><span>⬆️ Maxilla</span></label>
          <label><input type="radio" name="${fn('jaw')}" value="Mandible" ${sc.jaw==='Mandible'?'checked':''} onchange="tadJawChange(${idx},this.value)"><span>⬇️ Mandible</span></label>
        </div>
      </div>

      <!-- Maxilla -->
      <div id="${fid('max-wrap')}" style="display:${sc.jaw==='Maxilla'?'grid':'none'};gap:9px;">
        <div class="field"><label>Maxillary Site</label>
          <div class="toggle-group">
            ${['Alveolar Buccal','Alveolar Palatal','Mid-palatal suture','Para-median palatal','Infra-zygomatic crest (IZC)'].map(s=>
              `<label><input type="radio" name="${fn('maxSite')}" value="${s}" ${sc.maxSite===s?'checked':''} onchange="tadMaxSiteChange(${idx},this.value)"><span>${s}</span></label>`
            ).join('')}
          </div>
        </div>
        <div id="${fid('max-teeth-wrap')}" style="display:${(sc.maxSite==='Alveolar Buccal'||sc.maxSite==='Alveolar Palatal')?'block':'none'};">
          <div style="background:var(--grey-50);border:1.5px solid var(--teal-mid);border-radius:9px;padding:11px 13px;">
            <div class="sub-title" style="margin-bottom:8px;">Between Which Teeth — Upper</div>
            <div id="${fid('max-tooth-row')}"></div>
            <div style="font-size:0.74rem;color:var(--grey-500);margin-top:6px;">Selected: <span id="${fid('max-tooth-sel')}" style="font-weight:700;color:var(--teal);">${sc.maxTeeth.length?sc.maxTeeth.map(n=>toothLabel(n)).join(' & '):'—'}</span></div>
            <div class="field" style="margin-top:8px;"><label>Side</label>
              <div class="toggle-group">${radioOpts('maxSide',[['Right','Right'],['Left','Left'],['Bilateral','Bilateral']],sc.maxSide)}</div>
            </div>
          </div>
        </div>
        <div id="${fid('izc-wrap')}" style="display:${sc.maxSite==='Infra-zygomatic crest (IZC)'?'block':'none'};">
          <div style="background:var(--grey-50);border:1.5px solid var(--teal-mid);border-radius:9px;padding:11px 13px;">
            <div class="field"><label>IZC Side</label>
              <div class="toggle-group">${radioOpts('izcSide',[['Right IZC','Right'],['Left IZC','Left'],['Bilateral IZC','Bilateral']],sc.izcSide)}</div>
            </div>
            <div class="field" style="margin-top:8px;"><label>Vertical Position</label>
              <div class="toggle-group">${radioOpts('izcVert',[['High (above mucogingival junction)','High'],['Low (near mucogingival junction)','Low']],sc.izcVert)}</div>
            </div>
          </div>
        </div>
        <div id="${fid('palatal-wrap')}" style="display:${(sc.maxSite==='Mid-palatal suture'||sc.maxSite==='Para-median palatal')?'block':'none'};">
          <div style="background:var(--grey-50);border:1.5px solid var(--teal-mid);border-radius:9px;padding:11px 13px;">
            <div class="field"><label>Palatal Position (A-P)</label>
              <div class="toggle-group">${radioOpts('palatalAP',[['Anterior palate (3-5mm from incisive foramen)','Anterior'],['Middle palate','Middle'],['Posterior palate','Posterior']],sc.palatalAP)}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Mandible -->
      <div id="${fid('mand-wrap')}" style="display:${sc.jaw==='Mandible'?'grid':'none'};gap:9px;">
        <div class="field"><label>Mandibular Site</label>
          <div class="toggle-group">
            ${['Buccal Alveolar','Mandibular Buccal Shelf (MBS)','Retromolar area'].map(s=>
              `<label><input type="radio" name="${fn('mandSite')}" value="${s}" ${sc.mandSite===s?'checked':''} onchange="tadMandSiteChange(${idx},this.value)"><span>${s}</span></label>`
            ).join('')}
          </div>
        </div>
        <div id="${fid('mand-teeth-wrap')}" style="display:${sc.mandSite==='Buccal Alveolar'?'block':'none'};">
          <div style="background:var(--grey-50);border:1.5px solid var(--teal-mid);border-radius:9px;padding:11px 13px;">
            <div class="sub-title" style="margin-bottom:8px;">Between Which Teeth — Lower</div>
            <div id="${fid('mand-tooth-row')}"></div>
            <div style="font-size:0.74rem;color:var(--grey-500);margin-top:6px;">Selected: <span id="${fid('mand-tooth-sel')}" style="font-weight:700;color:var(--teal);">${sc.mandTeeth.length?sc.mandTeeth.map(n=>toothLabel(n)).join(' & '):'—'}</span></div>
            <div class="field" style="margin-top:8px;"><label>Side</label>
              <div class="toggle-group">${radioOpts('mandSide',[['Right','Right'],['Left','Left'],['Bilateral','Bilateral']],sc.mandSide)}</div>
            </div>
          </div>
        </div>
        <div id="${fid('mand-other-wrap')}" style="display:${(sc.mandSite==='Mandibular Buccal Shelf (MBS)'||sc.mandSite==='Retromolar area')?'block':'none'};">
          <div style="background:var(--grey-50);border:1.5px solid var(--teal-mid);border-radius:9px;padding:11px 13px;">
            <div class="field"><label>Side</label>
              <div class="toggle-group">${radioOpts('mandOtherSide',[['Right','Right'],['Left','Left'],['Bilateral','Bilateral']],sc.mandOtherSide)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="field"><label>Site Notes</label>
        <input type="text" id="${fid('siteNotes')}" value="${v('siteNotes')}" placeholder="Angulation, depth, additional details...">
      </div>

      <!-- SPECS -->
      <div class="sub-title" style="color:${color};margin-top:4px;">🔬 Screw Specifications</div>
      <div class="grid-3">
        <div class="field"><label>Diameter</label><div class="toggle-group">${radioOpts('diameter',[['1.4 mm','1.4 mm'],['1.6 mm','1.6 mm'],['1.8 mm','1.8 mm'],['2.0 mm','2.0 mm']],sc.diameter)}</div></div>
        <div class="field"><label>Length</label><div class="toggle-group">${radioOpts('length',[['6 mm','6 mm'],['8 mm','8 mm'],['10 mm','10 mm'],['12 mm','12 mm'],['14 mm','14 mm']],sc.length)}</div></div>
        <div class="field"><label>Head Type</label><div class="toggle-group">${radioOpts('head',[['Bracket-like head','Bracket-like'],['Button head','Button'],['Cross-slot head','Cross-slot']],sc.head)}</div></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Brand</label><div class="toggle-group">${radioOpts('brand',[['AbsoAnchor','AbsoAnchor'],['Infinitas','Infinitas'],['TOMAS','TOMAS'],['Orthoimplant','Orthoimplant'],['Other','Other']],sc.brand)}</div></div>
        <div class="field"><label>Purpose</label><div class="toggle-group">
          ${[['anch','Anchorage'],['intr','Intrusion'],['dist','Distalization'],['retr','En-masse retraction'],['molar','Molar uprighting'],['midline','Midline correction'],['other','Other']].map(([k,l])=>
            `<label><input type="checkbox" id="${fid('p_'+k)}" ${sc.purposes.includes(k)?'checked':''}><span>${l}</span></label>`
          ).join('')}
        </div></div>
      </div>

      <!-- PROCEDURE -->
      <div class="sub-title" style="color:${color};margin-top:4px;">💉 Clinical Procedure</div>
      <div class="grid-2">
        <div class="field"><label>Anaesthesia</label><div class="toggle-group">
          ${radioOpts('anaes',[
            ['Infiltration — Lidocaine 2% with Epinephrine 1:80,000','Lidocaine 2% + Epi 1:80k'],
            ['Infiltration — Articaine 4% with Epinephrine 1:100,000','Articaine 4% + Epi 1:100k'],
            ['Infiltration — Mepivacaine 3% (no vasoconstrictor)','Mepivacaine 3%'],
            ['Topical anaesthesia only','Topical only'],
            ['Palatal injection — Greater palatine block','Greater palatine block'],
            ['IANB — Inferior alveolar nerve block','IANB']
          ],sc.anaes)}
        </div></div>
        <div class="field"><label>Pilot Hole</label><div class="toggle-group">
          ${radioOpts('pilot',[['No pilot hole — freehand insertion','No pilot hole'],['Pilot hole drilled — slow-speed handpiece','Pilot hole drilled'],['Tissue punch used','Tissue punch']],sc.pilot)}
        </div></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Insertion Torque</label>
          <div class="toggle-group">${radioOpts('torque',[['Low torque — smooth insertion','🟢 Low — smooth'],['Moderate torque — slight resistance','🟡 Moderate'],['High torque — significant resistance','🔴 High']],sc.torque)}</div>
          <div style="background:var(--teal-light);border:1px solid var(--teal-mid);border-radius:7px;padding:7px 10px;font-size:0.74rem;color:var(--teal);margin-top:6px;">💡 High torque → better stability but higher bone stress.</div>
        </div>
        <div class="field"><label>Primary Stability</label><div class="toggle-group">
          ${radioOpts('stability',[['Stable — no mobility','✅ Stable'],['Slightly mobile — monitor','⚠️ Slightly mobile'],['Mobile — repositioned','❌ Repositioned'],['Mobile — removed','❌ Removed']],sc.stability)}
        </div></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Insertion Angle</label><div class="toggle-group">
          ${radioOpts('angle',[['30–40° (recommended alveolar)','30–40° (alveolar)'],['60–70° (recommended palatal)','60–70° (palatal)'],['70–80° (IZC / MBS)','70–80° (IZC/MBS)'],['90° (perpendicular)','90°']],sc.angle)}
        </div></div>
        <div class="field"><label>Post-insertion X-ray</label><div class="toggle-group">
          ${radioOpts('xray',[['Taken — clear of root structures','✅ Clear of roots'],['Taken — proximity to root noted, acceptable','⚠️ Proximity — acceptable'],['Taken — repositioned due to root proximity','❌ Repositioned'],['Not taken at this visit','Not taken']],sc.xray)}
        </div></div>
      </div>
      <div class="field"><label>Procedure Notes</label>
        <textarea id="${fid('procNotes')}" placeholder="Complications, patient reaction, tissue condition...">${v('procNotes')}</textarea>
      </div>

      <!-- LOADING -->
      <div class="sub-title" style="color:${color};margin-top:4px;">⚡ Loading Protocol</div>
      <div class="grid-2">
        <div class="field"><label>Loading Timing</label><div class="toggle-group">
          ${radioOpts('loadingTime',[['Immediate loading — same visit','Immediate — same visit'],['Delayed loading — 2 weeks','Delayed — 2 weeks'],['Delayed loading — 4 weeks','Delayed — 4 weeks'],['Not loaded yet — passive only','Passive only']],sc.loadingTime)}
        </div></div>
        <div class="field"><label>Force Delivery Type</label><div class="toggle-group">
          ${radioOpts('forceType',[['Power chain','Power chain'],['NiTi closed coil spring','NiTi coil spring'],['Ligature wire (0.010″)','Ligature wire'],['Stainless steel chain','SS chain'],['Elastic thread','Elastic thread'],['TMA cantilever','TMA cantilever']],sc.forceType)}
        </div></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Force Magnitude</label><div class="toggle-group">
          ${radioOpts('forceMag',[['50–100 g','50–100 g'],['100–150 g','100–150 g'],['150–200 g','150–200 g'],['200–250 g','200–250 g'],['250–300 g','250–300 g'],['>300 g','>300 g']],sc.forceMag)}
        </div></div>
        <div class="field"><label>Force Direction</label><div class="toggle-group">
          ${radioOpts('forceDir',[['Intrusive','Intrusive'],['Retractive','Retractive'],['Distalizing','Distalizing'],['Mesialization','Mesialization'],['Extrusive','Extrusive'],['Multi-directional','Multi-directional']],sc.forceDir)}
        </div></div>
      </div>
      <div class="field"><label>Loading Notes</label>
        <textarea id="${fid('loadingNotes')}" placeholder="Mechanics, attachment points, force vectors...">${v('loadingNotes')}</textarea>
      </div>

    </div>
  </div>`;

  // Build mini tooth charts if needed
  if (sc.maxSite === 'Alveolar Buccal' || sc.maxSite === 'Alveolar Palatal') {
    const set = new Set(sc.maxTeeth);
    buildMiniChart(fid('max-tooth-row'), set, () => {
      sc.maxTeeth = [...set];
      const lbl = document.getElementById(fid('max-tooth-sel'));
      if (lbl) lbl.textContent = sc.maxTeeth.length ? sc.maxTeeth.map(n=>toothLabel(n)).join(' & ') : '—';
    }, upperTeeth);
  }
  if (sc.mandSite === 'Buccal Alveolar') {
    const set = new Set(sc.mandTeeth);
    buildMiniChart(fid('mand-tooth-row'), set, () => {
      sc.mandTeeth = [...set];
      const lbl = document.getElementById(fid('mand-tooth-sel'));
      if (lbl) lbl.textContent = sc.mandTeeth.length ? sc.mandTeeth.map(n=>toothLabel(n)).join(' & ') : '—';
    }, lowerTeeth);
  }
}

function tadJawChange(idx, val) {
  tadScrews[idx].jaw = val;
  const fid = f => `tad_${idx}_${f}`;
  const mxW = document.getElementById(fid('max-wrap'));
  const mnW = document.getElementById(fid('mand-wrap'));
  if (mxW) mxW.style.display = val==='Maxilla'  ? 'grid' : 'none';
  if (mnW) mnW.style.display = val==='Mandible' ? 'grid' : 'none';
}

function tadMaxSiteChange(idx, val) {
  tadScrews[idx].maxSite = val;
  const fid = f => `tad_${idx}_${f}`;
  const isAlv = val==='Alveolar Buccal'||val==='Alveolar Palatal';
  const isIZC = val==='Infra-zygomatic crest (IZC)';
  const isPal = val==='Mid-palatal suture'||val==='Para-median palatal';
  document.getElementById(fid('max-teeth-wrap')).style.display = isAlv ? 'block':'none';
  document.getElementById(fid('izc-wrap')).style.display       = isIZC ? 'block':'none';
  document.getElementById(fid('palatal-wrap')).style.display   = isPal ? 'block':'none';
  if (isAlv && !document.getElementById(fid('max-tooth-row')).children.length) {
    const set = new Set(tadScrews[idx].maxTeeth);
    buildMiniChart(fid('max-tooth-row'), set, () => {
      tadScrews[idx].maxTeeth = [...set];
      const lbl = document.getElementById(fid('max-tooth-sel'));
      if (lbl) lbl.textContent = tadScrews[idx].maxTeeth.length ? tadScrews[idx].maxTeeth.map(n=>toothLabel(n)).join(' & ') : '—';
    }, upperTeeth);
  }
}

function tadMandSiteChange(idx, val) {
  tadScrews[idx].mandSite = val;
  const fid = f => `tad_${idx}_${f}`;
  const isBuc = val==='Buccal Alveolar';
  document.getElementById(fid('mand-teeth-wrap')).style.display = isBuc  ? 'block':'none';
  document.getElementById(fid('mand-other-wrap')).style.display = !isBuc ? 'block':'none';
  if (isBuc && !document.getElementById(fid('mand-tooth-row')).children.length) {
    const set = new Set(tadScrews[idx].mandTeeth);
    buildMiniChart(fid('mand-tooth-row'), set, () => {
      tadScrews[idx].mandTeeth = [...set];
      const lbl = document.getElementById(fid('mand-tooth-sel'));
      if (lbl) lbl.textContent = tadScrews[idx].mandTeeth.length ? tadScrews[idx].mandTeeth.map(n=>toothLabel(n)).join(' & ') : '—';
    }, lowerTeeth);
  }
}

function tadCollectScrew(idx) {
  const sc = tadScrews[idx];
  if (!sc) return;
  const container = document.getElementById('tad-screws-container');
  if (!container) return;
  const fid = f => `tad_${idx}_${f}`;
  const fn  = f => `tad_${idx}_${f}`;
  const rv  = name => { const el = container.querySelector(`[name="${name}"]:checked`); return el?el.value:''; };
  sc.label          = document.getElementById(fid('label'))?.value || sc.label;
  sc.jaw            = rv(fn('jaw'));
  sc.maxSite        = rv(fn('maxSite'));
  sc.mandSite       = rv(fn('mandSite'));
  sc.maxSide        = rv(fn('maxSide'));
  sc.mandSide       = rv(fn('mandSide'));
  sc.mandOtherSide  = rv(fn('mandOtherSide'));
  sc.izcSide        = rv(fn('izcSide'));
  sc.izcVert        = rv(fn('izcVert'));
  sc.palatalAP      = rv(fn('palatalAP'));
  sc.siteNotes      = document.getElementById(fid('siteNotes'))?.value||'';
  sc.diameter       = rv(fn('diameter'));
  sc.length         = rv(fn('length'));
  sc.head           = rv(fn('head'));
  sc.brand          = rv(fn('brand'));
  sc.purposes       = ['anch','intr','dist','retr','molar','midline','other'].filter(k=>document.getElementById(fid('p_'+k))?.checked);
  sc.anaes          = rv(fn('anaes'));
  sc.pilot          = rv(fn('pilot'));
  sc.torque         = rv(fn('torque'));
  sc.stability      = rv(fn('stability'));
  sc.angle          = rv(fn('angle'));
  sc.xray           = rv(fn('xray'));
  sc.procNotes      = document.getElementById(fid('procNotes'))?.value||'';
  sc.loadingTime    = rv(fn('loadingTime'));
  sc.forceType      = rv(fn('forceType'));
  sc.forceMag       = rv(fn('forceMag'));
  sc.forceDir       = rv(fn('forceDir'));
  sc.loadingNotes   = document.getElementById(fid('loadingNotes'))?.value||'';
}

// ══════════════════════════════════════════════════════════════
// REFERRED PATIENT — helper functions
// ══════════════════════════════════════════════════════════════

// Extraction chart for referred tab
const refExtChartSet = new Set();

function toggleRefExtChart() {
  const val  = document.querySelector('[name="ref-prev-ext"]:checked')?.value || '';
  const wrap = document.getElementById('ref-ext-chart-wrap');
  if (!wrap) return;
  if (val === 'Other') {
    wrap.style.display = '';
    const upperRow = document.getElementById('ref-ext-chart-upper');
    const lowerRow = document.getElementById('ref-ext-chart-lower');
    if (upperRow && !upperRow.children.length) buildRefExtRow(upperRow, upperTeeth);
    if (lowerRow && !lowerRow.children.length) buildRefExtRow(lowerRow, lowerTeeth);
  } else {
    wrap.style.display = 'none';
  }
}

function buildRefExtRow(rowEl, teeth) {
  rowEl.innerHTML = '';
  teeth.forEach((num, i) => {
    if (i === 8) {
      const sp = document.createElement('div');
      sp.style.cssText = 'width:4px;border-left:2px dashed var(--gold);margin:0 1px;flex-shrink:0;';
      rowEl.appendChild(sp);
    }
    const btn = document.createElement('div');
    btn.className = 'mini-tooth' + (refExtChartSet.has(num) ? ' selected' : '');
    btn.textContent = toothLabel(num);
    btn.dataset.fdi = num;
    btn.onclick = () => {
      const n = parseInt(btn.dataset.fdi);
      if (refExtChartSet.has(n)) refExtChartSet.delete(n);
      else refExtChartSet.add(n);
      btn.classList.toggle('selected');
      const lbl = document.getElementById('ref-ext-chart-selected');
      if (lbl) {
        const sorted = [...refExtChartSet].sort((a,b)=>a-b).map(n=>toothLabel(n));
        lbl.textContent = sorted.length ? sorted.join(', ') : '—';
      }
    };
    rowEl.appendChild(btn);
  });
}

function updateRefDecision() {
  const val = document.querySelector('[name="ref-decision"]:checked')?.value || '';
  const detail = document.getElementById('ref-decision-detail');
  if (!detail) return;
  const showDetail = val && val !== 'Continue treatment — original plan appropriate';
  detail.style.display = showDetail ? '' : 'none';
}

// ══════════════════════════════════════════════════════════════
// INTERDISCIPLINARY REFERRAL — helper functions
// ══════════════════════════════════════════════════════════════

const rflChartSet = new Set();

function initRflChart() {
  const upperRow = document.getElementById('rfl-chart-upper');
  const lowerRow = document.getElementById('rfl-chart-lower');
  if (!upperRow || upperRow.children.length) return;

  function buildRow(rowEl, teeth) {
    teeth.forEach((num, i) => {
      if (i === 8) {
        const sp = document.createElement('div');
        sp.style.cssText = 'width:4px;border-left:2px dashed var(--gold);margin:0 1px;flex-shrink:0;';
        rowEl.appendChild(sp);
      }
      const btn = document.createElement('div');
      btn.className = 'mini-tooth' + (rflChartSet.has(num) ? ' selected' : '');
      btn.textContent = toothLabel(num);
      btn.dataset.fdi = String(num);
      rowEl.appendChild(btn);
    });
  }

  buildRow(upperRow, upperTeeth);
  buildRow(lowerRow, lowerTeeth);
}

// Event delegation for rfl chart — avoids stale closures and survives DOM updates
document.addEventListener('click', function(e) {
  const btn = e.target.closest('.mini-tooth');
  if (!btn) return;
  const panel = btn.closest('#panel-referral');
  if (!panel) return;
  const num = parseInt(btn.dataset.fdi);
  if (isNaN(num)) return;
  if (rflChartSet.has(num)) rflChartSet.delete(num);
  else rflChartSet.add(num);
  btn.classList.toggle('selected', rflChartSet.has(num));
  const lbl = document.getElementById('rfl-chart-selected');
  if (lbl) {
    const sorted = [...rflChartSet].sort((a, b) => a - b).map(n => toothLabel(n));
    lbl.textContent = sorted.length ? sorted.join(', ') : '—';
  }
});


// ══════════════════════════════════════════════════════════════
// RETENTION FOLLOW-UP — helper functions
// ══════════════════════════════════════════════════════════════

const retChartSets = {
  upper: new Set(),
  lower: new Set(),
};

function toggleRetChart(arch) {
  const integrityVal = document.querySelector(`[name="ret-fr-${arch}-integrity"]:checked`)?.value || '';
  const wrap = document.getElementById(`ret-chart-${arch}-wrap`);
  if (!wrap) return;
  const needsChart = integrityVal === 'Partial debond'
    || integrityVal === 'Complete debond — retainer detached'
    || integrityVal === 'Wire fracture'
    || integrityVal === 'Wire distortion noted';
  wrap.style.display = needsChart ? '' : 'none';
  if (needsChart) {
    const rowEl = document.getElementById(`ret-chart-${arch}-row`);
    if (rowEl && !rowEl.children.length) {
      const teeth = arch === 'upper' ? upperTeeth : lowerTeeth;
      buildMiniChart(`ret-chart-${arch}-row`, retChartSets[arch], () => {
        const lbl = document.getElementById(`ret-chart-${arch}-selected`);
        if (lbl) lbl.textContent = selectedLabel(retChartSets[arch]);
      }, teeth);
    }
  }
}

function updateRetDecision() {
  const val = document.querySelector('[name="ret-decision"]:checked')?.value || '';
  const dischargeWrap = document.getElementById('ret-discharge-wrap');
  if (!dischargeWrap) return;
  dischargeWrap.style.display = val.startsWith('Discharge') ? '' : 'none';
}

window.addEventListener('storage', e => {
  // FIX: handle ortho_notation FIRST to ensure it's set before applyAdminSchema reads it
  if (e.key === 'ortho_notation' && e.newValue) {
    setNotation(e.newValue);
  }
  // When full schema is saved/updated, reapply everything
  // applyAdminSchema now reads ortho_notation (not schema.notation) so it won't override
  if (e.key === 'ortho_admin_update') applyAdminSchema();
});

// ══════════════════════════════════════════════════════════════
// AUTO-SAVE & UNSAVED CHANGES TRACKING
// ══════════════════════════════════════════════════════════════

// Track which tabs have unsaved changes
const unsavedTabs = new Set();
const ALL_TABS = ['exam','plan','bond','fu-fixed','fu-aligner','fu-gmd','emergency','debond','tad'];

// Mark current tab as having unsaved changes
function markUnsaved() {
  if (unsavedTabs.has(currentTab)) return; // already marked
  unsavedTabs.add(currentTab);
  const btn = document.getElementById('tbtn-' + currentTab);
  if (btn) btn.classList.add('has-unsaved');
}

// Clear unsaved mark for a tab (called after save)
function markSaved(tab) {
  unsavedTabs.delete(tab);
  const btn = document.getElementById('tbtn-' + tab);
  if (btn) btn.classList.remove('has-unsaved');
}

// Show the autosave indicator
function showAutosaveIndicator(state, msg) {
  const el   = document.getElementById('autosave-indicator');
  const text = document.getElementById('autosave-text');
  if (!el || !text) return;
  el.className = 'autosave-indicator visible ' + state;
  text.textContent = msg;
}

function hideAutosaveIndicator() {
  const el = document.getElementById('autosave-indicator');
  if (el) el.className = 'autosave-indicator';
}

// Silent auto-save for a single tab (uses the SAME collector as manual save)
function autoSaveTab(tab) {
  if (persistTab(tab)) markSaved(tab);
}

// Auto-save all tabs that have unsaved changes
function runAutoSave() {
  const dirty = [...unsavedTabs];
  if (dirty.length === 0) return;

  showAutosaveIndicator('saving', 'جاري الحفظ التلقائي...');

  // Small delay so indicator appears before heavy work
  setTimeout(() => {
    dirty.forEach(tab => autoSaveTab(tab));
    showAutosaveIndicator('saved', '✓ تم الحفظ التلقائي');
    setTimeout(hideAutosaveIndicator, 2200);
  }, 120);
}

// Listen for ANY change in the page, mark the current tab dirty and
// schedule a debounced auto-save (1.5 s after the last change).
let autoSaveTimer = null;
function scheduleAutoSave() {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(runAutoSave, 1500);
}
function onAnyChange() {
  markUnsaved();
  scheduleAutoSave();
}

document.addEventListener('input',  onAnyChange);
document.addEventListener('change', onAnyChange);
// Charts, pills, chips and buttons change state WITHOUT firing input/change,
// so those edits used to be missed by auto-save entirely.
document.addEventListener('click', e => {
  const t = e.target;
  if (!t || !t.closest) return;
  if (!t.closest('.tab-panel') || t.closest('.section-header')) return;
  onAnyChange();
});

// Immediate, silent save of everything dirty (used when the page is hidden/closed)
function flushAutoSave() {
  clearTimeout(autoSaveTimer);
  [...unsavedTabs].forEach(tab => autoSaveTab(tab));
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushAutoSave();
});
window.addEventListener('pagehide', flushAutoSave);

// Override saveCurrentForm to also clear unsaved mark
const _origSave = saveCurrentForm;
saveCurrentForm = function() {
  _origSave();
  markSaved(currentTab);
};

// Override clearCurrentForm to also clear unsaved mark
const _origClear = clearCurrentForm;
clearCurrentForm = function() {
  _origClear();
  markSaved(currentTab);
};

// Run auto-save every 60 seconds
setInterval(runAutoSave, 60_000);

// ── beforeunload — changes are saved silently (no browser prompt needed) ──
window.addEventListener('beforeunload', flushAutoSave);

// ── Keyboard Shortcuts ────────────────────────────────────────────────
// Ctrl/Cmd+S  → Save draft
// Ctrl/Cmd+P  → Print
// Ctrl/Cmd+K  → Copy summary
// Ctrl/Cmd+→  → Next tab
// Ctrl/Cmd+←  → Previous tab
document.addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return;
  switch(e.key) {
    case 's': e.preventDefault(); saveCurrentForm();    break;
    case 'p': e.preventDefault(); printSummary();       break;
    case 'k': e.preventDefault(); copyCurrentSummary(); break;
    case 'ArrowRight': e.preventDefault(); cycleTab(1);  break;
    case 'ArrowLeft':  e.preventDefault(); cycleTab(-1); break;
  }
});

function cycleTab(dir) {
  const tabIds = ['exam','plan','bond','fu-fixed','fu-aligner','fu-gmd','emergency','debond','tad','referred','retention','referral'];
  const cur = tabIds.indexOf(currentTab);
  const next = (cur + dir + tabIds.length) % tabIds.length;
  switchTab(tabIds[next]);
}

// ── Init ───────────────────────────────────────────────────────────────
(function init(){
  const today = new Date().toISOString().split('T')[0];
  document.querySelectorAll('input[type="date"]').forEach(el=>el.value=today);

  // Default: all aseptic checkboxes checked
  ['aseptic-confirm','bond-aseptic','fuf-aseptic','fua-aseptic','em-aseptic','db-aseptic','ref-aseptic','ret-aseptic'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.checked=true;
  });

  applyAdminSchema();

  // Event delegation: استمع لكل التغييرات في document بدلاً من inline handlers
  // هذا يضمن عمل الـ handlers حتى بعد إعادة بناء الـ DOM من applyAdminSchema
  document.addEventListener('change', e => {
    const name = e.target.name;
    const id   = e.target.id;

    // Occlusal cant visibility
    if (name === 'occCant') updateOccCantVisibility();

    // Referred patient decision & extraction chart
    if (name === 'ref-decision')  updateRefDecision();
    if (name === 'ref-prev-ext')  toggleRefExtChart();

    // Retention follow-up
    if (name === 'ret-fr-upper-integrity') toggleRetChart('upper');
    if (name === 'ret-fr-lower-integrity') toggleRetChart('lower');
    if (name === 'ret-decision')           updateRetDecision();

    // GMD category & appliance type
    if (name === 'gmd-category')        updateGmdCategory();
    if (name === 'gmd-removable-type' || name === 'gmd-fixed-type') updateGmdDetailSection();
    if (name === 'gmd-cs-stage')        highlightCS();
    if (name === 'fug-decision')        updateGmdDecision();

    // Extraction chart
    if (name === 'plan-ext')            toggleExtChart();

    // IPR contact chart (Aligner Follow-Up)
    if (name && name.endsWith('-ipr') && IPR_CFG[name.split('-')[0]]) iprRender(name.split('-')[0]);

    // TAD status
    if (id === 'fuf-has-tad')           toggleTadStatus('fuf');
    if (id === 'fua-has-tad')           toggleTadStatus('fua');

    // Appliance cards
    if (name === 'plan-appliance-type') updateApplianceCard();
    if (name === 'bond-type')           updateBondCard();

    // Bond summary
    if (name === 'bond-arch' || name === 'bond-rx' || name === 'bond-brand') updateBondSummary();

    // Aligner progress
    if (id === 'fua-current-aligner' || id === 'fua-total-aligners') updateAlignerProgress();

    // Elastic config
    if (name === 'bond-elastic-config') toggleElasticConfig('bond');
    if (name === 'fuf-elastic-config')  toggleElasticConfig('fuf');
    if (name === 'fua-elastic-config')  toggleElasticConfig('fua');

    // Ligature charts
    if (id === 'fuf-lig-upper-short' || id === 'fuf-lig-upper-fig8') toggleLigChart('upper');
    if (id === 'fuf-lig-lower-short' || id === 'fuf-lig-lower-fig8') toggleLigChart('lower');

    // Aux wire
    if (id === 'fuf-aux-wire-upper-en') toggleAuxWire('upper');
    if (id === 'fuf-aux-wire-lower-en') toggleAuxWire('lower');

    // GMD Follow-up calculations
    if (id === 'fug-oj-now' || id === 'fug-ob-now' || id === 'fug-lfh-now') calcGmdChange();
  });

  // input event للـ aligner progress (number inputs)
  document.addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'fua-current-aligner' || id === 'fua-total-aligners') updateAlignerProgress();
    if (id === 'fug-oj-now' || id === 'fug-ob-now' || id === 'fug-lfh-now') calcGmdChange();
  });
  ['exam','plan','bond','fu-fixed','fu-aligner','fu-gmd','emergency','debond','tad','referred','retention','referral'].forEach(loadForm);
  updateApplianceCard();
  updateBondCard();
  updateProgress();

  // Default: all aseptic checkboxes checked (including tad)
  ['aseptic-confirm','bond-aseptic','fuf-aseptic','fua-aseptic','fug-aseptic','em-aseptic','db-aseptic','tad-aseptic','ref-aseptic','ret-aseptic'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.checked=true;
  });

  // Initialize TAD with one screw by default
  if (tadScrews.length === 0) tadAddScrew();

  // Show last autosave time if available
  const lastSave = localStorage.getItem('ortho_v4_autosave_time');
  if (lastSave) {
    const diff = Math.round((Date.now() - parseInt(lastSave)) / 60000);
    if (diff < 60) {
      showAutosaveIndicator('saved', `✓ آخر حفظ: منذ ${diff === 0 ? 'أقل من دقيقة' : diff + ' دقيقة'}`);
      setTimeout(hideAutosaveIndicator, 3000);
    }
  }
})();
// ══════════════════════════════════════════════════════════════
// PWA — Service Worker + Install Prompt
// ══════════════════════════════════════════════════════════════
// ── PWA Service Worker Registration ───────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' })
    .then(reg => {
      console.log('EasyOrtho SW registered:', reg.scope);
      // Check for updates every 10 minutes
      setInterval(() => reg.update(), 10 * 60 * 1000);
      
      // When a new SW is waiting, offer the user a refresh
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner();
          }
        });
      });
    })
    .catch(err => console.warn('SW registration failed (offline mode disabled):', err));

  // Listen for SW_UPDATED message (sent after activation)
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'SW_UPDATED') showUpdateBanner();
  });
}

function showUpdateBanner() {
  // Don't show twice
  if (document.getElementById('update-banner')) return;
  const banner = document.createElement('div');
  banner.id = 'update-banner';
  banner.style.cssText = `
    position:fixed; bottom:70px; left:50%; transform:translateX(-50%);
    background:#1a5c3a; color:white; padding:10px 18px; border-radius:10px;
    font-size:0.84rem; font-weight:600; z-index:99999; display:flex;
    align-items:center; gap:12px; box-shadow:0 4px 20px rgba(0,0,0,0.3);
    animation:slideUp 0.3s ease;
  `;
  banner.innerHTML = `
    <span>🔄 تحديث جديد متاح</span>
    <button onclick="window.location.reload()" style="
      background:white; color:#1a5c3a; border:none; border-radius:6px;
      padding:4px 12px; font-weight:700; cursor:pointer; font-size:0.8rem;">
      تحديث الآن
    </button>
    <button onclick="this.parentElement.remove()" style="
      background:transparent; color:rgba(255,255,255,0.6); border:none;
      cursor:pointer; font-size:1rem; padding:0 4px;">✕</button>
  `;
  const style = document.createElement('style');
  style.textContent = '@keyframes slideUp{from{transform:translateX(-50%) translateY(20px);opacity:0}to{transform:translateX(-50%) translateY(0);opacity:1}}';
  document.head.appendChild(style);
  document.body.appendChild(banner);
  // Auto-dismiss after 15 seconds
  setTimeout(() => banner?.remove(), 15000);
}

// ── PWA Install Prompt ─────────────────────────────────────────────────
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const installBtn = document.createElement('button');
  installBtn.id = 'pwa-install-btn';
  installBtn.className = 'btn btn-ghost btn-sm';
  installBtn.innerHTML = '📲 Install App';
  installBtn.title = 'Install EasyOrtho as an app on this device';
  installBtn.style.cssText = 'color:rgba(201,168,76,0.8);border-color:rgba(201,168,76,0.3);animation:pulse-gold 2s infinite;';
  installBtn.onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') installBtn.remove();
    deferredInstallPrompt = null;
  };
  const style = document.createElement('style');
  style.textContent = `@keyframes pulse-gold{0%,100%{box-shadow:0 0 0 0 rgba(201,168,76,0.3)}50%{box-shadow:0 0 0 6px rgba(201,168,76,0)}}`;
  document.head.appendChild(style);
  const headerActions = document.querySelector('.header-right');
  if (headerActions) headerActions.prepend(installBtn);
});

window.addEventListener('appinstalled', () => {
  const btn = document.getElementById('pwa-install-btn');
  if (btn) btn.remove();
  deferredInstallPrompt = null;
});
