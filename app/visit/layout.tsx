import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";

export default function VisitLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="bg-[#faf8f5] min-h-[calc(100vh-96px)] px-4 py-10 md:py-16">
        <div className="max-w-[620px] mx-auto">{children}</div>
      </main>
      <Footer />
    </>
  );
}
