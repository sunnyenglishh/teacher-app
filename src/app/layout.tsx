import type { Metadata, Viewport } from "next";
import { Baloo_2, Mukta } from "next/font/google";
import { CapacitorBridge } from "@/components/CapacitorBridge";
import "./globals.css";

const baloo2 = Baloo_2({
  variable: "--font-baloo",
  subsets: ["devanagari", "latin"],
  weight: ["500", "600", "700", "800"],
});

const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c1220",
};

export const metadata: Metadata = {
  title: "नन्हे गुरु (Nanhe Guru) — खेल-खेल में सीखो",
  description:
    "7 एनिमेटेड 3D हिंदी और इंग्लिश टीचर्स के साथ बच्चों (3–10) के लिए मज़ेदार गणित, हिंदी, इंग्लिश, विज्ञान और स्लेट लेखन का विज्ञापन-मुक्त सुरक्षित खेल।",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="hi"
      suppressHydrationWarning
      className={`${baloo2.variable} ${mukta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.ngLoaderSeen=localStorage.getItem('nanhe_guru_story_loader_seen_v1')==='1'?'1':'0'}catch(e){document.documentElement.dataset.ngLoaderSeen='0'}",
          }}
        />
        <CapacitorBridge />
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});});}",
          }}
        />
      </body>
    </html>
  );
}
