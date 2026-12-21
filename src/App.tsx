import React from 'react';
import { AyloProvider, useAylo } from './context/AyloContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { CreateDealPage } from './pages/CreateDealPage';
import { GroupBuyPage } from './pages/GroupBuyPage';
import { PickupCodesPage } from './pages/PickupCodesPage';
import { AiAnalysisPage } from './pages/AiAnalysisPage';
import { ReportsPage } from './pages/ReportsPage';

import { ProductsPage } from './pages/ProductsPage';

import { PricesPage, SalesPage, ImportPage } from './pages/Stage2Pages';

import { SettingsPage, AdsPage } from './pages/Stage3';

const ActiveScreen: React.FC = () => {
  const { activeTab } = useAylo();

  if (activeTab === 'reports') return <ReportsPage />;
  if (activeTab === 'products') return <ProductsPage />;
  if (activeTab === 'prices') return <PricesPage />;
  if (activeTab === 'sales') return <SalesPage />;
  if (activeTab === 'import') return <ImportPage />;
  if (activeTab === 'settings') return <SettingsPage />;
  if (activeTab === 'ads') return <AdsPage />;
  if (activeTab === 'ai') return <AiAnalysisPage />;
  if (activeTab === 'create') return <CreateDealPage />;
  if (activeTab === 'group') return <GroupBuyPage />;
  if (activeTab === 'codes') return <PickupCodesPage />;
  return <DashboardPage />;
};

export function App() {
  return (
    <AyloProvider>
      <Layout>
        <ActiveScreen />
      </Layout>
    </AyloProvider>
  );
}

export default App;
