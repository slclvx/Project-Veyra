const steps = [
  {
    title: "Describe",
    body: "Say what you want in plain language and add your files.",
  },
  {
    title: "Review",
    body: "See every step in the proposed plan, and where it runs, before anything starts.",
  },
  {
    title: "Download",
    body: "Take each file on its own, or everything together in one ZIP.",
  },
] as const;

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="border-t border-line">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <h2 id="how-it-works" className="text-2xl font-semibold tracking-tight text-ink">
          How it works
        </h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-12">
          {steps.map((step) => (
            <li key={step.title} className="border-t border-ink pt-4">
              <h3 className="text-lg font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 max-w-sm leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
