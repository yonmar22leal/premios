import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import VotingPage from './pages/VotingPage.jsx';
import ProjectorView from './pages/ProjectorView.jsx';
import ControlPanel from './pages/ControlPanel.jsx';
import AdminManager from './pages/AdminManager.jsx';
import ChristmasLayout from './components/ChristmasLayout.jsx';

function App() {
  // Detectar admin DESPUÉS del hash
  const fullPath = window.location.hash.substring(1);
  const url = new URL('http://fake' + fullPath);
  const params = new URLSearchParams(url.search);
  const isAdmin = params.get('admin') === 'true';

  return (
    <HashRouter>
      <Routes>
        <Route element={<ChristmasLayout />}>
          <Route path="/" element={<ProjectorView />} />
          <Route path="/votar" element={<VotingPage isAdmin={isAdmin} />} />
          <Route path="/control" element={<ControlPanel />} />
          <Route path="/admin" element={<AdminManager />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;
