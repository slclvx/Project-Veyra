import { ButtonLink } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";

type ExampleStep = { name: string; where: "device" | "cloud"; note: string };

// An illustration of the intended experience, not live output. It is labeled as an example in the UI.
const exampleSteps: ExampleStep[] = [
  { name: "Compress video", where: "device", note: "Smaller file, same format." },
  { name: "Extract audio", where: "device", note: "Saved as a separate audio file." },
  { name: "Transcribe audio", where: "cloud", note: "Audio is sent to a transcription service." },
  { name: "Generate subtitles", where: "device", note: "Subtitle file built from the transcript." },
];

export function Hero() {
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-14 px-5 py-16 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:py-24">
      <div>
        <h1 className="text-5xl font-semibold leading-[1.04] tracking-tight text-balance text-ink sm:text-6xl">
          <span className="block">Describe the job.</span>
          <span className="block">Get the files.</span>
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted">
          Tell {siteConfig.name} what you need done with your video, audio, images or PDFs.
          Review the steps it proposes, then download the results.
        </p>
        <div className="mt-8">
          <ButtonLink href="/workspace">Open the workspace</ButtonLink>
        </div>
        <p className="mt-6 max-w-[34rem] text-sm leading-relaxed text-muted">
          {siteConfig.name} is in early development. The workspace interface is live. Planning and
          file processing are not connected yet.
        </p>
      </div>

      <figure
        aria-label="Example workflow plan"
        className="rounded-panel border border-line bg-surface"
      >
        <figcaption className="border-b border-line px-6 py-5">
          <p className="text-sm text-muted">Example request</p>
          <p className="mt-1 text-base leading-snug text-ink">
            Compress this video, extract the audio, transcribe it, and make subtitles.
          </p>
        </figcaption>
        <ol className="relative px-6 py-6">
          <span
            aria-hidden="true"
            className="absolute bottom-10 left-[1.6875rem] top-10 w-px bg-line"
          />
          {exampleSteps.map((step) => (
            <li key={step.name} className="relative flex gap-4 pb-6 last:pb-0">
              <span
                aria-hidden="true"
                className={[
                  "relative mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-surface",
                  step.where === "cloud" ? "border-accent" : "border-ink",
                ].join(" ")}
              />
              <div>
                <p className="font-medium leading-snug text-ink">{step.name}</p>
                <p className="mt-0.5 text-sm leading-snug text-muted">{step.note}</p>
                <p
                  className={[
                    "mt-1 text-sm font-medium",
                    step.where === "cloud" ? "text-accent" : "text-muted",
                  ].join(" ")}
                >
                  {step.where === "cloud" ? "Runs in the cloud" : "Runs on your device"}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="border-t border-line px-6 py-4 text-sm text-muted">
          This is an example of the planned experience, not a live result.
        </p>
      </figure>
    </section>
  );
}
