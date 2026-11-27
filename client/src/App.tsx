import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PrivateRoute from './components/privateRoute/PrivateRoute';
import { CenteredScreen } from './components/ui/styled';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import NoPage from './pages/noPage/NoPage';
import GlobalStyles from './styles/GlobalStyles';

// Pages are loaded on demand (the lobby animations and the player are fairly heavy).
const Home = lazy(() => import('./pages/home/Home'));
const Room = lazy(() => import('./pages/room/Room'));

function App() {
  return (
    <>
      <GlobalStyles />
      <AuthProvider>
        <SocketProvider>
          <Router>
            <Suspense fallback={<CenteredScreen />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/room/:roomId" element={<PrivateRoute />}>
                  <Route index element={<Room />} />
                </Route>
                <Route path="*" element={<NoPage />} />
              </Routes>
            </Suspense>
          </Router>
        </SocketProvider>
      </AuthProvider>
    </>
  );
}

export default App;
