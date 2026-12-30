"use client";

import { useId, useState, type ReactNode } from "react";
import ListingLogo from "@/app/businesses/[slug]/_components/ListingLogo";
import StoredPhoto from "@/components/photos/StoredPhoto";
import SortablePhotoGrid from "@/components/photos/SortablePhotoGrid";
import { PHOTO_ACCEPT } from "@/lib/compressImage";
import { choosePhotoLabel, GALLERY_SPOT, isSingleSpot, moveLabel, replacePhotoLabel, spotFromKey, spotKey, spotLabel, type PhotoSpot, type SingleSpot } from "@/lib/photos/model";
import { photoDragProps, usePhotoDrop } from "@/lib/photos/usePhotoDrop";
import { useMediaQuery } from "@/lib/useMediaQuery";
import type { PhotoEditing, SlotPhoto, SlotState } from "./photoEditing";

// The listing is drawn scaled down (ListingFrame). --ui undoes the scale, so these words
// stay readable whatever the size of the window.
const textCls = "font-body text-[length:calc(12px*var(--ui,1))] leading-[1.35]";
const titleCls = "font-display font-bold text-[length:calc(15px*var(--ui,1))] leading-[1.25]";
const buttonCls =
  "inline-flex items-center justify-center rounded-[calc(6px*var(--ui,1))] bg-white px-[calc(10px*var(--ui,1))] py-[calc(6px*var(--ui,1))] font-display text-[length:calc(11px*var(--ui,1))] font-bold uppercase leading-none text-[#253022] shadow-sm transition-colors hover:bg-[#f0f5ee] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34]";

