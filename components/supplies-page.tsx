"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, FileDown, LocateFixed, MapPin, Phone, Search } from "lucide-react";
import { areaLabel, carpenterQuery, directoryEndpoint, mapsSearch, publicContacts, supplyGroups, type Business, type SupplierArea } from "@/lib/supplies";
import "./supplies-page.css";

function BusinessCard({ business, source, local }: { business: Business; source: "direct" | "maps"; local?: boolean }) {
  return <article className="supplier-card">
    <h3>{business.name}</h3>
    {source === "direct" ? <small>{local ? "Matches your area" : "Bengaluru business contact"}</small>
      : <small>{business.rating ? `${business.rating} / 5 · ${business.reviewCount ?? 0} reviews` : "Google Maps listing"}</small>}
    <p>{business.address || "Contact the provider for its service area."}</p>
    <div className="supplier-links">
      {business.phone ? <a href={"tel:" + business.phone.replace(/[^+0-9]/g, "")}><Phone size={15} />{business.phone}</a> : <span>Phone not listed</span>}
      <a href={business.url} target="_blank" rel="noreferrer"><ExternalLink size={15} />{source === "direct" ? "Contact page" : "View listing"}</a>
    </div>
    {business.attributions?.map(item => <small key={item.provider}>{item.uri?.startsWith("https://") ? <a href={item.uri} target="_blank" rel="noreferrer">{item.provider}</a> : item.provider}</small>)}
  </article>;
}

