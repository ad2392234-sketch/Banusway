import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth/staff";
import { signIn } from "../actions";
import { ActionForm } from "@/components/ActionForm";

export default async function AdminLogin() {
  if (await getStaff()) redirect("/admin");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="mb-8 text-xl font-bold text-brand-700">DoubtDesk</Link>
      <h1 className="text-2xl font-bold text-gray-900">Institute login</h1>
      <p className="mt-1 text-sm text-gray-600">For institute owners and teachers.</p>
      <ActionForm action={signIn} submitLabel="Sign in" pendingLabel="Signing in..." className="card mt-6 space-y-4" resetOnSuccess={false}>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
      </ActionForm>
      <p className="mt-4 text-sm text-gray-600">
        New institute? <Link href="/signup" className="font-medium text-brand-600 hover:underline">Register here</Link>
      </p>
    </main>
  );
}
