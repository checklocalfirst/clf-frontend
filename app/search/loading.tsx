import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";

/** The page's shape while results load: heading, search box, then photo cards. */
export default function SearchLoading() {
  return (
    <>
      <Header />
      <main className="bg-cream-warm px-5 md:px-10 pt-10 md:pt-16 pb-14 md:pb-20">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center">
          <div className="h-9 w-3/4 max-w-[640px] animate-pulse rounded bg-border md:h-14" />
          <div className="mt-8 w-full max-w-[720px]">
            <SearchBar className="w-full" />
          </div>
          <div className="mt-28 grid w-full animate-pulse grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-12">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-3">
                <div className="aspect-square w-full rounded-[12px] bg-warm-gray" />
                <div className="h-5 w-3/4 rounded bg-border" />
                <div className="h-4 w-1/2 rounded bg-border" />
              </div>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