export function SuppliesPage({ area, onArea, onDownload, downloading, tank, panels, catchment }: {
  area: SupplierArea; onArea: (area: SupplierArea) => void; onDownload: () => void; downloading: boolean;
  tank: number; panels: number; catchment: number;
}) {
  const [draft, setDraft] = useState(area.area);
  const [pin, setPin] = useState(area.pin);
  const [active, setActive] = useState<(typeof supplyGroups)[number]["id"]>("pipes");
  const [requestId, setRequestId] = useState("");
  const [directory, setDirectory] = useState<{ key: string; businesses: Business[]; fallback: boolean }>();
  const [locationMessage, setLocationMessage] = useState("");
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);

  const group = supplyGroups.find(item => item.id === active)!;
  const exact = Boolean(area.area || area.pin);
  const direct = publicContacts(area, active);
  const matches = (groupId: string) => JSON.stringify([area, groupId]);
  const showDirectory = directory && (directory.key === matches(active) || (active === "structure" && directory.key === matches("carpenter")));

  async function search(next: SupplierArea, groupId: string) {
    if (!next.area && !next.pin) return;
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    const key = JSON.stringify([next, groupId]);
    setRequestId(key);
    setDirectory(undefined);
    try {
      const response = await fetch(directoryEndpoint(), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area: next, group: groupId }), signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(13000)]),
      });
      if (!response.ok) throw Error("Directory unavailable");
      const data = await response.json() as { businesses: Business[] };
      if (!ctrl.signal.aborted) setDirectory({ key, businesses: data.businesses, fallback: false });
    } catch {
      if (!ctrl.signal.aborted) setDirectory({ key, businesses: [], fallback: true });
    } finally {
      if (!ctrl.signal.aborted) setRequestId("");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { ...area, area: draft.trim(), pin };
    if (!next.area && !next.pin) {
      setLocationMessage("Enter a neighbourhood, PIN code or street address, or use your device location.");
      return;
    }
    setLocationMessage("");
    onArea(next);
    void search(next, active);
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocationMessage("Device location is unavailable. Enter an address or PIN code.");
      return;
    }
    setLocationMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!mounted.current) return;
      setPin({ latitude: coords.latitude, longitude: coords.longitude });
      setLocationMessage("Location pin ready. Select Find nearby to look up businesses.");
    }, () => {
      if (mounted.current) setLocationMessage("The browser could not get your location. Enter an address or PIN code.");
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  return <div className="supplies-workspace">
    <section className="glass-panel supplies-location" aria-labelledby="supplier-location">
      <div><MapPin className="supplies-gold" size={23} /><h2 id="supplier-location">Where are you building?</h2>
        <p>Search by neighbourhood, PIN code, street address or device location. Results are for sourcing in {area.city}.</p></div>
      <form onSubmit={submit}>
        <label htmlFor="supplier-area">Address, neighbourhood or PIN code</label>
        <div className="supplier-search-row">
          <input id="supplier-area" value={draft} maxLength={160} placeholder={/bengaluru|bangalore/i.test(area.city) ? "e.g. Indiranagar, 560038" : "e.g. your neighbourhood or PIN code"}
            onChange={event => { setDraft(event.target.value); setPin(undefined); }} />
          <button className="button primary" type="submit"><Search size={17} />Find nearby</button>
        </div>
        <div className="supplier-search-tools">
          <button className="workspace-inline-action" type="button" onClick={locate}><LocateFixed size={17} />Use device location</button>
          {pin && <button className="workspace-inline-action" type="button" onClick={() => { setPin(undefined); onArea({ ...area, pin: undefined }); setLocationMessage("Location pin removed."); }}>Clear pin</button>}
        </div>
        <p aria-live="polite">{locationMessage || (exact ? `Project location set to ${area.area ? areaLabel(area) : "your device pin"}.` : "A location helps you find closer shops and installers.")}</p>
      </form>
    </section>

    <section className="glass-panel supplies-directory" aria-labelledby="supply-checklist">
      <div className="supplies-directory-heading"><h2 id="supply-checklist">What to buy and who to call</h2><p>{Math.round(catchment)} m² connected catchment · {tank.toLocaleString("en-IN")} L tank · {panels} solar panels</p></div>
      <div className="supplies-categories" role="group" aria-label="Supply and installer categories">
        {supplyGroups.map(item => <button key={item.id} type="button" aria-pressed={active === item.id}
          onClick={() => { if (active !== item.id) { setActive(item.id); void search(area, item.id); } }}>{item.title}</button>)}
      </div>
      <div className="supply-section">
        <h3>{group.title}</h3><p>{group.items}</p>
        <div className="supplier-links">
          <a href={mapsSearch(group.query, area)} target="_blank" rel="noreferrer"><ExternalLink size={16} />Search Google Maps</a>
          {active === "hardware" && <a href={mapsSearch("hardware shop screws anchors fasteners", area)} target="_blank" rel="noreferrer">Find screws & anchors</a>}
          {active === "structure" && <><button type="button" className="workspace-inline-action" disabled={!exact} onClick={() => void search(area, "carpenter")}>Find rated carpenters</button>
            <a href={mapsSearch(carpenterQuery, area)} target="_blank" rel="noreferrer">Find carpenters on Maps</a></>}
        </div>
      </div>
      {requestId && <p className="supplies-status" role="status">Finding nearby listings…</p>}
      {showDirectory && <div className="supplies-live">
        {directory.fallback ? <p className="supplies-status" role="status">Use the Maps link for current nearby listings. Public business contacts are shown below where available.</p> : <>
          <div className="supplies-source"><h3>{directory.key === matches("carpenter") ? "Rated carpenters" : "Rated nearby listings"}</h3><span translate="no">Google Maps</span></div>
          {directory.businesses.length ? <div className="supplier-cards">{directory.businesses.map(business => <BusinessCard key={business.id} business={business} source="maps" />)}</div>
            : <p className="supplies-status" role="status">No listings with a rating of 4 or higher came back. Try a nearby neighbourhood or open Maps for more options.</p>}
        </>}
      </div>}
      {direct.length > 0 && <div className="supplies-live"><div className="supplies-source"><h3>Published business contacts</h3><span>Business websites · call to confirm stock or coverage</span></div>
        <div className="supplier-cards">{direct.map(business => <BusinessCard key={business.id} business={business} source="direct" local={business.local} />)}</div>
      </div>}
      {direct.length === 0 && !exact && <p className="supplies-status">Set your local area to look for rated listings, or open Maps to browse the selected city.</p>}
      <p className="supplies-note">Ask your installer to confirm material sizes, quantities and roof attachments before ordering. For PV work, check the installer’s approval with your electricity provider.</p>
    </section>

    <section className="glass-panel supplies-export">
      <div><h2>Take your plan to an installer</h2><p>Download a three-page PDF with your site, system, budget and sourcing links.</p></div>
      <button className="button primary" type="button" onClick={onDownload} disabled={downloading}><FileDown size={18} />{downloading ? "Preparing PDF…" : "Download project PDF"}</button>
    </section>
  </div>;
}
