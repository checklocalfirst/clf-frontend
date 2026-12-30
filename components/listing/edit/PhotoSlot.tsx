"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import ListingLogo from "@/app/businesses/[slug]/_components/ListingLogo";
import StoredPhoto from "@/components/photos/StoredPhoto";
import SortablePhotoGrid from "@/components/photos/SortablePhotoGrid";
import { PHOTO_ACCEPT } from "@/lib/compressImage";
import { choosePhotoLabel, GALLERY_SPOT, isSingleSpot, moveLabel, replacePhotoLabel, spotFromKey, spotKey, spotLabel, type PhotoSpot, type SingleSpot } from "@/lib/photos/model";
import { photoDragProps, usePhotoDrop } from "@/lib/photos/usePhotoDrop";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { exampleFor, GALLERY_EXAMPLES, type ExamplePhoto } from "./examplePhotos";
import type { PhotoEditing, SlotPhoto, SlotState } from "./photoEditing";

// The listing is drawn scaled down (ListingFrame). --ui undoes the scale, so these words
// stay readable whatever the size of the window.
// They're big where there's room (Tessa, Dec 2026) and smaller in a phone's small squares:
// @min-[…] looks at the width of the place itself, and cqw is a hundredth of it, so on a
// small window the box never covers the example or photo behind it.
const textCls = "font-body text-[length:calc(12px*var(--ui,1))] @min-[240px]:text-[length:min(calc(14px*var(--ui,1)),5cqw)] leading-[1.35]";
const titleCls =
  "font-display font-bold text-[length:calc(15px*var(--ui,1))] @min-[240px]:text-[length:min(calc(20px*var(--ui,1)),6.4cqw)] @min-[700px]:text-[length:min(calc(26px*var(--ui,1)),4cqw)] leading-[1.25]";
const buttonCls =
  "inline-flex items-center justify-center rounded-[calc(6px*var(--ui,1))] bg-white px-[calc(10px*var(--ui,1))] py-[calc(6px*var(--ui,1))] font-display text-[length:calc(13px*var(--ui,1))] font-bold uppercase leading-none text-[#253022] shadow-sm transition-colors hover:bg-[#f0f5ee] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34]";

/** What a place asks for: while empty (with a hint), and once it has a photo ("New"). */
const ASK: Record<PhotoSpot["placement"], { drag: string; tap: string; hint?: string; dragNew?: string; tapNew?: string }> = {
  logo: { drag: "Drag logo here", tap: "Add logo", dragNew: "Drag a new logo here", tapNew: "Change logo" },
  main: { drag: "Drag your main photo here", tap: "Add your main photo", hint: "Your shop, your work, or you doing what you do. Wide photos look best." },
  feature: {
    drag: "Drag feature photo here",
    tap: "Add feature photo",
    hint: "The outside of your shop. No shop? Your booth, your van, or you at work.",
  },
  portrait: { drag: "Drag a photo of the owner here", tap: "Add owner photo", hint: "People like to know who they're supporting." },
  timeline: { drag: "Drag a photo here", tap: "Add a photo" },
  gallery: { drag: "Drag gallery photos here", tap: "Add gallery photos", dragNew: "Drag more photos here", tapNew: "Add more", hint: "At least 5. 10 or more is ideal, and even more is best!" },
};

function FileInput({ label, multiple, disabled, onFiles }: { label: string; multiple?: boolean; disabled: boolean; onFiles: (files: File[]) => void }) {
  return (
    <input
      type="file"
      accept={PHOTO_ACCEPT}
      multiple={multiple}
      disabled={disabled}
      aria-label={label}
      className="sr-only"
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = ""; // so choosing the same file again still fires onChange
        if (files.length > 0) onFiles(files);
      }}
    />
  );
}

