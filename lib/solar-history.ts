import type { PlanningLocation } from "./weather.ts";
import { lastCompleteRainfallYear } from "./weather.ts";

export type SolarHistory = {
  startYear: number; endYear: number; annual: number[]; monthly: number[];
  meanRadiation: number; meanTemperature: number;
};

const azimuths: Record<string, number> = {
  South: 0, "South-east": -45, "South-west": 45, East: -90, West: 90, North: 180,
};

/** Approximate AC yield per kWp using hourly tilted irradiance and ambient temperature. */
export async function getSolarHistory(location: PlanningLocation, years: 10 | 20, tilt: number, direction: string, signal: AbortSignal): Promise<SolarHistory> {
  const endYear = lastCompleteRainfallYear();
  const startYear = endYear - years + 1;
  const query = new URLSearchParams({
    latitude: String(location.latitude), longitude: String(location.longitude),
    start_date: startYear + "-01-01", end_date: endYear + "-12-31",
    timezone: "GMT", hourly: "global_tilted_irradiance,temperature_2m",
    tilt: String(tilt), azimuth: String(azimuths[direction] ?? 0),
  });
  const response = await fetch("https://archive-api.open-meteo.com/v1/archive?" + query, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
  });
  if (!response.ok) throw new Error("Historical solar data is unavailable. Try again later.");
  const data = await response.json() as { hourly?: { time?: string[]; global_tilted_irradiance?: (number | null)[]; temperature_2m?: (number | null)[] } };
  const times = data.hourly?.time, radiation = data.hourly?.global_tilted_irradiance, temperature = data.hourly?.temperature_2m;
  const start = Date.UTC(startYear, 0, 1);
  const count = (Date.UTC(endYear + 1, 0, 1) - start) / 3600000;
  if (!times || !radiation || !temperature || times.length !== count || radiation.length !== count || temperature.length !== count) throw new Error("Historical solar data is incomplete.");
  const annual = Array<number>(years).fill(0), monthly = Array<number>(12).fill(0);
  let irradianceTotal = 0, tempTotal = 0;
  for (let i = 0; i < count; i++) {
    const expected = new Date(start + i * 3600000).toISOString().slice(0, 13) + ":00";
    const irradiance = radiation[i], ambient = temperature[i];
    if (times[i] !== expected || irradiance === null || ambient === null || !Number.isFinite(irradiance) || !Number.isFinite(ambient) || irradiance < 0) throw new Error("Historical solar data contains missing or invalid values.");
    // Nominal cell temperature approximation with a -0.4%/°C power coefficient.
    const cellTemperature = ambient + irradiance * 25 / 800;
    const temperatureFactor = Math.max(0, 1 - .004 * (cellTemperature - 25));
    const generated = irradiance / 1000 * temperatureFactor * .86;
    annual[Number(expected.slice(0, 4)) - startYear] += generated;
    monthly[Number(expected.slice(5, 7)) - 1] += generated / years;
    irradianceTotal += irradiance / 1000;
    tempTotal += ambient;
  }
  return { startYear, endYear, annual, monthly, meanRadiation: irradianceTotal / years, meanTemperature: tempTotal / count };
}
