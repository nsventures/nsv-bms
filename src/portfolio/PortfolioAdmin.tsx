import { Navigate, Route, Routes } from 'react-router-dom'

import { AdminLayout } from './components/AdminLayout'
import { AdminAuthProvider } from './context/AdminAuthContext'
import { BulkImportProvider } from './context/BulkImportContext'
import { BulkUploadPage } from './pages/BulkUploadPage'
import { CitiesPage } from './pages/CitiesPage'
import { DashboardPage } from './pages/DashboardPage'
import { SettingsPage } from './pages/SettingsPage'
import { TourFormPage } from './pages/TourFormPage'
import { ToursPage } from './pages/ToursPage'

/**
 * The portfolio admin, moved here from the public site.
 *
 * It arrives without its own sign-in. The Studio already refuses anyone who
 * is not `is_admin()` before this renders, against the same Supabase project
 * and the same accounts, so a second login page would only have asked the
 * same question twice. AdminAuthProvider stays, because the layout and the
 * bulk uploader read the session from it — it now reads the session the
 * Studio established rather than creating one.
 */
export default function PortfolioAdmin() {
  return (
    <AdminAuthProvider>
      <BulkImportProvider>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="tours" element={<ToursPage />} />
            <Route path="tours/new" element={<TourFormPage />} />
            <Route path="tours/:id/edit" element={<TourFormPage />} />
            <Route path="cities" element={<CitiesPage />} />
            <Route path="bulk-upload" element={<BulkUploadPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/portfolio" replace />} />
        </Routes>
      </BulkImportProvider>
    </AdminAuthProvider>
  )
}
