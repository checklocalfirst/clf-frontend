// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { AuthUser } from "@/lib/auth";
import type { OwnerBusiness } from "@/lib/directory";
import OwnerPhotoPrompt from "./OwnerPhotoPrompt";

const mocks = vi.hoisted(() => ({ user: null as AuthUser | null, getMyBusiness: vi.fn() }));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/business-dashboard", () => ({ getMyBusiness: mocks.getMyBusiness }));

function signedIn(accountType: AuthUser["accountType"], { token = "token-1", ownsBusiness }: { token?: string; ownsBusiness?: boolean } = {}): AuthUser {
  return { user_id: "owner-1", email: "owner@example.com", accountType, access_token: token, ...(ownsBusiness === undefined ? {} : { ownsBusiness }) };
}

function business(slug: string, flags: { has_approved_photos?: boolean; has_photos_in_review?: boolean } = {}): OwnerBusiness {
  return { slug, owner_user_id: "owner-1", ...flags } as OwnerBusiness;
}

async function renderPrompt(props: { hasApprovedPhotos?: boolean; inReview?: boolean } = {}) {
  const result = render(<OwnerPhotoPrompt slug="sierra-bakes" hasApprovedPhotos={props.hasApprovedPhotos ?? false} inReview={props.inReview ?? false} />);
  await act(async () => {}); // the owner check
  return result;
}

beforeEach(() => {
  mocks.user = null;
  mocks.getMyBusiness.mockReset();
});

afterEach(cleanup);

describe("OwnerPhotoPrompt", () => {
  it("shows a visitor nothing, and asks the API nothing", async () => {
    const { container } = await renderPrompt();
    expect(container.innerHTML).toBe("");
    expect(mocks.getMyBusiness).not.toHaveBeenCalled();
  });

  it("shows a signed-in member nothing, and asks the API nothing: they have no business", async () => {
    mocks.user = signedIn("user");
    const { container } = await renderPrompt();
    expect(container.innerHTML).toBe("");
    expect(mocks.getMyBusiness).not.toHaveBeenCalled();
  });

  it("shows an admin who owns the listing the prompt", async () => {
    mocks.user = signedIn("admin", { ownsBusiness: true });
    mocks.getMyBusiness.mockResolvedValue(business("sierra-bakes", { has_approved_photos: false }));
    await renderPrompt();
    expect(screen.getByRole("link", { name: "Upload photos" })).toBeTruthy();
  });

  it("asks nothing for an admin who owns no business", async () => {
    mocks.user = signedIn("admin", { ownsBusiness: false });
    const { container } = await renderPrompt();
    expect(container.innerHTML).toBe("");
    expect(mocks.getMyBusiness).not.toHaveBeenCalled();
  });

  it("invites the owner to upload when the listing has no photos, linking to the main photo spot", async () => {
    mocks.user = signedIn("business");
    mocks.getMyBusiness.mockResolvedValue(business("sierra-bakes", { has_approved_photos: false, has_photos_in_review: false }));
    await renderPrompt();
    const link = screen.getByRole("link", { name: "Upload photos" });
    expect(link.getAttribute("href")).toBe("/dashboard/photos#spot-main");
    expect(screen.getByText("Only you can see this.")).toBeTruthy();
  });

  it("tells the owner their photo is in review, with a link to manage photos", async () => {
    mocks.user = signedIn("business");
    mocks.getMyBusiness.mockResolvedValue(business("sierra-bakes", { has_approved_photos: false, has_photos_in_review: true }));
    await renderPrompt();
    expect(screen.getByRole("heading", { name: "Your photo is in review" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Manage photos" }).getAttribute("href")).toBe("/dashboard/photos");
    expect(screen.queryByRole("link", { name: "Upload photos" })).toBeNull();
  });

  it("uses the page's flags when the API doesn't send them", async () => {
    mocks.user = signedIn("business");
    mocks.getMyBusiness.mockResolvedValue(business("sierra-bakes"));
    await renderPrompt({ inReview: true });
    expect(screen.getByRole("heading", { name: "Your photo is in review" })).toBeTruthy();
  });

  it("shows nothing once the listing has an approved photo, even if the cached page doesn't know yet", async () => {
    mocks.user = signedIn("business");
    mocks.getMyBusiness.mockResolvedValue(business("sierra-bakes", { has_approved_photos: true }));
    const { container } = await renderPrompt({ hasApprovedPhotos: false });
    expect(container.innerHTML).toBe("");
  });

  it("shows another business's owner nothing", async () => {
    mocks.user = signedIn("business");
    mocks.getMyBusiness.mockResolvedValue(business("washoe-hardware", { has_approved_photos: false }));
    const { container } = await renderPrompt();
    expect(container.innerHTML).toBe("");
  });

  it("makes one request, even when the session's token is refreshed", async () => {
    mocks.user = signedIn("business");
    mocks.getMyBusiness.mockResolvedValue(business("sierra-bakes", { has_approved_photos: false }));
    const { rerender } = await renderPrompt();
    mocks.user = signedIn("business", { token: "token-2" });
    rerender(<OwnerPhotoPrompt slug="sierra-bakes" hasApprovedPhotos={false} inReview={false} />);
    await act(async () => {});
    expect(mocks.getMyBusiness).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Upload photos" })).toBeTruthy();
  });
});
