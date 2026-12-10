import { LandingHeader } from "@/components/landing/LandingHeader";

// Public pages: server-rendered, no Firebase client, no app shell. Signed-in users are sent to /home by proxy.ts.
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col">
      <LandingHeader />
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
