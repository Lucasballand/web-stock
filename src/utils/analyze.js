const COLUMN_KEYS = {
  published: ['Publié', 'Published'],
  visibility: ['Visibilité dans le catalogue', 'Catalog visibility'],
  cholet: ['Méta : custom_stock_cholet', 'Meta: custom_stock_cholet'],
  epinal: ['Méta : custom_stock_epinal', 'Meta: custom_stock_epinal'],
  bretagne: ['Méta : custom_stock_bretagne', 'Meta: custom_stock_bretagne'],
};

function findColumn(headers, candidates) {
  return headers.find((header) => candidates.includes(header)) ?? null;
}

function normalizeNumber(value) {
  if (value === null || value === undefined) return null;

  const raw = String(value).trim();
  if (!raw || raw.toLowerCase() === 'no') return null;

  const normalized = raw.replace(',', '.');
  const parsed = Number(normalized);

  if (Number.isNaN(parsed)) return null;
  return parsed;
}

function isPublished(value) {
  return String(value ?? '').trim() === '1';
}

function isVisible(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  return raw === 'visible' || raw === 'catalogue, recherche' || raw === 'search, catalog';
}

export function analyzeRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Le fichier est vide ou illisible.');
  }

  const headers = Object.keys(rows[0]);

  const publishedKey = findColumn(headers, COLUMN_KEYS.published);
  const visibilityKey = findColumn(headers, COLUMN_KEYS.visibility);
  const choletKey = findColumn(headers, COLUMN_KEYS.cholet);
  const epinalKey = findColumn(headers, COLUMN_KEYS.epinal);
  const bretagneKey = findColumn(headers, COLUMN_KEYS.bretagne);

  const missing = [
    ['Publié', publishedKey],
    ['custom_stock_cholet', choletKey],
    ['custom_stock_epinal', epinalKey],
    ['custom_stock_bretagne', bretagneKey],
  ]
    .filter(([, key]) => !key)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`Colonnes introuvables : ${missing.join(', ')}`);
  }

  const publishedRows = rows.filter((row) => isPublished(row[publishedKey]));
  const totalPublished = publishedRows.length;

  const counts = {
    cholet: 0,
    epinal: 0,
    bretagne: 0,
    atLeastOneStore: 0,
    noStore: 0,
    allStores: 0,
    visiblePublished: 0,
    hiddenPublished: 0,
    onlyCholet: 0,
    onlyEpinal: 0,
    onlyBretagne: 0,
    choletEpinalOnly: 0,
    choletBretagneOnly: 0,
    epinalBretagneOnly: 0,
  };

  const units = {
    cholet: 0,
    epinal: 0,
    bretagne: 0,
  };

  for (const row of publishedRows) {
    const choletStock = normalizeNumber(row[choletKey]);
    const epinalStock = normalizeNumber(row[epinalKey]);
    const bretagneStock = normalizeNumber(row[bretagneKey]);

    const hasCholet = choletStock !== null && choletStock > 0;
    const hasEpinal = epinalStock !== null && epinalStock > 0;
    const hasBretagne = bretagneStock !== null && bretagneStock > 0;

    if (hasCholet) {
      counts.cholet += 1;
      units.cholet += choletStock;
    }

    if (hasEpinal) {
      counts.epinal += 1;
      units.epinal += epinalStock;
    }

    if (hasBretagne) {
      counts.bretagne += 1;
      units.bretagne += bretagneStock;
    }

    const storesAvailable = [hasCholet, hasEpinal, hasBretagne].filter(Boolean).length;

    if (storesAvailable >= 1) counts.atLeastOneStore += 1;
    if (storesAvailable === 0) counts.noStore += 1;
    if (storesAvailable === 3) counts.allStores += 1;

    if (hasCholet && !hasEpinal && !hasBretagne) counts.onlyCholet += 1;
    if (!hasCholet && hasEpinal && !hasBretagne) counts.onlyEpinal += 1;
    if (!hasCholet && !hasEpinal && hasBretagne) counts.onlyBretagne += 1;
    if (hasCholet && hasEpinal && !hasBretagne) counts.choletEpinalOnly += 1;
    if (hasCholet && !hasEpinal && hasBretagne) counts.choletBretagneOnly += 1;
    if (!hasCholet && hasEpinal && hasBretagne) counts.epinalBretagneOnly += 1;

    if (visibilityKey) {
      if (isVisible(row[visibilityKey])) {
        counts.visiblePublished += 1;
      } else {
        counts.hiddenPublished += 1;
      }
    }
  }

  const pct = (value) => (totalPublished > 0 ? (value / totalPublished) * 100 : 0);
  const maxStoreCoverage = Math.max(counts.cholet, counts.epinal, counts.bretagne, 1);

  return {
    columnsDetected: {
      published: publishedKey,
      visibility: visibilityKey,
      cholet: choletKey,
      epinal: epinalKey,
      bretagne: bretagneKey,
    },
    totals: {
      totalRows: rows.length,
      totalPublished,
      visiblePublished: counts.visiblePublished,
      hiddenPublished: counts.hiddenPublished,
    },
    availability: {
      cholet: {
        count: counts.cholet,
        percentage: pct(counts.cholet),
        units: units.cholet,
      },
      epinal: {
        count: counts.epinal,
        percentage: pct(counts.epinal),
        units: units.epinal,
      },
      bretagne: {
        count: counts.bretagne,
        percentage: pct(counts.bretagne),
        units: units.bretagne,
      },
      atLeastOneStore: {
        count: counts.atLeastOneStore,
        percentage: pct(counts.atLeastOneStore),
      },
      noStore: {
        count: counts.noStore,
        percentage: pct(counts.noStore),
      },
      allStores: {
        count: counts.allStores,
        percentage: pct(counts.allStores),
      },
    },
    overlap: {
      onlyCholet: { count: counts.onlyCholet, percentage: pct(counts.onlyCholet) },
      onlyEpinal: { count: counts.onlyEpinal, percentage: pct(counts.onlyEpinal) },
      onlyBretagne: { count: counts.onlyBretagne, percentage: pct(counts.onlyBretagne) },
      choletEpinalOnly: { count: counts.choletEpinalOnly, percentage: pct(counts.choletEpinalOnly) },
      choletBretagneOnly: { count: counts.choletBretagneOnly, percentage: pct(counts.choletBretagneOnly) },
      epinalBretagneOnly: { count: counts.epinalBretagneOnly, percentage: pct(counts.epinalBretagneOnly) },
      allStores: { count: counts.allStores, percentage: pct(counts.allStores) },
      noStore: { count: counts.noStore, percentage: pct(counts.noStore) },
    },
    insights: {
      bestCoverageStore: counts.epinal >= counts.cholet && counts.epinal >= counts.bretagne
        ? 'Épinal'
        : counts.cholet >= counts.bretagne
          ? 'Cholet'
          : 'Bretagne / Quimper',
      worstCoverageStore: counts.epinal <= counts.cholet && counts.epinal <= counts.bretagne
        ? 'Épinal'
        : counts.cholet <= counts.bretagne
          ? 'Cholet'
          : 'Bretagne / Quimper',
      maxStoreCoverage,
    },
  };
}
