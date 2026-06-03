import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./store/AuthContext";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import { PatientDashboard } from "./pages/PatientDashboard";
import { MyRecords } from "./pages/MyRecords";
import { Notifications } from "./pages/Notifications";
import { DoctorDashboard } from "./pages/DoctorDashboard";
import { LabDashboard } from "./pages/LabDashboard";
import { IssuedRecords } from "./pages/IssuedRecords";
import { History as HistoryPage } from "./pages/History";
import { Button } from "./components/ui/Button";
import { auth } from "./services/firebase";
import { Activity, History, Calendar, Settings } from "lucide-react";

const AppRoutes = () => {
  const { currentUser, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 text-slate-900">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-emerald-500/10 border-t-emerald-500 rounded-full animate-spin"></div>
          <p className="text-sm font-medium text-slate-400 animate-pulse tracking-widest uppercase">
            Securing Session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/register"
        element={currentUser ? <Navigate to="/" /> : <Signup />}
      />

      <Route
        path="/patient"
        element={
          <ProtectedRoute allowedRoles={["patient"]}>
            <DashboardLayout>
              <PatientDashboard />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/my-records"
        element={
          <ProtectedRoute allowedRoles={["patient"]}>
            <DashboardLayout>
              <MyRecords />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/vitals"
        element={
          <ProtectedRoute allowedRoles={["patient"]}>
            <DashboardLayout>
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Activity className="h-16 w-16 text-emerald-500 mb-4 opacity-20" />
                <h2 className="text-2xl font-bold text-slate-800">
                  Vitals Tracker
                </h2>
                <p className="text-slate-500 max-w-md mt-2">
                  Personal vitals tracking and real-time monitoring is currently
                  being integrated into your MedVault dashboard.
                </p>
                <Button
                  onClick={() => window.history.back()}
                  variant="outline"
                  className="mt-6"
                >
                  Go Back
                </Button>
              </div>
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/history"
        element={
          <ProtectedRoute allowedRoles={["patient", "doctor", "lab"]}>
            <DashboardLayout>
              <HistoryPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/doctor"
        element={
          <ProtectedRoute allowedRoles={["doctor"]}>
            <DashboardLayout>
              <DoctorDashboard />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/patients"
        element={
          <ProtectedRoute allowedRoles={["doctor"]}>
            <DashboardLayout>
              <DoctorDashboard />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/appointments"
        element={
          <ProtectedRoute allowedRoles={["doctor"]}>
            <DashboardLayout>
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Calendar className="h-16 w-16 text-blue-500 mb-4 opacity-20" />
                <h2 className="text-2xl font-bold text-slate-800">
                  Appointments Schedule
                </h2>
                <p className="text-slate-500 max-w-md mt-2">
                  Appointment booking and calendar sync features are being
                  finalized for clinical use.
                </p>
                <Button
                  onClick={() => window.history.back()}
                  variant="outline"
                  className="mt-6"
                >
                  Go Back
                </Button>
              </div>
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/lab"
        element={
          <ProtectedRoute allowedRoles={["lab"]}>
            <DashboardLayout>
              <LabDashboard />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/issued-records"
        element={
          <ProtectedRoute allowedRoles={["lab"]}>
            <DashboardLayout>
              <IssuedRecords />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Settings className="h-16 w-16 text-slate-400 mb-4 opacity-20" />
                <h2 className="text-2xl font-bold text-slate-800">
                  Security & Settings
                </h2>
                <p className="text-slate-500 max-w-md mt-2">
                  Account configuration, MFA, and profile management tools are
                  under maintenance.
                </p>
                <Button
                  onClick={() => window.history.back()}
                  variant="outline"
                  className="mt-6"
                >
                  Go Back
                </Button>
              </div>
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <Notifications />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/"
        element={
          !currentUser ? (
            <Navigate to="/login" />
          ) : role ? (
            <Navigate to={`/${role}`} />
          ) : (
            <div className="flex items-center justify-center min-h-screen bg-slate-50">
              <div className="text-center p-8 bg-white rounded-3xl shadow-xl border border-slate-100 max-w-sm">
                <h2 className="text-xl font-bold text-slate-900 mb-2">
                  Profile Missing
                </h2>
                <p className="text-sm text-slate-500 mb-6">
                  We couldn't find your MedVault role profile. Please sign out
                  and try again or contact support.
                </p>
                <Button
                  onClick={async () => {
                    try {
                      console.log("Starting logout process");
                      try {
                        const { logoutWallet } = await import(
                          "./services/web3authService"
                        );
                        await logoutWallet();
                        console.log("Web3Auth logout successful");
                      } catch (walletError) {
                        console.error("Wallet logout failed:", walletError);
                      }
                      await auth.signOut();
                      console.log("Firebase logout successful");
                      console.log("Logout completed");
                    } catch (error) {
                      console.error("Error signing out:", error);
                    }
                  }}
                >
                  Sign Out
                </Button>
              </div>
            </div>
          )
        }
      />

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
};

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}
