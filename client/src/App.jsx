import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { Loader } from './components/States';
import HomePage from './pages/HomePage';
import EventPage from './pages/EventPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { RefundsPage, NotFoundPage } from './pages/InfoPages';

// Сторінки кабінетів завантажуються окремими частинами лише тоді, коли потрібні
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const MyTicketsPage = lazy(() => import('./pages/MyTicketsPage'));
const TicketPage = lazy(() => import('./pages/TicketPage'));
const OrganizerDashboard = lazy(() => import('./pages/OrganizerDashboard'));
const EventEditorPage = lazy(() => import('./pages/EventEditorPage'));
const EventStatsPage = lazy(() => import('./pages/EventStatsPage'));
const ScannerPage = lazy(() => import('./pages/ScannerPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const GiftCardsPage = lazy(() => import('./pages/GiftCardsPage'));
const BenefitsPage = lazy(() => import('./pages/BenefitsPage'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="events/:id" element={<EventPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
              <Route path="refunds" element={<RefundsPage />} />
              <Route path="gifts" element={<GiftCardsPage />} />

              <Route element={<ProtectedRoute />}>
                <Route path="checkout/:eventId" element={<CheckoutPage />} />
                <Route path="my/tickets" element={<MyTicketsPage />} />
                <Route path="tickets/:id" element={<TicketPage />} />
                <Route path="benefits" element={<BenefitsPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={['organizer']} />}>
                <Route path="organizer" element={<OrganizerDashboard />} />
                <Route path="organizer/events/new" element={<EventEditorPage />} />
                <Route path="organizer/events/:id/edit" element={<EventEditorPage />} />
                <Route path="organizer/events/:id/stats" element={<EventStatsPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={['controller', 'organizer']} />}>
                <Route path="scanner" element={<ScannerPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
