import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';

const SOURCES = [
  { area: 'physics', file: 'physics.html', wikiPage: 'Physics_research' },
  { area: 'society', file: 'society.html', wikiPage: 'Society_research' },
  { area: 'engineering', file: 'engineering.html', wikiPage: 'Engineering_research' },
];

function cleanText(text) {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function detectKind(colorRaw, subcategory) {
  const c = (colorRaw || '').trim().toLowerCase();
  if (c === 'green' || c === '#008000') return 'starter';
  if (c === '#ce7c00') return 'acquisition';
  if (c === '#8900ce') return 'rare';
  if (c === '#d30000') return 'dangerous';
  if (c === '#0078ce') return 'repeatable';
  if (/event|precursor/i.test(subcategory || '')) return 'acquisition';
  return 'standard';
}

function normalizeWikiHref(href) {
  if (!href) return '';
  return href
    .replace(/^https?:\/\/stellaris\.paradoxwikis\.com/i, '')
    .replace(/^file:\/\/\/.*\/(physics|society|engineering)\.html/i, (_, area) => {
      const cap = area.charAt(0).toUpperCase() + area.slice(1).toLowerCase();
      return `/${cap}_research`;
    });
}

function extractListItems($, $cell) {
  if (!$cell || $cell.length === 0) return [];
  const items = [];
  const $lis = $cell.find('li');
  if ($lis.length > 0) {
    $lis.each((_, li) => {
      const $li = $(li);
      const $clone = $li.clone();
      $clone.find('ul').remove();
      const text = cleanText($clone.text());
      if (text) {
        const links = [];
        $clone.find('a[href]').each((__, a) => {
          links.push({
            href: normalizeWikiHref($(a).attr('href') || ''),
            title: $(a).attr('title') || '',
            text: cleanText($(a).text()),
          });
        });
        items.push({ text, links });
      }
    });
  } else {
    const html = $cell.html() || '';
    const parts = html.split(/<br\s*\/?>/i);
    for (const part of parts) {
      const $part = cheerio.load(`<div>${part}</div>`);
      const text = cleanText($part('div').text());
      if (text) {
        const links = [];
        $part('a[href]').each((_, a) => {
          links.push({
            href: normalizeWikiHref($part(a).attr('href') || ''),
            title: $part(a).attr('title') || '',
            text: cleanText($part(a).text()),
          });
        });
        items.push({ text, links });
      }
    }
  }
  return items;
}

function extractDlc($, $cell) {
  if (!$cell || $cell.length === 0) return [];
  const dlcs = new Set();
  $cell.find('a[title], img[alt]').each((_, el) => {
    const val = cleanText($(el).attr('title') || $(el).attr('alt') || '');
    if (val && !/\.png$/i.test(val)) {
      dlcs.add(val);
    } else if (val) {
      const cleaned = val.replace(/\.png$/i, '').replace(/_/g, ' ').trim();
      if (cleaned) dlcs.add(cleaned);
    }
  });
  if (dlcs.size === 0) {
    const txt = cleanText($cell.text());
    if (txt && txt !== '-' && txt !== '—') dlcs.add(txt);
  }
  return [...dlcs];
}

// Discover saved browser asset directories (*_files / *_fichiers)
const assetDirs = [];
for (const { area } of SOURCES) {
  for (const suffix of ['_files', '_fichiers']) {
    const candidate = path.resolve(process.cwd(), `${area}${suffix}`);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      assetDirs.push({ area, dir: candidate });
    }
  }
}

// Build case-insensitive file index across all asset directories
const assetFileIndex = new Map();
for (const { dir } of assetDirs) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (!fs.statSync(full).isFile()) continue;
    const key = entry.toLowerCase();
    if (!assetFileIndex.has(key)) {
      assetFileIndex.set(key, full);
    }
  }
}

const iconsOutDir = path.resolve(process.cwd(), 'public', 'icons', 'tech');
if (!fs.existsSync(iconsOutDir)) {
  fs.mkdirSync(iconsOutDir, { recursive: true });
}

const copiedIcons = new Set();

