import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-24 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Page not found</h1>
      <p className="mt-3 max-w-md text-lg leading-relaxed text-muted">
        This page does not exist or has moved. Go back to the home page or open the workspace.
      </p>
      <div className="mt-8 flex gap-3">
        <ButtonLink href="/">Go to home</ButtonLink>
        <ButtonLink href="/workspace" variant="secondary">
          Open the workspace
        </ButtonLink>
      </div>
    </div>
  );
}
