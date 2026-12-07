import { apiFetch } from "./api";
import type { Business } from "./directory";

export interface Favorite {
  id: number;
  user_id: string;
  business_id: number;
  created_at: string;
  businesses: Business;
}

// Requests on their way, by token. A listing page has two save buttons (desktop and phone
// layouts), and each asks on load; they share one request.
const inFlight = new Map<string, Promise<Favorite[]>>();

/** The signed-in person's favorites. A call made while the same request is on its way shares its answer. */
export function getFavorites(token: string): Promise<Favorite[]> {
  let request = inFlight.get(token);
  if (!request) {
    request = apiFetch<Favorite[]>("/favorites", { token }).finally(() => inFlight.delete(token));
    inFlight.set(token, request);
  }
  return request;
}

export function addFavorite(token: string, business_id: number): Promise<Favorite> {
  return apiFetch<Favorite>("/favorites", {
    method: "POST",
    token,
    body: JSON.stringify({ business_id }),
  });
}

export function removeFavorite(token: string, business_id: number): Promise<void> {
  return apiFetch<void>(`/favorites/${business_id}`, {
    method: "DELETE",
    token,
  });
}