/** "Drag gallery photos here, or browse". Dragging needs a mouse, so touch screens say "Add gallery photos". */
function Ask({ drag, tap }: { drag: string; tap: string }) {
  const touch = useMediaQuery("(hover: none)");
  if (touch) return <span className="text-[#2c4a34] underline">{tap}</span>;
  return (
    <>
      {drag}, or <span className="text-[#2c4a34] underline">browse</span>
    </>
  );
}

/** An empty place: the whole box is the button that opens the file picker. */
function EmptyBox({
  spot,
  note,
  example,
  dragging,
  disabled,
  onFiles,
}: {
  spot: PhotoSpot;
  note?: string | null;
  example?: ExamplePhoto;
  dragging: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}) {
  const ask = ASK[spot.placement];
  const logo = spot.placement === "logo";
  const boxCls = `border-2 border-dashed transition-colors ${dragging ? "border-[#2c4a34] bg-[#dfe9dc]" : "border-[#2c4a34]/60 bg-white group-hover:bg-[#f0f5ee]"}`;
  const words = (
    <>
      <span className={logo ? "font-display text-[length:min(calc(14px*var(--ui,1)),11.5cqw)] font-bold leading-[1.15]" : titleCls}>
        <Ask drag={ask.drag} tap={ask.tap} />
      </span>
      {ask.hint && !note && <span className={`${textCls} ${example ? "hidden @min-[240px]:block" : ""} max-w-[calc(400px*var(--ui,1))] text-[#596155]`}>{ask.hint}</span>}
      {note && !logo && <span className={`${textCls} max-w-[calc(400px*var(--ui,1))] text-red-700`}>{note}</span>}
    </>
  );
  const wordsCls = "flex flex-col items-center justify-center gap-[calc(6px*var(--ui,1))] text-center text-[#423926]";
  return (
    <label
      className={`group absolute inset-0 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34] ${
        example
          ? "flex items-end justify-center p-[calc(10px*var(--ui,1))]"
          : `${wordsCls} ${boxCls} ${logo ? "rounded-full p-[4%]" : "rounded-[12px] p-[calc(12px*var(--ui,1))]"}`
      }`}
    >
      <FileInput label={isSingleSpot(spot) ? choosePhotoLabel(spot) : "Choose photos"} multiple={!isSingleSpot(spot)} disabled={disabled} onFiles={onFiles} />
      {example ? (
        <>
          <Example photo={example} />
          <span className={`relative rounded-[12px] px-[calc(16px*var(--ui,1))] py-[calc(14px*var(--ui,1))] ${wordsCls} ${boxCls}`}>{words}</span>
        </>
      ) : (
        words
      )}
    </label>
  );
}

/** What a good photo for a place looks like, faded, so nobody takes it for their own. */
function Example({ photo }: { photo: ExamplePhoto }) {
  return (
    <>
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes="50vw"
        className="object-cover opacity-75"
        style={photo.position ? { objectPosition: photo.position } : undefined}
        draggable={false}
      />
      <span className="pointer-events-none absolute left-[calc(10px*var(--ui,1))] top-[calc(10px*var(--ui,1))] rounded-full bg-[#253022] px-[calc(10px*var(--ui,1))] py-[calc(5px*var(--ui,1))] font-display text-[length:calc(12px*var(--ui,1))] font-bold uppercase leading-none text-white">
        Example
      </span>
    </>
  );
}

const STATE_LABEL: Record<SlotState, string | null> = { live: null, review: "In review", sending: "Adding…", held: null, failed: "Not added" };

