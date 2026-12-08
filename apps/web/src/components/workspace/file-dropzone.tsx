"use client";

import { useId, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { Button } from "@/components/ui/button";

type FileDropzoneProps = {
  onFilesAdded: (files: File[]) => void;
};

export function FileDropzone({ onFilesAdded }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const hintId = useId();

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    // Required, otherwise the browser will not allow a drop.
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    // Ignore leave events fired when moving over child elements.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(event.dataTransfer.files);
    if (dropped.length > 0) onFilesAdded(dropped);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length > 0) onFilesAdded(selected);
    // Reset so choosing the same file again still triggers a change.
    event.target.value = "";
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={[
        "rounded-panel border border-dashed px-6 py-10 text-center transition-colors duration-150",
        isDragging ? "border-accent bg-accent-soft" : "border-muted bg-surface",
      ].join(" ")}
    >
      <p className="text-base font-medium text-ink">
        {isDragging ? "Release to add your files" : "Drop files here"}
      </p>
      <p id={hintId} className="mt-1 text-sm text-muted">
        Video, audio, images or PDFs. Files stay in your browser. Nothing is uploaded yet.
      </p>
      <div className="mt-5">
        <Button variant="secondary" onClick={() => inputRef.current?.click()} aria-describedby={hintId}>
          Choose files
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={handleInputChange}
        aria-label="Choose files"
      />
    </div>
  );
}
