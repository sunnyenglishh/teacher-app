import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — नन्हे गुरु (Nanhe Guru)",
  description: "Privacy Policy for Nanhe Guru Kids 3D Learning App (COPPA, DPDP & Google Play Families).",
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

        <p className="text-sm text-slate-400">Updated: January 1, 2027</p>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">1. Children&apos;s Privacy (COPPA, DPDP &amp; Google Play Families)</h2>
          <p className="text-slate-300 leading-relaxed">
            <strong>नन्हे गुरु (Nanhe Guru — com.nanheguru.app)</strong> is designed for children ages 3–10 and families.
            We do <strong>not</strong> sell or share personal information, and we do not collect email addresses,
            phone numbers, photos, or precise location data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">2. Local Display Name, Progress &amp; Writing Slate</h2>
          <p className="text-slate-300 leading-relaxed">
            If a parent enters a child&apos;s display name in Parent Settings, it is stored{" "}
            <strong>only locally</strong> in browser/app <code>localStorage</code> and is{" "}
            <strong>never sent</strong> to our servers. Writing Slate mastery stages (
            <code>nanhe.slate.v1</code>) and missed-question retry memory also stay{" "}
            <strong>100% on-device</strong> with zero names, IDs, or stroke coordinates uploaded. When our
            optional backend is connected, only an anonymous random device ID (<code>kid_...</code>) and
            quiz scores/categories are synced.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">3. Optional Voice Mode (Microphone)</h2>
          <p className="text-slate-300 leading-relaxed">
            Voice Answer Mode is <strong>OFF by default</strong> and gated behind a press-and-hold Parent
            Settings screen plus explicit parental consent. When enabled on supported web browsers, short
            spoken answers are processed either by the browser&apos;s built-in speech recognition service
            (e.g., Chrome/Apple servers) or by our stateless speech-to-text proxy (Sarvam AI{" "}
            <code>saaras:v4</code>) strictly to return the spoken text. Our app and server{" "}
            <strong>never record, save, or log</strong> any child audio.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">4. No Third-Party Ads or Tracking</h2>
          <p className="text-slate-300 leading-relaxed">
            This app contains <strong>zero</strong> third-party advertisements, zero behavioral analytics
            or tracking SDKs, and zero social-media links accessible to children.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">5. Optional Bug Reports &amp; Data Deletion</h2>
          <p className="text-slate-300 leading-relaxed">
            Parents can optionally send a bug report from Parent Settings; it contains only the typed note
            and basic app/device info (no child name or audio). You can clear all local progress anytime by
            clearing app storage/uninstalling. To request deletion of any synced anonymous device record,
            email us at the address below with your app session/device note.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-white">6. Contact Us</h2>
          <p className="text-slate-300 leading-relaxed">
            For any privacy or India DPDP grievance inquiry regarding{" "}
            <strong>nanheguru.in</strong>, please contact us at{" "}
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
