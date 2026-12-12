import { Navigate, Route, Routes } from 'react-router';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/bookings" element={<h1>My bookings</h1>} />
      <Route path="/login" element={<h1>Log in</h1>} />
    </Routes>
  );
}
