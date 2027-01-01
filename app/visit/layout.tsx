import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import "@/components/listing/signup-look.css";

export default function VisitLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="signup-look bg-cream-warm min-h-[calc(100vh-96px)] px-4 py-10 md:py-16">
        <div className="max-w-[760px] mx-auto">{children}</div>
      </main>
      <Footer />
    </>
  );
}
