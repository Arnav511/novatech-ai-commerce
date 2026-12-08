import { readConfig } from "@/server/config";

export default function Page() {
  readConfig();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Shopping platform</h1>
      <p className="mt-3">The storefront is under development.</p>
    </main>
  );
}
