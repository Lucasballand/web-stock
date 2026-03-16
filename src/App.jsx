import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import { analyzeRows } from './utils/analyze';
import logo from './assets/logo.png';

const sampleSummary = {
  totals: {
    totalPublished: 5391,
    visiblePublished: 5251,
    hiddenPublished: 140,
  },
  availability: {
    cholet: { count: 945, percentage: 17.53, units: 3450 },
    epinal: { count: 1727, percentage: 32.03, units: 8140 },
    bretagne: { count: 942, percentage: 17.47, units: 3310 },
    atLeastOneStore: { count: 2329, percentage: 43.2 },
    noStore: { count: 3062, percentage: 56.8 },
    allStores: { count: 299, percentage: 5.55 },
  },
  overlap: {
    onlyCholet: { count: 357, percentage: 6.62 },
    onlyEpinal: { count: 1302, percentage: 24.15 },
    onlyBretagne: { count: 351, percentage: 6.51 },
    choletEpinalOnly: { count: 164, percentage: 3.04 },
    choletBretagneOnly: { count: 125, percentage: 2.32 },
    epinalBretagneOnly: { count: 231, percentage: 4.28 },
    allStores: { count: 299, percentage: 5.55 },
    noStore: { count: 3062, percentage: 56.8 },
  },
  insights: {
    bestCoverageStore: 'Épinal',
    worstCoverageStore: 'Bretagne / Quimper',
    maxStoreCoverage: 1727,
  },
  columnsDetected: {
    published: 'Publié',
    visibility: 'Visibilité dans le catalogue',
    cholet: 'Méta : custom_stock_cholet',
    epinal: 'Méta : custom_stock_epinal',
    bretagne: 'Méta : custom_stock_bretagne',
  },
};

const NAV_ITEMS = [
  { key: 'overview', label: 'Vue d’ensemble' },
  { key: 'stores', label: 'Magasins' },
  { key: 'overlap', label: 'Chevauchements' },
  { key: 'settings', label: 'Paramètres CSV' },
];

const VIEW_META = {
  overview: {
    kicker: 'Vue globale',
    title: 'Disponibilité catalogue par magasin',
    text:
      'Lecture rapide des KPI, du taux de couverture global et des points forts/faibles du catalogue publié.',
  },
  stores: {
    kicker: 'Analyse magasins',
    title: 'Performance détaillée par magasin',
    text:
      'Compare les trois magasins, les quantités cumulées, le taux de dispo et la couverture relative du catalogue en ligne.',
  },
  overlap: {
    kicker: 'Analyse croisée',
    title: 'Chevauchements et couverture multi-magasins',
    text:
      'Visualise les produits présents dans un seul magasin, dans des couples de magasins, ou sur les trois en même temps.',
  },
  settings: {
    kicker: 'Paramétrage',
    title: 'Contrôle du CSV et logique métier',
    text:
      'Vérifie les colonnes détectées, le fichier actif et les règles utilisées pour les calculs de disponibilité.',
  },
};

