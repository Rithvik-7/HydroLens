"use client";

import { useEffect, useState } from "react";
import { CloudRain, LoaderCircle, MapPin, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LOCATIONS, getForecast, searchLocations, type Forecast, type PlanningLocation } from "@/lib/weather";

export function LocationPicker({ open, onOpenChange, onSelect }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (location: PlanningLocation) => void;
}) {
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<{ query: string; results: PlanningLocation[]; failed?: boolean }>();
  const term = query.trim();
  const matches = LOCATIONS.filter((p) => (p.name + " " + p.region).toLowerCase().includes(term.toLowerCase()));
  const result = remote?.query === term ? remote : undefined;
  const extras = (result?.results ?? []).filter((p) =>
    !matches.some((local) => local.name.toLowerCase() === p.name.toLowerCase() && Math.abs(local.latitude - p.latitude) < .1 && Math.abs(local.longitude - p.longitude) < .1),
  );

  useEffect(() => {
    if (!open || term.length < 3) return;
    const controller = new AbortController();
    const delay = setTimeout(async () => {
      try {
        const results = await searchLocations(term, controller.signal);
        if (!controller.signal.aborted) setRemote({ query: term, results });
      } catch {
        if (!controller.signal.aborted) setRemote({ query: term, results: [], failed: true });
      }
    }, 350);
    return () => { clearTimeout(delay); controller.abort(); };
  }, [open, term]);

  function changeOpen(next: boolean) {
    if (!next) {
      setQuery("");
      setRemote(undefined);
    }
    onOpenChange(next);
  }

  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogContent className="hydro-dialog workspace-dialog">
      <DialogHeader>
        <DialogTitle>Choose a location</DialogTitle>
        <DialogDescription>Search for a city, town or PIN code in India.</DialogDescription>
      </DialogHeader>
      <label className="search-input"><Search size={18} /><input aria-label="Search locations" placeholder="Try Mysuru or 560001" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="location-options">
        {[...matches, ...extras].map((p) => <button key={[p.name, p.latitude, p.longitude].join(":")} onClick={() => { onSelect(p); changeOpen(false); }}><MapPin size={18} /><span><strong>{p.name}</strong><small>{p.region || "India"}</small></span></button>)}
        {term.length >= 3 && !result && <p className="dialog-note" role="status"><LoaderCircle size={16} className="ai-spin" />Searching more locations…</p>}
        {result?.failed && <p className="dialog-note" role="status">Online search is unavailable. The built-in cities still work.</p>}
        {term && !matches.length && result && !result.failed && !extras.length && <p className="empty-results">No places found. Try a nearby town or a PIN code.</p>}
        {term.length > 0 && term.length < 3 && !matches.length && <p className="empty-results">Enter at least three characters for online search.</p>}
      </div>
    </DialogContent>
  </Dialog>;
}

export function ForecastPanel({ location }: { location: PlanningLocation }) {
  const [forecast, setForecast] = useState<Forecast>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getForecast(location, controller.signal).then((next) => {
      if (!controller.signal.aborted) setForecast(next);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [location, retry]);

  return <section className="glass-panel workspace-forecast">
    <div className="workspace-section-heading"><CloudRain size={21} /><h2>Weather in {location.name}</h2></div>
    {forecast ? <>
      <p className="workspace-weather-now"><strong>{Math.round(forecast.temperature)}°C</strong> {forecast.precipitation > 0 ? "Precipitation now" : "Dry right now"} <span>Current estimate</span></p>
      <div className="workspace-weather-days">{forecast.days.map(({ date, chance, rain }) => <div key={date}>
        <strong>{new Date(date + "T12:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "Asia/Kolkata" })}</strong>
        <span>{chance === null ? "Chance unavailable" : chance + "% chance"}</span>
        <small>{rain === null ? "Rain unavailable" : rain + " mm rain"}</small>
      </div>)}</div>
      <p className="field-help">Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.</p>
    </> : <div className="workspace-weather-state">
      <p role="status">{failed ? "The forecast is unavailable. Your planning numbers are ready below." : "Checking the forecast…"}</p>
      {failed && <button className="button secondary" onClick={() => { setFailed(false); setRetry((value) => value + 1); }}>Retry forecast</button>}
    </div>}
  </section>;
}
