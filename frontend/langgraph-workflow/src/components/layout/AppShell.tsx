import {
  Activity,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { useHealth } from "@/hooks/useHealth";
import { cn } from "@/lib/utils";
import { WORKFLOWS } from "@/lib/workflows";

interface NavItem {
  path: string;
  title: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { path: "/", title: "Dashboard", icon: LayoutDashboard },
  ...WORKFLOWS.map((workflow) => ({
    path: workflow.path,
    title: workflow.title,
    icon: workflow.icon,
  })),
];

function HealthPill() {
  const { health, error } = useHealth();

  const tone = !health
    ? error
      ? "border-red-400/30 bg-red-400/10 text-red-300"
      : "border-amber-400/30 bg-amber-400/10 text-amber-300"
    : health.model_loaded
      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
      : "border-amber-400/30 bg-amber-400/10 text-amber-300";

  const label = !health
    ? error
      ? "Backend offline"
      : "Connecting…"
    : health.model_loaded
      ? "Model ready"
      : "Loading model…";

  return (
    <span
      className={cn(
        "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
        tone,
      )}
      title={
        error
          ? "Cannot reach http://127.0.0.1:8000/health"
          : "GET /health"
      }
    >
      <span className="size-1.5 animate-pulse rounded-full bg-current" />
      {label}
    </span>
  );
}

function NavLinks({ className }: { className?: string }) {
  return (
    <nav className={className}>
      {NAV.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === "/"}
          className={({ isActive }) =>
            cn(
              "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-indigo-500/15 text-indigo-200 shadow-[inset_0_0_0_1px_rgba(129,140,248,0.25)]"
                : "text-white/55 hover:bg-white/5 hover:text-white",
            )
          }
        >
          {({ isActive }) => (
            <>
              <item.icon
                className={cn(
                  "size-4 shrink-0",
                  isActive ? "text-indigo-300" : "text-white/40 group-hover:text-white/70",
                )}
              />
              {item.title}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const currentTitle =
    NAV.find((item) => item.path === location.pathname)?.title ??
    (location.pathname.startsWith("/runs/") ? "Run detail" : "Not found");

  return (
    <div className="relative min-h-screen">
      {/* decorative background: glows + masked grid */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-48 -right-32 size-[520px] rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute top-1/3 -left-40 size-[440px] rounded-full bg-fuchsia-600/12 blur-[130px]" />
        <div className="absolute inset-0 bg-grid opacity-40" />
      </div>

      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        {/* sidebar (desktop) */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/10 bg-black/30 backdrop-blur-xl lg:flex">
          <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-4">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-lg shadow-indigo-900/50">
              ◈
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight text-white">
                LangGraph Studio
              </p>
              <p className="text-[10px] tracking-wider text-white/35 uppercase">
                Workflow Engine
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-4">
            <p className="mb-2 px-3 text-[10px] font-semibold tracking-widest text-white/30 uppercase">
              Workflows
            </p>
            <NavLinks className="flex flex-col gap-1" />
          </div>

          <div className="border-t border-white/10 px-4 py-3">
            <HealthPill />
            <p className="mt-2 font-mono text-[10px] text-white/25">
              127.0.0.1:8000 · FastAPI
            </p>
          </div>
        </aside>

        {/* content column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-white/10 bg-black/45 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex size-7 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white lg:hidden">
                  ◈
                </span>
                <div>
                  <p className="text-[11px] tracking-wide text-white/35 uppercase">
                    {location.pathname.startsWith("/runs/")
                      ? "Run"
                      : "Workflow"}
                  </p>
                  <h2 className="text-sm font-semibold text-white">
                    {currentTitle}
                  </h2>
                </div>
              </div>
              <HealthPill />
            </div>

            {/* mobile nav */}
            <NavLinks className="flex gap-1 overflow-x-auto border-t border-white/10 px-3 py-2 lg:hidden [&::-webkit-scrollbar]:hidden" />
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-6 py-4 text-[11px] text-white/30">
            <span className="flex items-center gap-1.5">
              <Activity className="size-3 text-indigo-400/70" />
              LangGraph Workflow Studio — 5 graphs · single FIFO GPU worker
            </span>
            <span className="font-mono">GET /health → model_loaded</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
