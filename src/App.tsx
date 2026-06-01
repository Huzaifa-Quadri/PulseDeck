import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppsProvider, useApps } from './store/AppsContext';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { AllApps } from './pages/AllApps';
import { AppDetail } from './pages/AppDetail';

function Shell() {
  const { sseConnected } = useApps();
  return (
    <Layout sseConnected={sseConnected}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/apps" element={<AllApps />} />
        <Route path="/apps/:id" element={<AppDetail />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppsProvider>
          <Shell />
        </AppsProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
