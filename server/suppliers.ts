import { areaLabel, carpenterQuery, supplyGroups, type Business, type SupplierArea } from "../lib/supplies.ts";

const queries = new Map<string, string>(supplyGroups.map(group => [group.id, group.query]));
queries.set("carpenter", carpenterQuery);

type Place = {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  attributions?: Business["attributions"];
};

export async function findSuppliers(body: unknown, key?: string) {
  const input = body as { group?: string; area?: SupplierArea } | null;
  const query = queries.get(input?.group ?? "");
  const area = input?.area;
  const validPin = area?.pin && Number.isFinite(area.pin.latitude) && Math.abs(area.pin.latitude) <= 90
    && Number.isFinite(area.pin.longitude) && Math.abs(area.pin.longitude) <= 180;
  if (!query || !area || ![area.area, area.city, area.region].every(value => typeof value === "string" && value.length <= 160)
      || !area.city.trim() || (!area.area.trim() && !validPin) || (area.pin !== undefined && !validPin)) {
    return { status: 400, data: { error: "Enter a neighbourhood, PIN code, address or location pin." } };
  }
  if (!key) return { status: 503, data: { code: "DIRECTORY_UNAVAILABLE" } };
  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json", "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.googleMapsUri,places.rating,places.userRatingCount,places.businessStatus,places.attributions",
      },
      body: JSON.stringify({
        textQuery: area.pin ? query : `${query} near ${areaLabel(area)}`,
        ...(area.pin && { locationBias: { circle: { center: area.pin, radius: 7000 } } }),
        regionCode: "IN", languageCode: "en", pageSize: 12, minRating: 4,
        includePureServiceAreaBusinesses: true,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return { status: 502, data: { code: "DIRECTORY_UNAVAILABLE" } };
    const { places = [] } = await response.json() as { places?: Place[] };
    const businesses = places
      .filter(place => place.id && place.displayName?.text && place.googleMapsUri?.startsWith("https://")
        && (place.businessStatus === undefined || place.businessStatus === "OPERATIONAL"))
      .sort((a, b) => {
        // Avoid prioritizing one perfect rating over a well-reviewed business.
        const score = (place: Place) => ((place.rating ?? 0) * (place.userRatingCount ?? 0) + 4 * 10) / ((place.userRatingCount ?? 0) + 10);
        return score(b) - score(a);
      })
      .slice(0, 4)
      .map((place): Business => ({
        id: place.id, name: place.displayName!.text!, url: place.googleMapsUri!,
        address: place.formattedAddress, phone: place.internationalPhoneNumber ?? place.nationalPhoneNumber,
        rating: place.rating, reviewCount: place.userRatingCount, attributions: place.attributions,
      }));
    return { status: 200, data: { businesses } };
  } catch {
    return { status: 502, data: { code: "DIRECTORY_UNAVAILABLE" } };
  }
}
