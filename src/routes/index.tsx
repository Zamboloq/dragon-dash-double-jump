import { createFileRoute } from "@tanstack/react-router";
import { KianRunner } from "@/components/KianRunner";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KIAN RUNNER — colorful endless runner with flying cats" },
      {
        name: "description",
        content:
          "Run, jump and kick flying cats out of the sky to earn coins in KIAN RUNNER, a colorful retro endless runner you play in your browser.",
      },
      { property: "og:title", content: "KIAN RUNNER — colorful endless runner with flying cats" },
      {
        property: "og:description",
        content: "Run, jump and kick flying cats to earn coins. Free to play in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="bg-sky flex min-h-screen flex-col items-center justify-center gap-4 px-3 py-6">
      <div className="w-full max-w-5xl">
        <KianRunner />
      </div>
      <p className="max-w-xl text-center text-sm font-bold text-foreground">
        Space, ↑ or tap to jump · jump again in the air · land on flying cats to win coins · P to pause
      </p>
    </main>
  );
}
