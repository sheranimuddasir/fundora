import { useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Footer } from "./components/Footer";
import { AuthPromptModal } from "./components/AuthPromptModal";
import { Navbar } from "./components/Navbar";
import { useAuth } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ScrollToTop } from "./components/ScrollToTop";
import { AdminDashboard } from "./pages/AdminDashboard";
import { CampaignEditor } from "./pages/CampaignEditor";
import { CampaignManage } from "./pages/CampaignManage";
import { Category } from "./pages/Category";
import { CreatorCampaigns } from "./pages/CreatorCampaigns";
import { CreatorDashboard } from "./pages/CreatorDashboard";
import { Explore } from "./pages/Explore";
import { Home } from "./pages/Home";
import { HowItWorks } from "./pages/HowItWorks";
import { Login } from "./pages/Login";
import { MyPledges } from "./pages/MyPledges";
import { NotFound } from "./pages/NotFound";
import { ProjectDetail } from "./pages/ProjectDetail";
import { Register } from "./pages/Register";
import { Saved } from "./pages/Saved";
import { StartProject } from "./pages/StartProject";

const BARE_PATHS = ["/login", "/register"];

function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthed } = useAuth();
  const wasAuthed = useRef(isAuthed);
  const bare = BARE_PATHS.includes(location.pathname);

  useEffect(() => {
    if (wasAuthed.current && !isAuthed) navigate("/", { replace: true });
    wasAuthed.current = isAuthed;
  }, [isAuthed, navigate]);

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      window.setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    }
  }, [location.pathname, location.hash]);

  return (
    <>
      <ScrollToTop />
      <AuthPromptModal />
      {!bare && <Navbar />}
      <main className={`site-main ${bare ? "site-main--bare" : ""}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/categories" element={<Navigate to="/#categories" replace />} />
          <Route path="/category/:slug" element={<Category />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/start" element={<StartProject />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/saved"
            element={
              <ProtectedRoute>
                <Saved />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pledges"
            element={
              <ProtectedRoute>
                <MyPledges />
              </ProtectedRoute>
            }
          />

          <Route
            path="/studio"
            element={
              <ProtectedRoute roles={["creator"]}>
                <CreatorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio/campaigns"
            element={
              <ProtectedRoute roles={["creator"]}>
                <CreatorCampaigns />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio/new"
            element={
              <ProtectedRoute roles={["creator"]}>
                <CampaignEditor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio/:id/edit"
            element={
              <ProtectedRoute roles={["creator"]}>
                <CampaignEditor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio/:id/manage"
            element={
              <ProtectedRoute roles={["creator"]}>
                <CampaignManage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!bare && <Footer />}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
