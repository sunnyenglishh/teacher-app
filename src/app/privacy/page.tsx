import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — 3D टीचर",
  description: "Privacy Policy for 3D Teacher Kids Learning App (Google Play Families Safe).",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#0c1220] text-slate-100 px-6 py-12">
      <div className="max-w-2xl mx-auto space-y-6 bg-slate-900/70 border border-white/10 rounded-3xl p-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-extrabold text-amber-300">
            Privacy Policy / गोपनीयता नीति
          </h1>
          <Link
            href="/"
            className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-sm font-semibold transition"
          >
            ← वापस खेलें
          </Link>
        </div>

        <p className="text-sm text-slate-400">Effective Date: December 26, 2026</p>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">1. Children&apos;s Privacy (COPPA &amp; Google Play Families)</h2>
          <p className="text-slate-300 leading-relaxed">
            <strong>3D टीचर (3D Teacher Kids Learning App)</strong> is designed specifically for children
            and families. We do <strong>not</strong> collect, store, sell, or share any personally identifiable
            information (PII) such as names, email addresses, phone numbers, photos, microphone recordings,
            or precise location data from children or parents.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">2. Local Progress Only</h2>
          <p className="text-slate-300 leading-relaxed">
            Your child&apos;s selected teacher, language preference (Hindi/English), difficulty level,
            and quiz score are stored strictly on your own device using browser <code>localStorage</code>.
            This data never leaves your device.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">3. No Third-Party Ads or Tracking</h2>
          <p className="text-slate-300 leading-relaxed">
            This app contains <strong>zero</strong> third-party advertisements, zero behavioral tracking SDKs,
            and zero external social-media links accessible to children.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">4. Contact Us</h2>
          <p className="text-slate-300 leading-relaxed">
            If you have any questions about this Privacy Policy, please contact us at{" "}
            <a href="mailto:sunnyenglish.live@gmail.com" className="text-amber-300 underline">
              sunnyenglish.live@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