function resolveAndCopyIcon($, $iconCell, area) {
  if (!$iconCell || $iconCell.length === 0) return null;

  const $img = $iconCell.find('img').first();
  const $link = $iconCell.find('a[href]').first();
  const srcRaw = ($img.attr('src') || '').trim();
  const hrefRaw = normalizeWikiHref(($link.attr('href') || '').trim());

  const candidatePaths = [];

  if (srcRaw && !srcRaw.startsWith('http') && !srcRaw.startsWith('data:')) {
    const decoded = decodeURIComponent(srcRaw.replace(/^\.\//, ''));
    candidatePaths.push(path.resolve(process.cwd(), decoded));
    const base = path.basename(decoded);
    for (const suffix of ['_files', '_fichiers']) {
      candidatePaths.push(path.resolve(process.cwd(), `${area}${suffix}`, base));
    }
    const indexed = assetFileIndex.get(base.toLowerCase());
    if (indexed) candidatePaths.push(indexed);
  } else if (srcRaw) {
    try {
      const u = new URL(srcRaw);
      const base = decodeURIComponent(path.basename(u.pathname));
      const indexed = assetFileIndex.get(base.toLowerCase());
      if (indexed) candidatePaths.push(indexed);
    } catch {
      // ignore invalid url
    }
  }

  // Fallback: extract filename from /File:Tech_xxx.png
  const fileMatch = hrefRaw.match(/\/File:([^#?]+)/i);
  if (fileMatch) {
    const fname = decodeURIComponent(fileMatch[1]).replace(/\s+/g, '_');
    const indexed = assetFileIndex.get(fname.toLowerCase());
    if (indexed) candidatePaths.push(indexed);
  }

  let sourceFile = null;
  for (const p of candidatePaths) {
    if (p && fs.existsSync(p) && fs.statSync(p).isFile()) {
      sourceFile = p;
      break;
    }
  }

  if (!sourceFile) return null;

  // Clean filename (remove duplicate browser suffixes like " (1)" if any)
  const ext = path.extname(sourceFile) || '.png';
  const baseName = path
    .basename(sourceFile, ext)
    .replace(/\s*\(\d+\)$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  const cleanFileName = `${baseName}${ext.toLowerCase()}`;

  if (!copiedIcons.has(cleanFileName)) {
    fs.copyFileSync(sourceFile, path.join(iconsOutDir, cleanFileName));
    copiedIcons.add(cleanFileName);
  }

  return `icons/tech/${cleanFileName}`;
}

const rawTechs = [];
const seenIds = new Set();
let nonMildtableCount = 0;
let iconsFound = 0;
let iconsMissing = 0;

for (const { area, file, wikiPage } of SOURCES) {
  const filePath = path.resolve(process.cwd(), file);
  const html = fs.readFileSync(filePath, 'utf8');
  const $ = cheerio.load(html);

  let currentH2 = '';
  let currentH3 = '';
  let currentH4 = '';

  const $content = $('#mw-content-text .mw-parser-output');
  const $root = $content.length > 0 ? $content : $('body');

  $root.find('h2, h3, h4, table').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const $h = $(el).clone();
      $h.find('.mw-editsection').remove();
      const title = cleanText($h.text());
      if (tag === 'h2') {
        currentH2 = title;
        currentH3 = '';
        currentH4 = '';
      } else if (tag === 'h3') {
        currentH3 = title;
        currentH4 = '';
      } else {
        currentH4 = title;
      }
      return;
    }

    const $table = $(el);
    const cls = $table.attr('class') || '';
    if (!cls.includes('mildtable')) {
      nonMildtableCount++;
      return;
    }

    const $thead = $table.children('thead');
    const $tbody = $table.children('tbody');
    let $headerRow;
    let $dataRows;

    if ($thead.length > 0) {
      $headerRow = $thead.children('tr').first();
      $dataRows = $tbody.length > 0 ? $tbody.children('tr') : $table.children('tr');
    } else {
      const $allRows = $tbody.length > 0 ? $tbody.children('tr') : $table.children('tr');
      if ($allRows.length < 2) return;
      $headerRow = $allRows.first();
      $dataRows = $allRows.slice(1);
    }

    if ($dataRows.length === 0) return;

    const headers = [];
    $headerRow.children('th, td').each((__, cell) => {
      headers.push(cleanText($(cell).text()).toLowerCase());
    });

    const techIdx = headers.findIndex((h) => h.includes('technology'));
    if (techIdx === -1) return;

    const costIdx = headers.findIndex((h) => h === 'cost');
    const tierIdx = headers.findIndex((h) => h === 'tier');
    const effectsIdx = headers.findIndex((h) => h.includes('effect') || h.includes('unlock'));
    const prereqIdx = headers.findIndex((h) => h.includes('prerequisite') || h.includes('special project'));
    const weightIdx = headers.findIndex((h) => h.includes('weight'));
    const dlcIdx = headers.findIndex((h) => h === 'dlc');
    const empireIdx = headers.findIndex((h) => h === 'empire');

    const subcategory = [currentH3, currentH4].filter(Boolean).join(' — ');
    const isEventSection = /event technologies|precursor technologies/i.test(subcategory);

    $dataRows.each((__, row) => {
      const $row = $(row);
      const $tds = $row.children('td');
      if ($tds.length < 3) return;

      const icon = resolveAndCopyIcon($, $tds.eq(0), area);
      if (icon) iconsFound++;
      else iconsMissing++;

      const $nameCell = $tds.eq(techIdx);
      const $nameClone = $nameCell.clone();
      const description = cleanText($nameClone.find('.hidem').text());
      $nameClone.find('.hidem').remove();

      let colorStyle = '';
      $nameClone.find('span[style]').each((___, sp) => {
        const st = $(sp).attr('style') || '';
        const m = st.match(/color\s*:\s*([^;]+)/i);
        if (m && !colorStyle) colorStyle = m[1].trim();
      });

      const name = cleanText($nameClone.text());
      if (!name) return;

      const anchor = ($row.attr('id') || '').trim();
      let id = anchor ? `${area}:${anchor}` : `${area}:${slugify(name)}`;
      let suffix = 2;
      while (seenIds.has(id)) {
        id = `${area}:${anchor || slugify(name)}_${suffix++}`;
      }
      seenIds.add(id);

      const costRaw = costIdx >= 0 ? cleanText($tds.eq(costIdx).text()) : '';
      const costNum = /^\d+$/.test(costRaw.replace(/,/g, ''))
        ? Number(costRaw.replace(/,/g, ''))
        : null;

      const tierRaw = tierIdx >= 0 ? cleanText($tds.eq(tierIdx).text()) : '';
      const tierNum = /^[0-5]$/.test(tierRaw) ? Number(tierRaw) : null;

      const kind = detectKind(colorStyle, subcategory);

      const effects = effectsIdx >= 0
        ? extractListItems($, $tds.eq(effectsIdx)).map((i) => i.text)
        : [];

      const rawPrereqItems = prereqIdx >= 0
        ? extractListItems($, $tds.eq(prereqIdx))
        : [];

      const drawWeight = weightIdx >= 0 ? cleanText($tds.eq(weightIdx).text()) : '';
      const dlc = dlcIdx >= 0 ? extractDlc($, $tds.eq(dlcIdx)) : [];
      const empire = empireIdx >= 0 ? cleanText($tds.eq(empireIdx).text()) : '';

      const wikiUrl = anchor
        ? `https://stellaris.paradoxwikis.com/${wikiPage}#${anchor}`
        : `https://stellaris.paradoxwikis.com/${wikiPage}`;

      rawTechs.push({
        id,
        anchor,
        name,
        icon,
        description,
        area,
        category: currentH2 || 'General',
        subcategory,
        isEventSection,
        kind,
        tier: tierNum,
        tierRaw,
        cost: costNum,
        costRaw,
        effects,
        rawPrereqItems,
        drawWeight,
        dlc,
        empire,
        wikiUrl,
      });
    });
  });
}

// Build lookup indices to resolve tech prerequisites
const byAreaAndAnchor = new Map();
const byAnchor = new Map();
const byNameLower = new Map();

for (const t of rawTechs) {
  if (t.anchor) {
    byAreaAndAnchor.set(`${t.area}#${t.anchor.toLowerCase()}`, t.id);
    if (!byAnchor.has(t.anchor.toLowerCase())) {
      byAnchor.set(t.anchor.toLowerCase(), t.id);
    }
  }
  const nl = t.name.toLowerCase();
  if (!byNameLower.has(nl)) {
    byNameLower.set(nl, [t.id]);
  } else {
    byNameLower.get(nl).push(t.id);
  }
}

const allTechNames = [...byNameLower.keys()].sort((a, b) => b.length - a.length);

function pickBestCandidate(ids, currentArea) {
  if (!ids || ids.length === 0) return null;
  if (ids.length === 1) return ids[0];
  const sameArea = ids.find((id) => id.startsWith(`${currentArea}:`));
  return sameArea || ids[0];
}

function resolvePrereqItem(item, currentTech) {
  const matchedIds = new Set();
  const txt = item.text;
  const txtLower = txt.toLowerCase();

  for (const link of item.links) {
    const href = link.href || '';
    if (href.startsWith('/File:')) continue;

    const hashMatch = href.match(/(?:\/(Physics|Society|Engineering)_research)?#(.+)$/i);
    if (hashMatch) {
      const targetArea = (hashMatch[1] || currentTech.area).toLowerCase();
      const targetAnchor = decodeURIComponent(hashMatch[2]).toLowerCase();
      const hit =
        byAreaAndAnchor.get(`${targetArea}#${targetAnchor}`) ||
        byAnchor.get(targetAnchor);
      if (hit && hit !== currentTech.id) {
        matchedIds.add(hit);
        continue;
      }
    }

    const pathMatch = href.match(/^\/([^/#?:]+)$/);
    if (pathMatch) {
      const slug = decodeURIComponent(pathMatch[1]).toLowerCase();
      const hit =
        byAnchor.get(slug) ||
        pickBestCandidate(byNameLower.get(slug.replace(/_/g, ' ')), currentTech.area);
      if (hit && hit !== currentTech.id) {
        matchedIds.add(hit);
        continue;
      }
    }

    if (link.title) {
      const hit = pickBestCandidate(byNameLower.get(link.title.toLowerCase()), currentTech.area);
      if (hit && hit !== currentTech.id) {
        matchedIds.add(hit);
      }
    }
  }

  const stripped = txtLower.replace(/^[:\-–—•\s]+|[:\-–—•\s]+$/g, '');
  if (byNameLower.has(stripped)) {
    const hit = pickBestCandidate(byNameLower.get(stripped), currentTech.area);
    if (hit && hit !== currentTech.id) matchedIds.add(hit);
  }

  if (matchedIds.size === 0) {
    const hasTechIcon = item.links.some((l) => /File:Tech_/i.test(l.href));
    if (hasTechIcon || /\bor\b/i.test(txtLower)) {
      for (const candidateName of allTechNames) {
        if (candidateName.length < 4) continue;
        const escaped = candidateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
        if (re.test(txtLower)) {
          const hit = pickBestCandidate(byNameLower.get(candidateName), currentTech.area);
          if (hit && hit !== currentTech.id) {
            matchedIds.add(hit);
          }
        }
      }
    }
  }

  return [...matchedIds];
}

const technologies = rawTechs.map((t) => {
  const prereqTechIds = new Set();
  const otherPrerequisites = [];

  for (const item of t.rawPrereqItems) {
    const matched = resolvePrereqItem(item, t);
    if (matched.length > 0) {
      for (const id of matched) prereqTechIds.add(id);
      const matchedNames = matched
        .map((id) => rawTechs.find((x) => x.id === id)?.name || '')
        .filter(Boolean);
      const isPureTechRef = matchedNames.some(
        (mn) => mn.toLowerCase() === item.text.toLowerCase()
      );
      if (!isPureTechRef && item.text.length > (matchedNames[0]?.length || 0) + 6) {
        otherPrerequisites.push(item.text);
      }
    } else if (item.text && item.text !== '-' && item.text !== '—' && item.text.toLowerCase() !== 'none') {
      otherPrerequisites.push(item.text);
    }
  }

  return {
    id: t.id,
    name: t.name,
    icon: t.icon,
    description: t.description,
    area: t.area,
    category: t.category,
    subcategory: t.subcategory,
    isEventSection: t.isEventSection,
    kind: t.kind,
    tier: t.tier,
    cost: t.cost,
    costLabel: t.costRaw,
    effects: t.effects,
    prerequisites: [...prereqTechIds],
    otherPrerequisites,
    drawWeight: t.drawWeight,
    dlc: t.dlc,
    empire: t.empire,
    wikiUrl: t.wikiUrl,
  };
});

const unlocksMap = new Map(technologies.map((t) => [t.id, []]));
for (const t of technologies) {
  for (const preId of t.prerequisites) {
    if (unlocksMap.has(preId)) {
      unlocksMap.get(preId).push(t.id);
    }
  }
}

for (const t of technologies) {
  t.unlocks = unlocksMap.get(t.id) || [];
  const isDetachedEvent =
    (t.isEventSection || t.kind === 'acquisition') &&
    t.prerequisites.length === 0 &&
    t.unlocks.length === 0;

  t.placement =
    t.tier === null || t.kind === 'repeatable' || isDetachedEvent
      ? 'corner'
      : 'tree';
}

const outDir = path.resolve(process.cwd(), 'src', 'data');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}
const outPath = path.join(outDir, 'technologies.json');
fs.writeFileSync(
  outPath,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      source: 'Stellaris Paradox Wiki (Physics, Society, Engineering)',
      technologies,
    },
    null,
    2
  ),
  'utf8'
);

const byArea = {};
let totalEdges = 0;
let crossAreaEdges = 0;
for (const t of technologies) {
  byArea[t.area] = (byArea[t.area] || 0) + 1;
  totalEdges += t.prerequisites.length;
  for (const preId of t.prerequisites) {
    if (!preId.startsWith(`${t.area}:`)) crossAreaEdges++;
  }
}

console.log('Extraction complete ->', outPath);
console.log('Total technologies:', technologies.length, byArea);
console.log('Total prerequisite edges:', totalEdges, '(cross-area:', crossAreaEdges + ')');
console.log('Icons:', { found: iconsFound, missing: iconsMissing, uniqueCopied: copiedIcons.size });
console.log('Non-mildtable tables skipped:', nonMildtableCount);
