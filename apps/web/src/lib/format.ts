const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/**
 * Formats a byte count for display, e.g. 1536 -> "1.5 KB".
 * Uses 1024-based units, which is what operating systems show for files.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";

  let value = bytes;
  let unitIndex = 0;

  while (unitIndex < UNITS.length - 1 && Math.round(value * 10) / 10 >= 1024) {
    value /= 1024;
    unitIndex += 1;
  }

  if (unitIndex === 0) return `${Math.round(value)} B`;

  const rounded = Math.round(value * 10) / 10;
  const text = rounded >= 100 ? String(Math.round(rounded)) : String(rounded);
  return `${text} ${UNITS[unitIndex]}`;
}

export type FileKind = "Video" | "Audio" | "Image" | "PDF" | "Other" | "Unknown";

/**
 * Describes a file using only the type the browser reports (the MIME type).
 * This is for display. It is NOT validation: real file checks arrive in Stage 2.
 */
export function describeFileKind(mimeType: string): FileKind {
  if (!mimeType) return "Unknown";
  if (mimeType.startsWith("video/")) return "Video";
  if (mimeType.startsWith("audio/")) return "Audio";
  if (mimeType.startsWith("image/")) return "Image";
  if (mimeType === "application/pdf") return "PDF";
  return "Other";
}
