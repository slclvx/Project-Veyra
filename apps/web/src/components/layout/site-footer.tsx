import { siteConfig } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-6 text-sm text-muted sm:flex-row sm:justify-between sm:px-8">
        <p>{siteConfig.name} is an early preview.</p>
        <p>Files you add stay in your browser. Nothing is uploaded yet.</p>
      </div>
    </footer>
  );
}
