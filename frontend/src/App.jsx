import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "@/components/AppShell";

const JobsPage = lazy(() => import("@/pages/JobsPage"));
const JobDetailPage = lazy(() => import("@/pages/JobDetailPage"));
const CandidatePage = lazy(() => import("@/pages/CandidatePage"));

export default function App() {
  return (
    <AppShell>
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route path="/" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />
          <Route path="/candidates/:id" element={<CandidatePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

function RouteLoader() {
  return (
    <div className="flex items-center justify-center py-24 gap-2 text-(--muted-foreground)">
      <span className="mh-spinner" />
      <span className="text-sm">Loading...</span>
    </div>
  );
}
