import { Link, Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { AppLayout } from './components/AppLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavigationTracker } from './components/NavigationTracker';
import { ServerWakingBanner } from './components/ServerWakingBanner';
import { buttonStyles } from './components/buttonStyles';
import { MessagePage } from './components/MessagePage';
import { RequireAdmin } from './auth/RequireAdmin';
import { RequireAuth } from './auth/RequireAuth';
import { AdminEventsPage } from './features/admin/AdminEventsPage';
import { EditEventPage } from './features/admin/EditEventPage';
import { NewEventPage } from './features/admin/NewEventPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { MyBookingsPage } from './features/bookings/MyBookingsPage';
import { EventsPage } from './features/events/EventsPage';

export function App() {
  return (
    <NavigationTracker>
      <ErrorBoundary>
        <AuthProvider>
          <ServerWakingBanner />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<EventsPage />} />
                <Route path="/bookings" element={<MyBookingsPage />} />
                <Route element={<RequireAdmin />}>
                  <Route path="/admin/events" element={<AdminEventsPage />} />
                  <Route path="/admin/events/new" element={<NewEventPage />} />
                  <Route path="/admin/events/:eventId/edit" element={<EditEventPage />} />
                </Route>
              </Route>
            </Route>
            <Route
              path="*"
              element={
                <MessagePage title="Page not found" message="There’s nothing at this address.">
                  <Link to="/" className={buttonStyles.primary}>
                    Browse events
                  </Link>
                </MessagePage>
              }
            />
          </Routes>
        </AuthProvider>
      </ErrorBoundary>
    </NavigationTracker>
  );
}
