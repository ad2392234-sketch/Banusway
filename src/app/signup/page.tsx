import Link from "next/link";
import { signUpInstitute } from "../admin/actions";
import { ActionForm } from "@/components/ActionForm";

export default function Signup() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="mb-8 text-xl font-bold text-brand-700">DoubtDesk</Link>
      <h1 className="text-2xl font-bold text-gray-900">Register your institute</h1>
      <p className="mt-1 text-sm text-gray-600">Starts on the free trial plan. Each institute&apos;s data is kept separate.</p>
      <ActionForm action={signUpInstitute} submitLabel="Create institute" pendingLabel="Creating..." className="card mt-6 space-y-4" resetOnSuccess={false}>
        <div>
          <label className="label" htmlFor="instituteName">Institute name</label>
          <input id="instituteName" name="instituteName" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="city">City</label>
          <input id="city" name="city" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="fullName">Your name</label>
          <input id="fullName" name="fullName" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" minLength={8} className="input" required />
        </div>
      </ActionForm>
    </main>
  );
}
