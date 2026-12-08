import { Button } from "@/components/ui/button";
import { describeFileKind, formatBytes } from "@/lib/format";

export type TrackedFile = {
  /** Stable key built from name, size and last-modified time. */
  id: string;
  file: File;
};

type FileListProps = {
  files: TrackedFile[];
  onRemove: (id: string) => void;
  onClear: () => void;
};

export function FileList({ files, onRemove, onClear }: FileListProps) {
  return (
    <section aria-labelledby="files-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="files-heading" className="text-base font-semibold text-ink">
          Files{" "}
          <span aria-live="polite" className="font-normal text-muted">
            ({files.length})
          </span>
        </h2>
        {files.length > 0 && (
          <Button variant="quiet" onClick={onClear} className="-mr-2 h-8">
            Clear all
          </Button>
        )}
      </div>

      {files.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          No files yet. Add a video, audio file, image or PDF to see its details here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-panel border border-line bg-surface">
          {files.map(({ id, file }) => (
            <li key={id} className="flex items-center gap-4 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink" title={file.name}>
                  {file.name}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {describeFileKind(file.type)}
                  {file.type ? ` (${file.type})` : ""}, {formatBytes(file.size)}
                </p>
              </div>
              <Button
                variant="quiet"
                onClick={() => onRemove(id)}
                aria-label={`Remove ${file.name}`}
                className="h-8 shrink-0"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
