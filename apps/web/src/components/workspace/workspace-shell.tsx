"use client";

import { useState } from "react";
import { FileDropzone } from "./file-dropzone";
import { FileList } from "./file-list";
import type { TrackedFile } from "./file-list";
import { PromptInput } from "./prompt-input";

function toTrackedFile(file: File): TrackedFile {
  return { id: `${file.name}:${file.size}:${file.lastModified}`, file };
}

export function WorkspaceShell() {
  const [files, setFiles] = useState<TrackedFile[]>([]);

  function addFiles(incoming: File[]) {
    setFiles((current) => {
      const known = new Set(current.map((item) => item.id));
      const fresh: TrackedFile[] = [];
      for (const file of incoming) {
        const tracked = toTrackedFile(file);
        // Skip exact duplicates, including repeats within the same drop.
        if (!known.has(tracked.id)) {
          known.add(tracked.id);
          fresh.push(tracked);
        }
      }
      return fresh.length > 0 ? [...current, ...fresh] : current;
    });
  }

  function removeFile(id: string) {
    setFiles((current) => current.filter((item) => item.id !== id));
  }

  function clearFiles() {
    setFiles([]);
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[3fr_2fr] lg:gap-12">
      <div className="flex flex-col gap-10">
        <PromptInput />
        <section aria-labelledby="add-files-heading" className="flex flex-col gap-6">
          <h2 id="add-files-heading" className="text-base font-semibold text-ink">
            Add files
          </h2>
          <FileDropzone onFilesAdded={addFiles} />
          <FileList files={files} onRemove={removeFile} onClear={clearFiles} />
        </section>
      </div>

      <aside aria-labelledby="plan-heading" className="lg:pt-0">
        <div className="rounded-panel border border-line bg-surface p-6 lg:sticky lg:top-8">
          <h2 id="plan-heading" className="text-base font-semibold text-ink">
            Workflow plan
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Your plan will appear here: each step, the files it uses, and whether it runs on your
            device or in the cloud. You will approve it before anything runs.
          </p>
        </div>
      </aside>
    </div>
  );
}