function formatPercent(value) {
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatInt(value) {
  return new Intl.NumberFormat('fr-FR').format(value);
}

function percentBarStyle(value) {
  return { width: `${Math.max(0, Math.min(value, 100))}%` };
}

function kpiCaption(result, key) {
  const total = result.totals.totalPublished || 1;
  const count = result.availability[key].count;
  return `${formatInt(count)} références sur ${formatInt(total)}`;
}

function SidebarItem({ label, active = false, onClick }) {
  return (
    <button type="button" className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>
      {label}
    </button>
  );
}

function MetricCard({ title, value, subtitle, tone = 'default' }) {
  return (
    <div className={`panel metric-card tone-${tone}`}>
      <div className="metric-title">{title}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-subtitle">{subtitle}</div>
    </div>
  );
}

function StoreCard({ label, percentage, count, units, strongest = false }) {
  return (
    <div className={`panel store-card ${strongest ? 'strongest' : ''}`}>
      <div className="store-card-top">
        <div>
          <div className="store-name">{label}</div>
          <div className="store-meta">{formatInt(count)} références disponibles</div>
        </div>
        <div className="store-percentage">{formatPercent(percentage)} %</div>
      </div>

      <div className="progress-track">
        <div className="progress-fill" style={percentBarStyle(percentage)} />
      </div>

      <div className="store-footer">
        <span>{formatInt(units)} unités cumulées</span>
        <span>{formatInt(count)} produits en stock</span>
      </div>
    </div>
  );
}

function OverlapRow({ label, count, percentage }) {
  return (
    <div className="overlap-row">
      <div className="overlap-label">{label}</div>
      <div className="overlap-bar">
        <div className="overlap-fill" style={percentBarStyle(percentage)} />
      </div>
      <div className="overlap-value">
        {formatInt(count)} · {formatPercent(percentage)} %
      </div>
    </div>
  );
}

function DetectionTag({ label, value }) {
  return (
    <div className="detection-tag">
      <span>{label}</span>
      <strong>{value || 'Non détectée'}</strong>
    </div>
  );
}

function SummaryStrip({ result, fileName, modeLabel }) {
  return (
    <section className="summary-strip panel">
      <div className="summary-pill">
        <span>Mode</span>
        <strong>{modeLabel}</strong>
      </div>
      <div className="summary-pill">
        <span>Produits publiés</span>
        <strong>{formatInt(result.totals.totalPublished)}</strong>
      </div>
      <div className="summary-pill">
        <span>Couverture mini</span>
        <strong>{formatPercent(result.availability.atLeastOneStore.percentage)} %</strong>
      </div>
      <div className="summary-pill wide">
        <span>Fichier actif</span>
        <strong>{fileName || 'Aucun fichier chargé'}</strong>
      </div>
    </section>
  );
}

function OverviewView({ result, fileName, modeLabel, strongestStore, weakestStore, error }) {
  return (
    <>
      <SummaryStrip result={result} fileName={fileName} modeLabel={modeLabel} />

      <section className="hero-grid">
        <div className="panel executive-panel">
          <div className="section-head">
            <div>
              <div className="section-kicker">Synthèse</div>
              <h2>Lecture exécutive</h2>
            </div>
            <div className={`badge ${modeLabel === 'Fichier analysé' ? 'badge-live' : ''}`}>{modeLabel}</div>
          </div>

          <div className="executive-copy">
            <p>
              Le magasin le plus couvert est <strong>{strongestStore}</strong>, tandis que le plus faible sur ce fichier est{' '}
              <strong>{weakestStore}</strong>.
            </p>
            <p>
              <strong>{formatPercent(result.availability.atLeastOneStore.percentage)} %</strong> du catalogue publié dispose
              d’au moins un stock magasin. À l’inverse, <strong>{formatPercent(result.availability.noStore.percentage)} %</strong>{' '}
              des références publiées n’ont aucun stock sur les trois colonnes suivies.
            </p>
            <p>
              {fileName ? `Fichier en cours : ${fileName}` : 'Tu peux injecter un nouveau CSV à chaque mois, sans modifier le code.'}
            </p>
          </div>
        </div>

        <div className="panel upload-panel">
          <div className="section-head compact">
            <div>
              <div className="section-kicker">Import</div>
              <h2>Contrôle du fichier</h2>
            </div>
          </div>

          <div className="import-status-grid">
            <div className="import-stat">
              <span>Format attendu</span>
              <strong>CSV WooCommerce</strong>
            </div>
            <div className="import-stat">
              <span>Fréquence</span>
              <strong>Mensuelle ou libre</strong>
            </div>
            <div className="import-stat wide">
              <span>Colonnes détectées</span>
              <strong>Publié + stocks Cholet / Épinal / Bretagne</strong>
            </div>
          </div>

          <div className="file-box">
            <div className="file-box-label">Fichier actif</div>
            <div className="file-box-name">{fileName || 'Aucun fichier chargé'}</div>
          </div>

          {error ? <div className="error-box">{error}</div> : null}
        </div>
      </section>

      <section className="metrics-grid">
        <MetricCard
          title="Produits publiés"
          value={formatInt(result.totals.totalPublished)}
          subtitle="Variations comprises"
          tone="accent"
        />
        <MetricCard
          title="Publiés visibles"
          value={formatInt(result.totals.visiblePublished)}
          subtitle="Visibles dans le catalogue"
          tone="light"
        />
        <MetricCard
          title="Publiés cachés"
          value={formatInt(result.totals.hiddenPublished)}
          subtitle="Publiés mais non visibles"
          tone="light"
        />
        <MetricCard
          title="Couverture multi-magasins"
          value={`${formatPercent(result.availability.allStores.percentage)} %`}
          subtitle={`${formatInt(result.availability.allStores.count)} références présentes dans les 3 magasins`}
          tone="dark"
        />
      </section>

      <section className="stores-grid">
        <StoreCard
          label="Épinal"
          percentage={result.availability.epinal.percentage}
          count={result.availability.epinal.count}
          units={result.availability.epinal.units}
          strongest={strongestStore === 'Épinal'}
        />
        <StoreCard
          label="Cholet"
          percentage={result.availability.cholet.percentage}
          count={result.availability.cholet.count}
          units={result.availability.cholet.units}
          strongest={strongestStore === 'Cholet'}
        />
        <StoreCard
          label="Bretagne / Quimper"
          percentage={result.availability.bretagne.percentage}
          count={result.availability.bretagne.count}
          units={result.availability.bretagne.units}
          strongest={strongestStore === 'Bretagne / Quimper'}
        />
      </section>

      <section className="bottom-grid">
        <div className="panel table-panel">
          <div className="section-head compact">
            <div>
              <div className="section-kicker">Analyse magasins</div>
              <h2>Taux de disponibilité</h2>
            </div>
          </div>

          <table className="erp-table">
            <thead>
              <tr>
                <th>Magasin / vue</th>
                <th>Produits dispos</th>
                <th>Taux</th>
                <th>Lecture</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Épinal</td>
                <td>{formatInt(result.availability.epinal.count)}</td>
                <td>{formatPercent(result.availability.epinal.percentage)} %</td>
                <td>{kpiCaption(result, 'epinal')}</td>
              </tr>
              <tr>
                <td>Cholet</td>
                <td>{formatInt(result.availability.cholet.count)}</td>
                <td>{formatPercent(result.availability.cholet.percentage)} %</td>
                <td>{kpiCaption(result, 'cholet')}</td>
              </tr>
              <tr>
                <td>Bretagne / Quimper</td>
                <td>{formatInt(result.availability.bretagne.count)}</td>
                <td>{formatPercent(result.availability.bretagne.percentage)} %</td>
                <td>{kpiCaption(result, 'bretagne')}</td>
              </tr>
              <tr>
                <td>Au moins 1 magasin</td>
                <td>{formatInt(result.availability.atLeastOneStore.count)}</td>
                <td>{formatPercent(result.availability.atLeastOneStore.percentage)} %</td>
                <td>Couverture minimale opérationnelle</td>
              </tr>
              <tr>
                <td>Aucun des 3 magasins</td>
                <td>{formatInt(result.availability.noStore.count)}</td>
                <td>{formatPercent(result.availability.noStore.percentage)} %</td>
                <td>Références sans stock magasin</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="stacked-panels">
          <div className="panel overlap-panel">
            <div className="section-head compact">
              <div>
                <div className="section-kicker">Chevauchements</div>
                <h2>Matrice de couverture</h2>
              </div>
            </div>

            <OverlapRow label="Uniquement Cholet" count={result.overlap.onlyCholet.count} percentage={result.overlap.onlyCholet.percentage} />
            <OverlapRow label="Uniquement Épinal" count={result.overlap.onlyEpinal.count} percentage={result.overlap.onlyEpinal.percentage} />
            <OverlapRow label="Uniquement Bretagne" count={result.overlap.onlyBretagne.count} percentage={result.overlap.onlyBretagne.percentage} />
            <OverlapRow label="Cholet + Épinal" count={result.overlap.choletEpinalOnly.count} percentage={result.overlap.choletEpinalOnly.percentage} />
            <OverlapRow label="Cholet + Bretagne" count={result.overlap.choletBretagneOnly.count} percentage={result.overlap.choletBretagneOnly.percentage} />
            <OverlapRow label="Épinal + Bretagne" count={result.overlap.epinalBretagneOnly.count} percentage={result.overlap.epinalBretagneOnly.percentage} />
            <OverlapRow label="Les 3 magasins" count={result.overlap.allStores.count} percentage={result.overlap.allStores.percentage} />
          </div>

          <div className="panel detection-panel">
            <div className="section-head compact">
              <div>
                <div className="section-kicker">Paramétrage</div>
                <h2>Colonnes détectées</h2>
              </div>
            </div>

            <div className="detection-grid">
              <DetectionTag label="Publié" value={result.columnsDetected.published} />
              <DetectionTag label="Visibilité" value={result.columnsDetected.visibility} />
              <DetectionTag label="Cholet" value={result.columnsDetected.cholet} />
              <DetectionTag label="Épinal" value={result.columnsDetected.epinal} />
              <DetectionTag label="Bretagne" value={result.columnsDetected.bretagne} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function StoresView({ result, strongestStore }) {
  const stores = [
    { key: 'epinal', label: 'Épinal', percentage: result.availability.epinal.percentage, count: result.availability.epinal.count, units: result.availability.epinal.units },
    { key: 'cholet', label: 'Cholet', percentage: result.availability.cholet.percentage, count: result.availability.cholet.count, units: result.availability.cholet.units },
    { key: 'bretagne', label: 'Bretagne / Quimper', percentage: result.availability.bretagne.percentage, count: result.availability.bretagne.count, units: result.availability.bretagne.units },
  ].sort((a, b) => b.percentage - a.percentage);

  return (
    <>
      <SummaryStrip result={result} fileName="Vue magasins" modeLabel="Section active" />

      <section className="stores-grid stores-grid-large">
        {stores.map((store, index) => (
          <StoreCard
            key={store.key}
            label={store.label}
            percentage={store.percentage}
            count={store.count}
            units={store.units}
            strongest={strongestStore === store.label}
          />
        ))}
      </section>

      <section className="panel table-panel section-panel">
        <div className="section-head compact">
          <div>
            <div className="section-kicker">Comparatif</div>
            <h2>Comparatif détaillé magasins</h2>
          </div>
        </div>

        <table className="erp-table">
          <thead>
            <tr>
              <th>Rang</th>
              <th>Magasin</th>
              <th>Produits dispos</th>
              <th>Unités cumulées</th>
              <th>Taux</th>
              <th>Lecture</th>
            </tr>
          </thead>
          <tbody>
            {stores.map((store, index) => (
              <tr key={store.key}>
                <td>#{index + 1}</td>
                <td>{store.label}</td>
                <td>{formatInt(store.count)}</td>
                <td>{formatInt(store.units)}</td>
                <td>{formatPercent(store.percentage)} %</td>
                <td>{kpiCaption(result, store.key)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function OverlapView({ result }) {
  return (
    <>
      <SummaryStrip result={result} fileName="Vue chevauchements" modeLabel="Section active" />

      <section className="metrics-grid overlap-metrics-grid">
        <MetricCard
          title="Au moins 1 magasin"
          value={formatInt(result.availability.atLeastOneStore.count)}
          subtitle={`${formatPercent(result.availability.atLeastOneStore.percentage)} % du catalogue publié`}
          tone="accent"
        />
        <MetricCard
          title="Aucun magasin"
          value={formatInt(result.overlap.noStore.count)}
          subtitle={`${formatPercent(result.overlap.noStore.percentage)} % sans stock magasin`}
          tone="dark"
        />
        <MetricCard
          title="Les 3 magasins"
          value={formatInt(result.overlap.allStores.count)}
          subtitle={`${formatPercent(result.overlap.allStores.percentage)} % de recouvrement complet`}
          tone="light"
        />
      </section>

      <section className="panel overlap-panel section-panel">
        <div className="section-head compact">
          <div>
            <div className="section-kicker">Chevauchements</div>
            <h2>Matrice détaillée de couverture</h2>
          </div>
        </div>

        <div className="overlap-list-large">
          <OverlapRow label="Uniquement Cholet" count={result.overlap.onlyCholet.count} percentage={result.overlap.onlyCholet.percentage} />
          <OverlapRow label="Uniquement Épinal" count={result.overlap.onlyEpinal.count} percentage={result.overlap.onlyEpinal.percentage} />
          <OverlapRow label="Uniquement Bretagne" count={result.overlap.onlyBretagne.count} percentage={result.overlap.onlyBretagne.percentage} />
          <OverlapRow label="Cholet + Épinal" count={result.overlap.choletEpinalOnly.count} percentage={result.overlap.choletEpinalOnly.percentage} />
          <OverlapRow label="Cholet + Bretagne" count={result.overlap.choletBretagneOnly.count} percentage={result.overlap.choletBretagneOnly.percentage} />
          <OverlapRow label="Épinal + Bretagne" count={result.overlap.epinalBretagneOnly.count} percentage={result.overlap.epinalBretagneOnly.percentage} />
          <OverlapRow label="Les 3 magasins" count={result.overlap.allStores.count} percentage={result.overlap.allStores.percentage} />
          <OverlapRow label="Aucun des 3 magasins" count={result.overlap.noStore.count} percentage={result.overlap.noStore.percentage} />
        </div>
      </section>
    </>
  );
}

function SettingsView({ result, fileName, error }) {
  return (
    <>
      <SummaryStrip result={result} fileName={fileName} modeLabel="Section active" />

      <section className="settings-grid">
        <div className="panel detection-panel section-panel">
          <div className="section-head compact">
            <div>
              <div className="section-kicker">Colonnes</div>
              <h2>Colonnes détectées dans le fichier</h2>
            </div>
          </div>

          <div className="detection-grid detection-grid-large">
            <DetectionTag label="Publié" value={result.columnsDetected.published} />
            <DetectionTag label="Visibilité" value={result.columnsDetected.visibility} />
            <DetectionTag label="Cholet" value={result.columnsDetected.cholet} />
            <DetectionTag label="Épinal" value={result.columnsDetected.epinal} />
            <DetectionTag label="Bretagne" value={result.columnsDetected.bretagne} />
          </div>
        </div>

        <div className="panel upload-panel section-panel">
          <div className="section-head compact">
            <div>
              <div className="section-kicker">Règles de calcul</div>
              <h2>Logique métier utilisée</h2>
            </div>
          </div>

          <div className="rule-list">
            <div className="rule-item"><strong>Base catalogue :</strong> seules les lignes avec <strong>Publié = 1</strong> sont retenues.</div>
            <div className="rule-item"><strong>Disponibilité :</strong> une cellule de stock est considérée dispo si elle contient un <strong>nombre supérieur à 0</strong>.</div>
            <div className="rule-item"><strong>Non disponibilité :</strong> les valeurs <strong>no</strong>, <strong>0</strong> et <strong>vide</strong> sont traitées comme indisponibles.</div>
            <div className="rule-item"><strong>Fichier actif :</strong> {fileName || 'aucun fichier chargé pour le moment.'}</div>
          </div>

          {error ? <div className="error-box">{error}</div> : null}
        </div>
      </section>
    </>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState('overview');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const displayResult = useMemo(() => result ?? sampleSummary, [result]);
  const strongestStore = displayResult.insights.bestCoverageStore;
  const weakestStore = displayResult.insights.worstCoverageStore;
  const modeLabel = result ? 'Fichier analysé' : 'Mode démo';
  const currentView = VIEW_META[activeView];

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setError('');
    setIsLoading(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      encoding: 'utf-8',
      complete: (parsed) => {
        try {
          const analysis = analyzeRows(parsed.data);
          setResult(analysis);
          setActiveView('overview');
        } catch (err) {
          setResult(null);
          setError(err instanceof Error ? err.message : 'Erreur inconnue pendant l’analyse.');
        } finally {
          setIsLoading(false);
        }
      },
      error: (err) => {
        setResult(null);
        setError(err?.message || 'Le CSV n’a pas pu être lu.');
        setIsLoading(false);
      },
    });
  };

  const resetToDemo = () => {
    setFileName('');
    setResult(null);
    setError('');
    setIsLoading(false);
    setActiveView('overview');
  };

  const renderView = () => {
    switch (activeView) {
      case 'stores':
        return <StoresView result={displayResult} strongestStore={strongestStore} />;
      case 'overlap':
        return <OverlapView result={displayResult} />;
      case 'settings':
        return <SettingsView result={displayResult} fileName={fileName} error={error} />;
      case 'overview':
      default:
        return (
          <OverviewView
            result={displayResult}
            fileName={fileName}
            modeLabel={modeLabel}
            strongestStore={strongestStore}
            weakestStore={weakestStore}
            error={error}
          />
        );
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <img src={logo} alt="Fly" className="brand-logo" />
          <div>
            <div className="brand-name">Web Stock</div>
            <div className="brand-subtitle">Pilotage des disponibilités</div>
          </div>
        </div>

        <div className="sidebar-group">
          <div className="sidebar-title">Navigation</div>
          {NAV_ITEMS.map((item) => (
            <SidebarItem
              key={item.key}
              label={item.label}
              active={activeView === item.key}
              onClick={() => setActiveView(item.key)}
            />
          ))}
        </div>

        <div className="sidebar-group">
          <div className="sidebar-title">Rappels métier</div>
          <div className="sidebar-note">Base de calcul : uniquement les lignes avec <strong>Publié = 1</strong>.</div>
          <div className="sidebar-note">Disponibilité : cellule numérique <strong>&gt; 0</strong>.</div>
          <div className="sidebar-note">Valeurs <strong>no</strong>, <strong>0</strong> ou <strong>vide</strong> = non disponible.</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar panel">
          <div>
            <p className="topbar-kicker">Fly France · Dashboard WEB</p>
            <h1>{currentView.title}</h1>
            <p className="topbar-text">{currentView.text}</p>
          </div>

          <div className="topbar-actions">
            <label className="primary-button upload-button">
              <input type="file" accept=".csv,text/csv" onChange={handleFile} />
              <span>{isLoading ? 'Analyse en cours…' : 'Importer un export WooCommerce'}</span>
            </label>
            <button className="ghost-button" onClick={resetToDemo} type="button">
              Charger la démo
            </button>
          </div>
        </header>

        {renderView()}
      </main>
    </div>
  );
}
