import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

export const metadata: Metadata = {
  title: "Workspace",
};

export default function WorkspacePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
      <header className="mb-10 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Workspace</h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Add your files and describe what you want done.
        </p>
      </header>
      <WorkspaceShell />
    </div>
  );
}
