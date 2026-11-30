export type PlanningLocation = {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};

const cities: [string, string, number, number][] = [
  ["Bengaluru", "Karnataka", 12.97, 77.59], ["Chennai", "Tamil Nadu", 13.08, 80.27],
  ["Mysuru", "Karnataka", 12.30, 76.65], ["Hyderabad", "Telangana", 17.39, 78.49],
  ["Mumbai", "Maharashtra", 19.08, 72.88], ["Pune", "Maharashtra", 18.52, 73.86],
  ["Delhi", "Delhi", 28.61, 77.21], ["Jaipur", "Rajasthan", 26.91, 75.79],
  ["Ahmedabad", "Gujarat", 23.02, 72.57], ["Kolkata", "West Bengal", 22.57, 88.36],
  ["Lucknow", "Uttar Pradesh", 26.85, 80.95], ["Bhopal", "Madhya Pradesh", 23.26, 77.41],
  ["Kochi", "Kerala", 9.93, 76.27], ["Bhubaneswar", "Odisha", 20.30, 85.82],
  ["Guwahati", "Assam", 26.14, 91.74], ["Chandigarh", "Chandigarh", 30.73, 76.78],
];
export const LOCATIONS = cities.map(([name, region, latitude, longitude]) => ({ name, region, latitude, longitude }));
export const indiaTimeZone = "Asia/Kolkata";

export function validLocation(value: unknown): value is PlanningLocation {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<PlanningLocation>;
  return typeof p.name === "string" && p.name.trim().length > 0 && p.name.length <= 120
    && typeof p.region === "string" && p.region.length <= 120
    && typeof p.latitude === "number" && Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90
    && typeof p.longitude === "number" && Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180;
}

async function request<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) });
  if (!response.ok) throw new Error("Weather data service unavailable.");
  return response.json() as Promise<T>;
}

export async function searchLocations(name: string, signal: AbortSignal) {
  const query = new URLSearchParams({ name, count: "12", countryCode: "IN", language: "en" });
  const { results = [] } = await request<{ results?: { name: string; admin1?: string; country_code: string; latitude: number; longitude: number }[] }>(
    "https://geocoding-api.open-meteo.com/v1/search?" + query, signal,
  );
  return results.filter((p) => p.country_code === "IN").map(({ name, admin1, latitude, longitude }) => ({
    name, region: admin1 ?? "", latitude, longitude,
  })).filter(validLocation);
}

export function lastCompleteRainfallYear(now = new Date()) {
  return Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: indiaTimeZone }).format(now)) - 1;
}

export async function getArchivedRain(location: PlanningLocation, year: number, signal: AbortSignal) {
  const query = new URLSearchParams({
    latitude: String(location.latitude), longitude: String(location.longitude), timezone: indiaTimeZone,
    start_date: year + "-01-01", end_date: year + "-12-31", daily: "rain_sum",
  });
  const { daily } = await request<{ daily?: { time: string[]; rain_sum: number[] } }>(
    "https://archive-api.open-meteo.com/v1/archive?" + query, signal,
  );
  const start = Date.UTC(year, 0, 1);
  const dayMs = 86_400_000;
  const count = (Date.UTC(year + 1, 0, 1) - start) / dayMs;
  if (!Array.isArray(daily?.time) || !Array.isArray(daily?.rain_sum) || daily.time.length !== count || daily.rain_sum.length !== count) {
    throw new Error("Incomplete historical rainfall data.");
  }
  const months = Array<number>(12).fill(0);
  for (let index = 0; index < count; index++) {
    const expected = new Date(start + index * dayMs).toISOString().slice(0, 10);
    const amount = daily.rain_sum[index];
    if (daily.time[index] !== expected || !Number.isFinite(amount) || amount < 0) {
      throw new Error("Invalid historical rainfall data.");
    }
    months[Number(expected.slice(5, 7)) - 1] += amount;
  }
  return months.map((amount) => Math.round(amount * 10) / 10);
}

export type Forecast = {
  temperature: number;
  precipitation: number;
  days: { date: string; chance: number | null; rain: number | null }[];
};

export async function getForecast(location: PlanningLocation, signal: AbortSignal): Promise<Forecast> {
  const query = new URLSearchParams({
    latitude: String(location.latitude), longitude: String(location.longitude), timezone: indiaTimeZone,
    current: "temperature_2m,precipitation", daily: "rain_sum,precipitation_probability_max", forecast_days: "7",
  });
  const { current, daily } = await request<{
    current?: { temperature_2m: number; precipitation: number };
    daily?: { time: string[]; precipitation_probability_max: (number | null)[]; rain_sum: (number | null)[] };
  }>("https://api.open-meteo.com/v1/forecast?" + query, signal);
  if (!current || !Number.isFinite(current.temperature_2m) || !Number.isFinite(current.precipitation)
    || !Array.isArray(daily?.time) || !daily.time.length) {
    throw new Error("Incomplete forecast.");
  }
  return {
    temperature: current.temperature_2m,
    precipitation: current.precipitation,
    days: daily.time.map((date, index) => ({
      date, chance: daily.precipitation_probability_max?.[index] ?? null, rain: daily.rain_sum?.[index] ?? null,
    })),
  };
}
