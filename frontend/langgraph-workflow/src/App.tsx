import { Route, Routes } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { ConditionalPage } from "@/pages/ConditionalPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { HumanPage } from "@/pages/HumanPage";
import { IterativePage } from "@/pages/IterativePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { ParallelPage } from "@/pages/ParallelPage";
import { RunPage } from "@/pages/RunPage";
import { SequentialPage } from "@/pages/SequentialPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/workflows/sequential" element={<SequentialPage />} />
        <Route path="/workflows/parallel" element={<ParallelPage />} />
        <Route path="/workflows/conditional" element={<ConditionalPage />} />
        <Route path="/workflows/iterative" element={<IterativePage />} />
        <Route path="/workflows/human" element={<HumanPage />} />
        <Route path="/runs/:runId" element={<RunPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}