/** "Adjust, move or delete": what the button under a photo's box opens. */
function menuLabel(photo: SlotPhoto): string {
  const has = (label: string) => photo.actions.some((action) => action.label === label);
  const words = [has("Adjust") && "Adjust", photo.moves.length > 0 && "move", has("Hide") && "hide", has("Delete") && "delete"].filter((w): w is string => !!w);
  const text = words.length > 1 ? `${words.slice(0, -1).join(", ")} or ${words.at(-1)}` : (words[0] ?? "Change");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The same dashed box as an empty place, on top of a photo that's there, so nobody misses
 * that it can be changed (Tessa, Dec 2026): drop or browse for a new one, and under it a
 * button for everything else.
 */
function PhotoMenu({
  photo,
  spot,
  disabled,
  onFiles,
  onMove,
}: {
  photo: SlotPhoto;
  spot: PhotoSpot;
  disabled: boolean;
  onFiles: (files: File[]) => void;
  onMove: (to: PhotoSpot) => void;
}) {
  const [open, setOpen] = useState(false);
  if (photo.state === "sending") return null;
  const logo = spot.placement === "logo";
  const ask = ASK[spot.placement];
  // A photo that needs an answer shows its buttons straight away.
  const asking = photo.state === "held" || photo.state === "failed";
  const linkCls = `${textCls} font-semibold text-[#423926] underline hover:text-[#2c4a34] cursor-pointer`;
  // One thing to do (a photo in review can only be deleted) needs no menu.
  const only = photo.actions.length === 1 && photo.moves.length === 0 ? photo.actions[0] : null;

  if (!open && !asking) {
    return (
      <div
        className={`absolute z-20 flex flex-col items-center gap-[calc(6px*var(--ui,1))] rounded-[12px] border-2 border-dashed border-[#2c4a34]/60 bg-white px-[calc(10px*var(--ui,1))] py-[calc(10px*var(--ui,1))] text-center text-[#423926] ${
          logo
            ? "left-0 top-[calc(100%+10px*var(--ui,1))] w-[calc(270px*var(--ui,1))]"
            : "inset-x-[calc(10px*var(--ui,1))] bottom-[calc(10px*var(--ui,1))] mx-auto max-w-[calc(520px*var(--ui,1))]"
        }`}
      >
        <label
          className={`${logo ? "font-display text-[length:calc(16px*var(--ui,1))] font-bold leading-[1.25]" : titleCls} cursor-pointer rounded focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34]`}
        >
          <FileInput
            label={isSingleSpot(spot) ? replacePhotoLabel(spot) : `Choose more photos, from ${photo.name}`}
            multiple={!isSingleSpot(spot)}
            disabled={disabled}
            onFiles={onFiles}
          />
          <Ask drag={ask.dragNew ?? "Drag a new photo here"} tap={ask.tapNew ?? "Change photo"} />
        </label>
        {only ? (
          <button type="button" aria-label={only.name} disabled={only.disabled} onClick={only.run} className={linkCls}>
            {only.label}
          </button>
        ) : (
          <button type="button" aria-expanded={false} aria-label={`${menuLabel(photo)}: ${photo.name}`} onClick={() => setOpen(true)} className={linkCls}>
            {menuLabel(photo)}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      className={
        logo
          ? "absolute left-0 top-[calc(100%+10px*var(--ui,1))] z-40 flex w-max max-w-[calc(260px*var(--ui,1))] flex-wrap gap-[calc(8px*var(--ui,1))] rounded-[12px] bg-[#253022] p-[calc(12px*var(--ui,1))] shadow-lg"
          : "absolute inset-0 z-20 flex flex-wrap content-center items-center justify-center gap-[calc(8px*var(--ui,1))] overflow-y-auto bg-[#253022]/80 p-[calc(8px*var(--ui,1))]"
      }
    >
      {photo.note && <p className={`${textCls} w-full text-center text-white`}>{photo.note}</p>}
      {asking && isSingleSpot(spot) && (
        <label className={buttonCls}>
          <FileInput label={replacePhotoLabel(spot)} disabled={disabled} onFiles={onFiles} />
          Choose another
        </label>
      )}
      {photo.actions.map((action) => (
        <button key={action.label} type="button" aria-label={action.name} disabled={action.disabled} onClick={action.run} className={buttonCls}>
          {action.label}
        </button>
      ))}
      {photo.moves.length > 0 && (
        <select
          aria-label={`Move ${photo.name} to`}
          value=""
          onChange={(e) => {
            const to = spotFromKey(e.target.value);
            if (to) onMove(to);
          }}
          className={`${buttonCls} max-w-full`}
        >
          <option value="">Move to…</option>
          {photo.moves.map((to) => (
            <option key={spotKey(to)} value={spotKey(to)}>
              {moveLabel(to)}
            </option>
          ))}
        </select>
      )}
      {!asking && (
        <button type="button" autoFocus aria-label={`Done: ${photo.name}`} onClick={() => setOpen(false)} className={buttonCls}>
          Done
        </button>
      )}
    </div>
  );
}

function StateBadge({ photo, logo }: { photo: SlotPhoto; logo: boolean }) {
  const label = photo.state === "sending" && photo.note ? photo.note : STATE_LABEL[photo.state];
  if (!label) return null;
  return (
    <span
      className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-full bg-[#faf6e9] px-[calc(8px*var(--ui,1))] py-[calc(3px*var(--ui,1))] font-display text-[length:calc(10px*var(--ui,1))] font-bold uppercase leading-none text-[#423926] shadow-sm ${
        logo ? "left-1/2 top-[-12%] -translate-x-1/2" : "left-[calc(10px*var(--ui,1))] top-[calc(14px*var(--ui,1))]"
      }`}
    >
      {label}
    </span>
  );
}

function Picture({ photo, spot, sizes }: { photo: SlotPhoto; spot: PhotoSpot; sizes: string }) {
  if (!photo.card) return null;
  if (spot.placement === "logo") return <ListingLogo logo={photo.card} className="h-full w-full" alt={photo.name} />;
  return <StoredPhoto photo={photo.card} alt={photo.name} sizes={sizes} draggable={false} />;
}

/**
 * One place on the editable listing that holds a photo, filling the frame the listing gives
 * it: a box to drop a photo in, which stays on top of the photo once there is one. A photo file or
 * another photo dropped on it goes here.
 */
export function PhotoSlot({ editing, spot, examples = false, sizes = "50vw" }: { editing: PhotoEditing; spot: SingleSpot; examples?: boolean; sizes?: string }) {
  const { photo, note } = editing.at(spot);
  const disabled = !editing.canAdd(spot);
  const addFiles = (files: File[]) => editing.add(files, spot);
  const { dragging, dropProps } = usePhotoDrop({
    disabled,
    onFiles: addFiles,
    onPhoto: (id) => {
      if (id !== photo?.id) editing.move(id, spot);
    },
  });
  const logo = spot.placement === "logo";
  const canDrag = photo?.state === "live" && photo.id !== null;
  return (
    <div
      {...dropProps}
      role="group"
      aria-label={spotLabel(spot)}
      tabIndex={-1}
      data-photo-slot=""
      data-spot={spotKey(spot)}
      data-filled={photo?.card ? "" : undefined}
      className="@container absolute inset-0 outline-none"
    >
      {photo?.card ? (
        <>
          <div
            {...(canDrag ? photoDragProps(photo.id!) : {})}
            className={`absolute inset-0 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${photo.state === "sending" ? "opacity-60" : ""}`}
          >
            <Picture photo={photo} spot={spot} sizes={sizes} />
          </div>
          <StateBadge photo={photo} logo={logo} />
          {dragging && (
            <div className={`pointer-events-none absolute inset-0 z-10 border-4 border-dashed border-[#2c4a34] bg-[#f0f5ee]/60 ${logo ? "rounded-full" : "rounded-[12px]"}`} />
          )}
          {/* A new key closes the menu when another photo takes the place. */}
          <PhotoMenu key={photo.key} photo={photo} spot={spot} disabled={disabled} onFiles={addFiles} onMove={(to) => photo.id !== null && editing.move(photo.id, to)} />
        </>
      ) : (
        <EmptyBox
          spot={spot}
          example={examples ? exampleFor(spot) : undefined}
          note={photo ? (photo.note ?? STATE_LABEL[photo.state]) : note}
          dragging={dragging}
          disabled={disabled}
          onFiles={addFiles}
        />
      )}
    </div>
  );
}

const tileCls = "@container relative aspect-square overflow-hidden rounded-[10px] md:rounded-[12px] bg-[#c9d2cf]";

function GalleryTile({ photo, editing }: { photo: SlotPhoto; editing: PhotoEditing }) {
  const canDrag = photo.state === "live" && photo.id !== null;
  return (
    <div className={tileCls} data-photo-slot="">
      <div
        {...(canDrag ? photoDragProps(photo.id!) : {})}
        className={`absolute inset-0 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${photo.state === "sending" ? "opacity-60" : ""}`}
      >
        <Picture photo={photo} spot={GALLERY_SPOT} sizes="33vw" />
      </div>
      <StateBadge photo={photo} logo={false} />
      <PhotoMenu
        photo={photo}
        spot={GALLERY_SPOT}
        disabled={!editing.canAdd(GALLERY_SPOT)}
        onFiles={(files) => editing.add(files, GALLERY_SPOT)}
        onMove={(to) => photo.id !== null && editing.move(photo.id, to)}
      />
    </div>
  );
}

/**
 * The listing's row of photos, all in view while editing (on the listing they scroll): a box
 * to add more, then the photos, in order. `lead` goes first: on a phone the feature photo
 * leads the row.
 */
export function GallerySlot({ editing, examples = false, lead }: { editing: PhotoEditing; examples?: boolean; lead?: ReactNode }) {
  const live = editing.gallery.filter((p): p is SlotPhoto & { id: number } => p.state === "live" && p.id !== null);
  const others = editing.gallery.filter((p) => p.state !== "live");
  // Five photos at least: examples stand in for the ones still missing.
  const missing = examples ? GALLERY_EXAMPLES.slice(editing.gallery.length) : [];
  const addFiles = (files: File[]) => editing.add(files, GALLERY_SPOT);
  const disabled = !editing.canAdd(GALLERY_SPOT);
  const { dragging, dropProps } = usePhotoDrop({ disabled, onFiles: addFiles, onPhoto: (id) => editing.moveInGallery(id, 0) });
  return (
    <div className="bg-[#faf6e9] px-[16px] pb-[32px] pt-[8px] md:px-[64px] md:pb-[48px] md:pt-[16px]" role="group" aria-label="Gallery" tabIndex={-1} data-spot="gallery">
      <SortablePhotoGrid
        items={live}
        label="Gallery, in listing order"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6"
        onDrop={editing.moveInGallery}
        onFiles={disabled ? undefined : (files, beforeIndex) => editing.add(files, GALLERY_SPOT, beforeIndex)}
        before={
          <>
            {/* Full width, so there's room to say what it should be. */}
            {lead && <li className="@container relative col-span-2 aspect-[4/3] overflow-hidden rounded-[10px] bg-[#c9d2cf]">{lead}</li>}
            <li {...dropProps} className={tileCls} data-photo-slot="">
              <EmptyBox spot={GALLERY_SPOT} dragging={dragging} disabled={disabled} onFiles={addFiles} />
            </li>
          </>
        }
        after={[
          ...others.map((photo) => (
            <li key={photo.key}>
              {photo.card ? (
                <GalleryTile photo={photo} editing={editing} />
              ) : (
                <div className={`${tileCls} flex flex-col items-center justify-center gap-2 bg-white p-3 text-center`} data-photo-slot="">
                  <p className={`${textCls} ${photo.state === "failed" ? "text-red-700" : "text-[#596155]"}`}>{photo.note ?? "Getting it ready…"}</p>
                  {photo.actions.map((action) => (
                    <button key={action.label} type="button" aria-label={action.name} onClick={action.run} className={`${buttonCls} border border-[#dbe0d9]`}>
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
            </li>
          )),
          ...missing.map((photo) => (
            <li key={photo.src} className={tileCls}>
              <Example photo={photo} />
            </li>
          )),
        ]}
        renderItem={(photo) => <GalleryTile photo={photo} editing={editing} />}
      />
    </div>
  );
}
