import { lazy, Suspense } from "react";
import { NewPortfolioApp } from "./NewPortfolioApp";
import { ToolsPage, ToolPage } from "./components/tools/ToolsPage";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { usePath } from "./router";

const DrawingStudio = lazy(() => import("./components/tools/drawing/DrawingStudio").then((module) => ({ default: module.DrawingStudio })));

export default function App() {
  const path = usePath();
  let page = <NewPortfolioApp />;
  if (path === "/tools/drawing-studio") {
    page = (
      <Suspense fallback={<div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0a0c10] font-mono text-xs text-white/45">Loading Drawing Studio…</div>}>
        <DrawingStudio />
      </Suspense>
    );
  } else if (path === "/tools") page = <ToolsPage />;
  else if (path.startsWith("/tools/")) page = <ToolPage id={decodeURIComponent(path.slice("/tools/".length))} />;

  return <ErrorBoundary key={path}>{page}</ErrorBoundary>;
}
