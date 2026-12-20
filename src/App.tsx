import React from 'react';
import { AyloProvider, useAylo } from './context/AyloContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { CreateDealPage } from './pages/CreateDealPage';
import { GroupBuyPage } from './pages/GroupBuyPage';
import { PickupCodesPage } from './pages/PickupCodesPage';

const ActiveScreen: React.FC = () => {
  const { activeTab } = useAylo();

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