/** What an empty place asks for. */
const ASK: Record<PhotoSpot["placement"], { drag: string; tap: string; hint?: string }> = {
  logo: { drag: "Drag logo here", tap: "Add logo" },
  main: { drag: "Drag your main photo here", tap: "Add your main photo", hint: "Your shop, your work, or you doing what you do. Wide photos look best." },
  feature: { drag: "Drag a photo here", tap: "Add a photo", hint: "The outside of your shop works well." },
  portrait: { drag: "Drag a photo of you here", tap: "Add a photo of you", hint: "People like to know who they're supporting." },
  timeline: { drag: "Drag a photo here", tap: "Add a photo" },
  gallery: { drag: "Drag photos here", tap: "Add photos", hint: "At least 5. 10 or more is ideal, and even more is best!" },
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

/** An empty place: the whole box is the button that opens the file picker. */
function EmptyBox({ spot, note, dragging, disabled, onFiles }: { spot: PhotoSpot; note?: string | null; dragging: boolean; disabled: boolean; onFiles: (files: File[]) => void }) {
  // Dragging needs a mouse.
  const touch = useMediaQuery("(hover: none)");
  const ask = ASK[spot.placement];
  const logo = spot.placement === "logo";
  return (
    <label
      className={`absolute inset-0 flex flex-col items-center justify-center gap-[calc(6px*var(--ui,1))] border-2 border-dashed text-center text-[#423926] transition-colors cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34] ${
        logo ? "rounded-full p-[6%]" : "rounded-[12px] p-[calc(12px*var(--ui,1))]"
      } ${dragging ? "border-[#2c4a34] bg-[#dfe9dc]" : "border-[#2c4a34]/60 bg-white hover:bg-[#f0f5ee]"}`}
    >
      <FileInput label={isSingleSpot(spot) ? choosePhotoLabel(spot) : "Choose photos"} multiple={!isSingleSpot(spot)} disabled={disabled} onFiles={onFiles} />
      <span className={logo ? "font-display text-[length:calc(11px*var(--ui,1))] font-bold leading-[1.2]" : titleCls}>
        {touch ? ask.tap : ask.drag}
        {!touch && (
          <>
            , or <span className="text-[#2c4a34] underline">browse</span>
          </>
        )}
      </span>
      {ask.hint && !note && <span className={`${textCls} max-w-[calc(340px*var(--ui,1))] text-[#596155]`}>{ask.hint}</span>}
      {note && !logo && <span className={`${textCls} max-w-[calc(340px*var(--ui,1))] text-red-700`}>{note}</span>}
    </label>
  );
}

const STATE_LABEL: Record<SlotState, string | null> = { live: null, review: "In review", sending: "Adding…", held: null, failed: "Not added" };

/** "Change" on a photo, and what it opens: replace, adjust, move, delete. */
function PhotoMenu({ photo, spot, disabled, onFiles, onMove }: { photo: SlotPhoto; spot: PhotoSpot; disabled: boolean; onFiles: (files: File[]) => void; onMove: (to: PhotoSpot) => void }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const logo = spot.placement === "logo";
  // A photo that needs an answer shows its buttons straight away.
  const asking = photo.state === "held" || photo.state === "failed";
  const shown = open || asking;
  if (photo.state === "sending") return null;
  return (
    <div
      className={logo ? "contents" : `absolute inset-0 z-20 flex flex-col ${shown ? "bg-[#253022]/70" : "pointer-events-none"}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {!asking && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={`${open ? "Done" : "Change"}: ${photo.name}`}
          onClick={() => setOpen((o) => !o)}
          className={`${buttonCls} pointer-events-auto absolute z-30 ${logo ? "bottom-[-13%] left-1/2 -translate-x-1/2 border border-[#dbe0d9]" : "right-[calc(10px*var(--ui,1))] top-[calc(10px*var(--ui,1))]"}`}
        >
          {open ? "Done" : "Change"}
        </button>
      )}
      {shown && (
        <div
          id={menuId}
          className={
            logo
              ? "absolute left-0 top-[calc(100%+20px*var(--ui,1))] z-40 flex w-max max-w-[calc(250px*var(--ui,1))] flex-wrap gap-[calc(8px*var(--ui,1))] rounded-[12px] bg-[#253022] p-[calc(12px*var(--ui,1))] shadow-lg"
              : `m-auto flex flex-wrap items-center justify-center gap-[calc(8px*var(--ui,1))] p-[calc(8px*var(--ui,1))] ${asking ? "" : "pt-[calc(40px*var(--ui,1))]"}`
          }
        >
          {photo.note && <p className={`${textCls} w-full text-center text-white`}>{photo.note}</p>}
          {isSingleSpot(spot) && (
            <label className={buttonCls}>
              <FileInput label={replacePhotoLabel(spot)} disabled={disabled} onFiles={onFiles} />
              Replace
            </label>
          )}
          {photo.actions.map((action) => (
            <button
              key={action.label}
              type="button"
              aria-label={action.name}
              disabled={action.disabled}
              onClick={action.run}
              className={buttonCls}
            >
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
        </div>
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
 * it: a box to drop a photo in, or the photo itself with a "Change" button. A photo file or
 * another photo dropped on it goes here.
 */
export function PhotoSlot({ editing, spot, sizes = "50vw" }: { editing: PhotoEditing; spot: SingleSpot; sizes?: string }) {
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
      className="absolute inset-0 outline-none"
    >
      {photo?.card ? (
        <>
          <div {...(canDrag ? photoDragProps(photo.id!) : {})} className={`absolute inset-0 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${photo.state === "sending" ? "opacity-60" : ""}`}>
            <Picture photo={photo} spot={spot} sizes={sizes} />
          </div>
          <StateBadge photo={photo} logo={logo} />
          {dragging && <div className={`pointer-events-none absolute inset-0 z-10 border-4 border-dashed border-[#2c4a34] bg-[#f0f5ee]/60 ${logo ? "rounded-full" : "rounded-[12px]"}`} />}
          {/* A new key closes the menu when another photo takes the place. */}
          <PhotoMenu key={photo.key} photo={photo} spot={spot} disabled={disabled} onFiles={addFiles} onMove={(to) => photo.id !== null && editing.move(photo.id, to)} />
        </>
      ) : (
        <EmptyBox spot={spot} note={photo ? (photo.note ?? STATE_LABEL[photo.state]) : note} dragging={dragging} disabled={disabled} onFiles={addFiles} />
      )}
    </div>
  );
}

const tileCls = "relative aspect-square overflow-hidden rounded-[10px] md:rounded-[12px] bg-[#c9d2cf]";

function GalleryTile({ photo, editing }: { photo: SlotPhoto; editing: PhotoEditing }) {
  const canDrag = photo.state === "live" && photo.id !== null;
  return (
    <div className={tileCls} data-photo-slot="">
      <div {...(canDrag ? photoDragProps(photo.id!) : {})} className={`absolute inset-0 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${photo.state === "sending" ? "opacity-60" : ""}`}>
        <Picture photo={photo} spot={GALLERY_SPOT} sizes="33vw" />
      </div>
      <StateBadge photo={photo} logo={false} />
      <PhotoMenu photo={photo} spot={GALLERY_SPOT} disabled={false} onFiles={() => {}} onMove={(to) => photo.id !== null && editing.move(photo.id, to)} />
    </div>
  );
}

/**
 * The listing's row of photos, all in view while editing (on the listing they scroll): a box
 * to add more, then the photos, in order. `lead` goes first: on a phone the feature photo
 * leads the row.
 */
export function GallerySlot({ editing, lead }: { editing: PhotoEditing; lead?: ReactNode }) {
  const live = editing.gallery.filter((p): p is SlotPhoto & { id: number } => p.state === "live" && p.id !== null);
  const others = editing.gallery.filter((p) => p.state !== "live");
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
            {lead && <li className={tileCls}>{lead}</li>}
            <li {...dropProps} className={tileCls} data-photo-slot="">
              <EmptyBox spot={GALLERY_SPOT} dragging={dragging} disabled={disabled} onFiles={addFiles} />
            </li>
          </>
        }
        after={others.map((photo) => (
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
        ))}
        renderItem={(photo) => <GalleryTile photo={photo} editing={editing} />}
      />
    </div>
  );
}
