import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-8">
      <header className="flex items-center justify-between">
        <span className="text-xl font-bold text-brand-700">DoubtDesk</span>
        <Link href="/admin/login" className="text-sm font-medium text-gray-600 hover:text-gray-900">
          Institute login
        </Link>
      </header>

      <section className="mt-16 grid gap-10 md:grid-cols-2 md:items-center">
        <div>
          <h1 className="text-4xl font-bold leading-tight text-gray-900 md:text-5xl">
            Doubts solved at 11 pm, the way your teachers explain them.
          </h1>
          <p className="mt-4 text-lg text-gray-600">
            DoubtDesk is an AI doubt desk for JEE and NEET coaching institutes. It answers only from your institute&apos;s own notes,
            cites the chapter and page, replies in English, Hindi or Hinglish, and hands anything it isn&apos;t sure about to a teacher.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/student" className="btn-primary px-6 py-3 text-base">
              I&apos;m a student
            </Link>
            <Link href="/signup" className="btn-secondary px-6 py-3 text-base">
              Register your institute
            </Link>
          </div>
        </div>
        <div className="card space-y-3 bg-white">
          <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600 px-4 py-2 text-sm text-white">
            Sir, lift mein weight zyada kyun lagta hai jab wo upar accelerate karti hai?
          </div>
          <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-gray-100 px-4 py-3 text-sm text-gray-800">
            <p>
              Dekho, yahan <strong>Newton ka second law</strong> lagega. Lift ke frame mein do forces hain: weight mg neeche aur normal
              reaction N upar...
            </p>
            <p className="mt-2">
              <strong>N = m(g + a)</strong>, isliye weighing machine zyada padhti hai.
            </p>
            <p className="mt-2 text-xs text-gray-500">Physics &gt; Laws of Motion, p. 4</p>
          </div>
        </div>
      </section>

      <section className="mt-20 grid gap-4 md:grid-cols-3">
        {[
          ["Grounded in your notes", "Upload chapter PDFs and question banks. Answers cite the chapter and page they came from."],
          ["Teachers stay in the loop", "Unsure answers are flagged for teachers. Their replies are reused for similar doubts."],
          ["See where students struggle", "Weekly most-asked topics by chapter, searchable doubt history, and practice tests."],
        ].map(([title, text]) => (
          <div key={title} className="card">
            <h3 className="font-semibold text-gray-900">{title}</h3>
            <p className="mt-1 text-sm text-gray-600">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
