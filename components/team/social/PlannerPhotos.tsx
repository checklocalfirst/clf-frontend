"use client";

import Link from "next/link";
import { useState } from "react";
import Banner from "@/components/admin/look/Banner";
import { Cover } from "@/components/admin/look/cards";
import { bannerText, lookText, lookTitle, whiteCard } from "@/components/admin/look/styles";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import PhotoDropzone from "@/components/photos/PhotoDropzone";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { ImageCheckError } from "@/lib/compressImage";
import { todayInReno, type SocialBusiness } from "@/lib/team/socialPlanner";
import { addTeamPhoto, deleteTeamPhoto, listTeamPhotos, saveLink, type TeamPhoto } from "@/lib/team/teamPhotos";
import { useApiResource } from "@/lib/useApiResource";
import PremiumMark from "@/components/admin/PremiumMark";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader, plannerHref, secondaryButton } from "./shared";

/** The album for photos that aren't of one business. */
const GENERAL = "reno";

/** Every photo we have: each listing's, and the ones we took. `album` opens one business, or "reno". */
export default function PlannerPhotos({ month, album, businesses, businessesError, reloadBusinesses }: { month: string; album: string | null; businesses: SocialBusiness[] | null; businessesError: string | null; reloadBusinesses: () => void }) {
  const { data: ours, error, refetch, setData } = useApiResource(listTeamPhotos, []);
  const [search, setSearch] = useState("");
  const business = businesses?.find(({ id }) => String(id) === album) ?? null;
  const open = album === GENERAL || business;
  const albumHref = (id: number | string) => `${plannerHref(month, "photos")}&album=${id}`;

  let content;
  if (!ours || !businesses) {
    content =
      error || businessesError ? (
        <LoadError
          message={error ?? businessesError ?? ""}
          retry={() => {
            refetch();
            reloadBusinesses();
          }}
        />
      ) : (
        <p className={lookText}>Loading…</p>
      );
  } else if (open) {
    const mine = ours.filter(({ business_id }) => business_id === (business?.id ?? null));
    content = (
      <Album
        // Each album starts its own uploads.
        key={album}
        business={business}
        ours={mine}
        month={month}
        onAdded={(photo) => setData((now) => [photo, ...(now ?? [])])}
        onDeleted={(id) => setData((now) => now?.filter((photo) => photo.id !== id) ?? null)}
      />
    );
  } else {
    const wanted = search.trim().toLowerCase();
    const albums = [
      ...(wanted ? [] : [{ id: GENERAL as number | string, name: "Reno and general", photos: ours.filter(({ business_id }) => business_id === null) }]),
      ...[...businesses]
        .filter(({ name }) => name.toLowerCase().includes(wanted))
        .sort((a, b) => a.name.trim().localeCompare(b.name.trim()))
        .map(({ id, name, photos }) => ({ id, name: name.trim(), photos: [...ours.filter((photo) => photo.business_id === id), ...photos.filter(({ type }) => type !== "team")] })),
    ];
    content = (
      <>
        <label className="flex max-w-[360px] flex-col gap-1 font-body font-semibold text-[13px] text-[#423926]">
          Find a business
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="h-[52px] rounded-full border border-[#9ca889] bg-white px-5 font-normal text-[14px]" />
        </label>
        {albums.length === 0 && <p className={lookText}>No live business has that name.</p>}
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {albums.map(({ id, name, photos }) => (
            <li key={id} className={`${whiteCard} relative flex flex-col overflow-hidden transition-colors hover:border-[#2c4a34]`}>
              <Picture src={photos[0]?.thumb} sizes="(min-width: 1536px) 17vw, (min-width: 1024px) 25vw, 50vw" className="aspect-square" />
              <Link href={albumHref(id)} className="px-4 pt-3 font-body font-semibold text-[16px] leading-tight text-[#253022] after:absolute after:inset-0">
                {name}
                {typeof id === "number" && <PremiumMark id={id} />}
              </Link>
              <span className="px-4 pb-4 font-body text-[13px] text-[#596155]">
                {photos.length} {photos.length === 1 ? "photo" : "photos"}
              </span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PlannerHeader month={month} view="photos" newPostHref={`${PLANNER_PATH}?new=${todayInReno()}&month=${month}`} />
      {!open && (
        <Banner title="All Our Photos, in One Place" script="Real people. Real shops." photos={["/about-neighbors-in-the-park.jpg"]} compact>
          <p className={bannerText}>
            The ones on each listing, and the ones we take. Open an album to add photos, save them to your phone or computer, or
            start a post.
          </p>
        </Banner>
      )}
      {open && (
        <Link href={plannerHref(month, "photos")} className={`${linkClass} w-fit font-body text-[14px]`}>
          ← All albums
        </Link>
      )}
      {content}
    </div>
  );
}

function Picture({ src, sizes, className }: { src: string | undefined; sizes: string; className: string }) {
  return (
    <span className={`relative block overflow-hidden bg-[#d9d4cc] ${className}`}>
      {src && <Cover url={src} sizes={sizes} />}
    </span>
  );
}

type Upload = { done: number; total: number; problems: string[] };

function Album({
  business,
  ours,
  month,
  onAdded,
  onDeleted,
}: {
  business: SocialBusiness | null;
  ours: TeamPhoto[];
  month: string;
  onAdded: (photo: TeamPhoto) => void;
  onDeleted: (id: number) => void;
}) {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();
  const [upload, setUpload] = useState<Upload | null>(null);
  const uploading = upload !== null && upload.done < upload.total;
  const listed = business?.photos.filter(({ type }) => type !== "team") ?? [];
  const name = business?.name.trim() ?? "Reno and general";
  const fileName = business?.slug ?? "reno";

  // One at a time: opening several big photos at once can crash a phone's browser.
  async function add(files: File[]) {
    if (!token || uploading || files.length === 0) return;
    const problems: string[] = [];
    setUpload({ done: 0, total: files.length, problems });
    for (const [i, file] of files.entries()) {
      try {
        onAdded(await addTeamPhoto(token, file, business?.id ?? null));
      } catch (err) {
        const reason = err instanceof ApiError || err instanceof ImageCheckError ? err.message : "It didn't upload. Check your connection and try again.";
        problems.push(`${file.name}: ${reason}`);
      }
      setUpload({ done: i + 1, total: files.length, problems: [...problems] });
    }
  }

  function remove(id: number) {
    confirm.ask({
      title: "Delete this photo?",
      body: "It's gone for the whole team. Save a copy first if you might want it later.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deleteTeamPhoto(token, id);
        onDeleted(id);
        toast.success("Photo deleted.");
      },
    });
  }

  const grid = (photos: { id: number; url: string; thumb: string }[], label: string, prefix: string, canDelete: boolean) => (
    <ul aria-label={label} className="grid grid-cols-2 gap-4 sm:grid-cols-4 2xl:grid-cols-6">
      {photos.map(({ id, url, thumb }, i) => (
        <li key={id} className="flex flex-col gap-1 font-body text-[13px]">
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open photo ${i + 1} full size`}>
            <Picture src={thumb} sizes="(min-width: 640px) 25vw, 50vw" className="aspect-square rounded-[18px] hover:opacity-90" />
          </a>
          <span className="flex gap-4">
            <a href={saveLink(url, `${fileName}-${prefix}${i + 1}`)} target="_blank" rel="noopener noreferrer" aria-label={`Save photo ${i + 1}`} className={linkClass}>
              Save
            </a>
            {canDelete && (
              <button type="button" onClick={() => remove(id)} aria-label={`Delete photo ${i + 1}`} className={`${linkClass} cursor-pointer`}>
                Delete
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-body font-bold text-[24px] text-[#253022]">{name}<PremiumMark id={business?.id} /></h3>
        {business && !business.premium ? (
          <p className={lookText}>On Basic: these photos are for their listing, not for posts or stories.</p>
        ) : (
          <Link href={`${PLANNER_PATH}?new=idea&${business ? `business=${business.id}` : "kind=reno"}&month=${month}`} className={secondaryButton}>
            {business ? "Plan a post about them" : "Plan a Reno post"}
          </Link>
        )}
      </div>

      <section aria-labelledby="photos-ours" className="flex flex-col gap-3">
        <div>
          <h4 id="photos-ours" className={lookTitle}>
            Photos We Took ({ours.length})
          </h4>
          <p className={lookText}>These don&apos;t show on the website. Add photos we took, or have the OK to use.</p>
        </div>
        <PhotoDropzone onFiles={add} disabled={uploading} />
        {upload && (
          <div role="status" className="flex flex-col gap-1 font-body text-[14px] text-[#423926]">
            <p>
              {uploading
                ? `Adding ${upload.done + 1} of ${upload.total}. Keep this page open.`
                : `${upload.total - upload.problems.length} of ${upload.total} added.`}
            </p>
            {uploading && <progress value={upload.done} max={upload.total} aria-label="Photos added" className="w-full max-w-[420px] accent-[#2c4a34]" />}
            {upload.problems.length > 0 && (
              <ul className="list-disc pl-5 text-red-700">
                {upload.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {grid(ours, "Photos we took", "clf-", true)}
      </section>

      {business && (
        <section aria-labelledby="photos-listing" className="flex flex-col gap-3">
          <div>
            <h4 id="photos-listing" className={lookTitle}>
              On Their Listing ({listed.length})
            </h4>
            <p className={lookText}>Some of these came from the owner&apos;s own website, so check they&apos;re happy for us to share them.</p>
          </div>
          {grid(listed, "Photos on their listing", "listing-", false)}
        </section>
      )}
      {confirm.dialog}
    </>
  );
}
