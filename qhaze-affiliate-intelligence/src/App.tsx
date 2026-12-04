import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider, translate } from '@/i18n/i18n';
import { db } from '@/db/database';
import { useSettings } from '@/hooks/data';
import { ErrorBoundary, FeedbackProvider, Loading } from '@/components/ui';
import { Layout } from '@/components/Layout';
import { DashboardPage } from '@/pages/Dashboard';
import { TrendsPage } from '@/pages/Trends';
import { ResearchPage } from '@/pages/Research';
import { HunterPage } from '@/pages/Hunter';
import { PriceHunterPage } from '@/pages/PriceHunter';
import { CommissionPage } from '@/pages/Commission';
import { CompetitorsPage } from '@/pages/Competitors';
import { ProductPage } from '@/pages/Product';
import { ProductsPage } from '@/pages/Products';
import { ContentPage } from '@/pages/Content';
import { ProfitPage } from '@/pages/Profit';
import { WatchlistPage } from '@/pages/Watchlist';
import { HistoryPage } from '@/pages/History';
import { ReportPage } from '@/pages/Report';
import { ExportPage } from '@/pages/Export';
import { SettingsPage } from '@/pages/Settings';
import { PrintPage } from '@/pages/Print';
import { NotFoundPage } from '@/pages/NotFound';

function Shell() {
  const settings = useSettings();
  const lang = settings.language;
  return (
    <I18nProvider lang={lang}>
      <FeedbackProvider>
        <ErrorBoundary lang={lang}>
          <Routes>
            <Route path="/print" element={<PrintPage />} />
            <Route path="*" element={
              <Layout>
                <ErrorBoundary lang={lang}>
                  <Routes>
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/trends" element={<TrendsPage />} />
                    <Route path="/research/:marketplace" element={<ResearchPage />} />
                    <Route path="/hunter" element={<HunterPage />} />
                    <Route path="/price" element={<PriceHunterPage />} />
                    <Route path="/commission" element={<CommissionPage />} />
                    <Route path="/competitors" element={<CompetitorsPage />} />
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/products/:id" element={<ProductPage />} />
                    <Route path="/content" element={<ContentPage />} />
                    <Route path="/profit" element={<ProfitPage />} />
                    <Route path="/watchlist" element={<WatchlistPage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/report" element={<ReportPage />} />
                    <Route path="/export" element={<ExportPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </ErrorBoundary>
              </Layout>
            } />
          </Routes>
        </ErrorBoundary>
      </FeedbackProvider>
    </I18nProvider>
  );
}

export function App() {
  const [state, setState] = useState<'opening' | 'ready' | 'failed'>('opening');
  useEffect(() => {
    db.open().then(() => setState('ready'), (e) => { console.error(e); setState('failed'); });
  }, []);
  if (state === 'failed') return <p className="card card-pad m-6" role="alert">{translate('ms', 'err.db')}<br />{translate('en', 'err.db')}</p>;
  if (state === 'opening') return <Loading />;
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
