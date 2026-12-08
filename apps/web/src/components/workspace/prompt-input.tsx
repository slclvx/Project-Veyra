import { useId } from "react";
import { Button } from "@/components/ui/button";

/**
 * Request box. Intentionally disabled in Stage 1: nothing reads this text yet.
 * It becomes live in Stage 4 (AI assistant).
 */
export function PromptInput() {
  const id = useId();
  const noteId = `${id}-note`;

  return (
    <section aria-labelledby={`${id}-label`}>
      <label id={`${id}-label`} htmlFor={id} className="text-base font-semibold text-ink">
        What do you want to do?
      </label>
      <textarea
        id={id}
        disabled
        rows={4}
        aria-describedby={noteId}
        placeholder="For example: compress this video, extract the audio, and make subtitles."
        className="mt-3 block w-full resize-none rounded-control border border-line bg-surface px-4 py-3 text-base leading-relaxed text-ink placeholder:text-muted disabled:cursor-not-allowed disabled:bg-paper"
      />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p id={noteId} className="text-sm leading-relaxed text-muted">
          Planning is not connected yet. For now you can add files and see their details.
        </p>
        <Button disabled className="shrink-0">
          Create plan
        </Button>
      </div>
    </section>
  );
}
