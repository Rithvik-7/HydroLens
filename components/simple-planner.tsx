"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ArrowDownToLine, BookOpen, Check, IndianRupee, CloudRain, Droplets, FileText, House, Layers3, MapPin, Save, Sparkles, Upload, Waves } from "lucide-react";
import { ClimateHistory } from "./climate-history";
import { RoofDetails } from "./roof-details";
import { TankStudio } from "./tank-studio";
import { DEFAULT_ROOF, marketEstimate, type RoofProfile } from "@/lib/roof-profile";
import { openDew } from "@/components/dew-chat";
import { AIWaterAdvisor } from "@/components/ai-water-advisor";
import { FinancePanel, OverviewFinance } from "@/components/finance-panel";
import { Assumptions, CompareStorage, FieldNotes, NumberField, RainChart, StorageCard } from "@/components/planner-panels";
import { ForecastPanel, LocationPicker } from "@/components/planner-weather";
import { RoofMap } from "@/components/roof-map";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { assetPath } from "@/lib/assets";
import { DEFAULT_FINANCE, estimateFinance, type FinanceInputs } from "@/lib/finance";
import { DEFAULT_INPUTS, PROFILES, fmt, recommendStorage, simulate, validateInputs, type PlanningInputs } from "@/lib/hydrology";
import { downloadText, reportHtml } from "@/lib/report";
import { parseScenario, SCENARIO_STORAGE_KEY, type SavedScenario } from "@/lib/scenario";
import { getArchivedRain, lastCompleteRainfallYear, LOCATIONS, type PlanningLocation } from "@/lib/weather";
import "./simple-planner.css";

const views = {
  overview: { label: "Overview", icon: Layers3, heading: "Your rainwater plan" },
  roof: { label: "Roof", icon: House, heading: "Measure your catchment" },
  learn: { label: "Rainfall", icon: CloudRain, heading: "Understand your rainfall" },
  storage: { label: "Storage", icon: Waves, heading: "Find the right tank" },
  finance: { label: "Finance", icon: IndianRupee, heading: "Savings and payback" },
  advisor: { label: "Advisor", icon: Sparkles, heading: "Understand your water plan" },
};
type View = keyof typeof views;
const viewIds = Object.keys(views) as View[];
const initialScenario: SavedScenario = { schemaVersion: 1, profile: "bengaluru", inputs: DEFAULT_INPUTS };
type ArchiveRequest = { controller: AbortController; location: PlanningLocation };
const areaFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

function profileLocation(profile: typeof PROFILES[number]) {
  return LOCATIONS.find((place) => place.name === profile.city) ?? LOCATIONS[0];
}

export default function Planner({ initialView = "overview" }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [scenario, setScenario] = useState<SavedScenario>(initialScenario);
  const [locationOpen, setLocationOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [archiveStatus, setArchiveStatus] = useState<"idle" | "loading" | "failed">("idle");
  const archiveRequest = useRef<ArchiveRequest | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const main = useRef<HTMLElement>(null);

  const roof = scenario.roof ?? DEFAULT_ROOF;
  const costEstimate = marketEstimate(scenario.inputs.area, scenario.inputs.tank, roof);
  const inputs = useMemo(() => ({...scenario.inputs, area: Math.max(1, scenario.inputs.area * (1-roof.obstructions/100)), runoff: .8, efficiency: 1}), [scenario.inputs, roof.obstructions]);
  const finance = useMemo(() => {const saved=scenario.finance;return {...(saved ?? DEFAULT_FINANCE), installation: saved && saved.installationMode === "quote" ? saved.installation : costEstimate.total, installationMode: saved && saved.installationMode === "quote" ? "quote" as const : "estimate" as const};},[scenario.finance,costEstimate.total]);
  const reportFinance = finance;
  const profile = PROFILES.find((p) => p.id === scenario.profile) ?? PROFILES[0];
  const location = scenario.location ?? profileLocation(profile);
  const locationLabel = [location.name, location.region].filter(Boolean).join(", ");
  const customRain = inputs.rain.some((value, index) => value !== profile.rain[index]);
  const rainfallLabel = scenario.rainfallSource ?? (scenario.archiveYear ? scenario.archiveYear + " Open-Meteo rainfall" : customRain ? "Entered rainfall" : profile.city + " sample rainfall");
  const year = lastCompleteRainfallYear();
  const result = useMemo(() => simulate(inputs), [inputs]);
  const financeEstimate = useMemo(() => estimateFinance(result.monthly, finance), [result.monthly, finance]);
  const suggestedTank = useMemo(() => recommendStorage(inputs).recommended?.tank ?? null, [inputs]);

  useEffect(() => {
    const frame=requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent("hydrolens:context", {detail:{inputs,page:view,location,rainfall:rainfallLabel,finance:{...financeEstimate.withSupport,costEstimate},roof}})));
    return()=>cancelAnimationFrame(frame);
  }, [inputs,view,location,rainfallLabel,financeEstimate]);

  const cancelRainLoad = useCallback(() => {
    archiveRequest.current?.controller.abort();
    archiveRequest.current = null;
    setArchiveStatus("idle");
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SCENARIO_STORAGE_KEY);
      if (stored) setScenario(parseScenario(JSON.parse(stored)));
    } catch { /* Use the ready-to-run starting scenario. */ }
    setReady(true);
    return () => archiveRequest.current?.controller.abort();
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(scenario));
      setSaved(true);
    } catch { setSaved(false); }
  }, [ready, scenario]);

  useEffect(() => {
    function syncView() {
      const hash = window.location.hash.slice(1);
      setView(Object.hasOwn(views, hash) ? hash as View : initialView);
    }
    syncView();
    window.addEventListener("hashchange", syncView);
    return () => window.removeEventListener("hashchange", syncView);
  }, [initialView]);

  function navigate(next: View) {
    if (view !== next) window.history.pushState(null, "", "#" + next);
    setView(next);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }

  const update = useCallback((patch: Partial<PlanningInputs>) => {
    if (patch.rain) cancelRainLoad();
    setScenario((current) => {
      const inputs = { ...current.inputs, ...patch };
      validateInputs(inputs);
      return { ...current, inputs, archiveYear: patch.rain ? undefined : current.archiveYear, rainfallSource: patch.rain ? undefined : current.rainfallSource };
    });
  }, [cancelRainLoad]);

  function selectLocation(next: PlanningLocation) {
    cancelRainLoad();
    const sample = PROFILES.find((p) => p.city === next.name) ?? PROFILES[0];
    const newCity = location.name !== next.name || location.region !== next.region;
    setScenario((current) => ({
      ...current, profile: sample.id, location: next, archiveYear: undefined, rainfallSource: undefined,
      inputs: { ...current.inputs, rain: [...sample.rain] },
      finance: newCity && current.finance ? { ...current.finance, grant: 0, rebate: 0, rebateYears: undefined } : current.finance,
    }));
    setNotice(newCity && (finance.grant || finance.rebate) ? "The location changed. Confirmed grants and rebates were reset." : "");
  }

  function updateRoof(patch: Partial<RoofProfile>) {setScenario(current=>({...current,roof:{...(current.roof??DEFAULT_ROOF),...patch}}));}

  function updateFinance(patch: Partial<FinanceInputs>) {
    setScenario((current) => ({ ...current, finance: { ...(current.finance ?? finance), ...patch } }));
  }

  async function loadRain() {
    cancelRainLoad();
    const request = { controller: new AbortController(), location };
    archiveRequest.current = request;
    setArchiveStatus("loading");
    try {
      const rain = await getArchivedRain(request.location, year, request.controller.signal);
      if (archiveRequest.current !== request) return;
      validateInputs({ ...inputs, rain });
      setScenario((current) => ({ ...current, inputs: { ...current.inputs, rain }, location: request.location, archiveYear: year, rainfallSource: undefined }));
      setArchiveStatus("idle");
    } catch {
      if (archiveRequest.current === request) setArchiveStatus("failed");
    } finally {
      if (archiveRequest.current === request) archiveRequest.current = null;
    }
  }

  async function importScenario(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 100_000) throw new Error("Choose a scenario file smaller than 100 KB.");
      const restored = parseScenario(JSON.parse(await file.text()));
      cancelRainLoad();
      setScenario(restored);
      setNotice("Scenario imported.");
    } catch (error) {
      setNotice(error instanceof SyntaxError ? "This file contains invalid JSON." : error instanceof Error ? error.message : "This scenario could not be opened.");
    }
  }

  return <div className="water-workspace">
    <a className="skip-link" href="#workspace-main" onClick={(event) => {
      event.preventDefault();
      main.current?.focus();
      main.current?.scrollIntoView();
    }}>Skip to planner</a>
    <header className="workspace-header">
      <div className="workspace-header-inner">
        <a className="workspace-brand" href={assetPath("")} aria-label="HydroLens home"><img src={assetPath("brandmark.svg")} alt="" width={35} height={35} /><span>HydroLens</span></a>
        <nav className="workspace-nav" aria-label="Planner navigation">{viewIds.map((id) => {
          const { icon: Icon, label } = views[id];
          return <a key={id} href={"#" + id} onClick={(event) => {
            if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            navigate(id);
          }} aria-current={view === id ? "page" : undefined}><Icon size={17} /><span>{label}</span></a>;
        })}</nav>
        <div className="workspace-actions">
          <button className="button secondary" aria-label="Import scenario" onClick={() => importInput.current?.click()}><Upload size={16} /><span>Import</span></button>
          <button className="button workspace-export" aria-label="Export report" onClick={() => setReportOpen(true)}><ArrowDownToLine size={16} /><span>Export</span></button>
        </div>
      </div>
    </header>

    <main className="workspace-main" id="workspace-main" ref={main} tabIndex={-1}>
      <div className="workspace-title-row">
        <div><div className="workspace-kicker">{view === "overview" ? "Planning overview" : views[view].label + " workspace"}</div><h1>{views[view].heading}</h1></div>
        <button className="workspace-location" aria-label={"Change location, " + locationLabel} onClick={() => setLocationOpen(true)}>
          <span className="workspace-location-icon"><MapPin size={19} /></span><span><strong>{location.name}</strong><small>{location.region || "India"}</small></span><span className="workspace-location-change">Change</span>
        </button>
      </div>
      {notice && <div className="scenario-notice" role="status">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}

      {view === "overview" && <>
        <section className="workspace-summary" aria-label="Annual water estimates">
          <article className="workspace-primary-stat">
            <div><Droplets size={19} /><span>Annual collection potential</span></div>
            <strong>{fmt(result.annualHarvest)} <small>L</small></strong>
            <p>{areaFormat.format(inputs.area)} m² catchment <span aria-hidden="true">·</span> {rainfallLabel}</p>
          </article>
          <article className="workspace-stat">
            <div><Waves size={18} /><span>Water demand covered</span></div>
            <strong>{result.coverage.toFixed(1)}<small>%</small></strong>
            <div className="coverage-meter" role="meter" aria-label="Annual water demand covered" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number(result.coverage.toFixed(1))}><i style={{ width: result.coverage + "%" }} /></div>
            <p>{fmt(result.supplied)} L supplied per year</p>
          </article>
          <article className="workspace-stat">
            <div><CloudRain size={18} /><span>Rainfall in your plan</span></div>
            <strong>{fmt(result.annualRain)} <small>mm</small></strong>
            <button className="workspace-inline-action" onClick={() => navigate("learn")}>Review rainfall</button>
          </article>
        </section>
        <div className="overview-facts"><span><strong>{Math.round(inputs.area*.8*10).toLocaleString("en-IN")} L</strong>from a 10 mm rain event</span><span><strong>{(inputs.tank/(inputs.people*inputs.dailyPerPerson||1)).toFixed(1)} days</strong>of demand when your tank is full</span><button onClick={()=>openDew("What should I improve in this plan first?")}>Ask Dew what to improve</button></div>
        <OverviewFinance costs={finance} estimate={financeEstimate} onOpen={() => navigate("finance")} />
      </>}

      <div className={"workspace-grid " + (view === "roof" ? "workspace-roof-grid" : "")} hidden={view !== "overview" && view !== "roof"}>
        <RoofMap area={scenario.inputs.area} onArea={(area) => update({ area })} expanded={view === "roof"} />
        {view === "overview" && <div className="workspace-overview-side">
          <RainChart inputs={inputs} source={rainfallLabel} />
          <StorageCard inputs={inputs} update={update} onCompare={() => navigate("storage")} />
        </div>}
        {view === "roof" && <RoofDetails profile={roof} update={updateRoof} />}
      </div>

      {view === "learn" && <div className="workspace-view-stack">
        <section className="glass-panel workspace-rain-source">
          <div><div className="workspace-section-heading"><BookOpen size={21} /><h2>Rainfall used in this plan</h2></div><p>{rainfallLabel}. Monthly values can be edited below.</p>
          {scenario.archiveYear && <p className="field-help">Historical estimate for {location.name} from <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.</p>}</div>
          <button className="button primary" disabled={archiveStatus === "loading"} onClick={() => void loadRain()}><CloudRain size={17} />{archiveStatus === "loading" ? "Loading rainfall…" : "Use " + year + " rainfall"}</button>
          {archiveStatus === "failed" && <p className="workspace-data-error" role="status">Couldn’t retrieve a complete year for {location.name}. Your current rainfall values are still in use.</p>}
        </section>
        <RainChart inputs={inputs} source={rainfallLabel} />
        <ClimateHistory key={location.latitude+":"+location.longitude} location={location} onUse={(rain,label)=>{cancelRainLoad();setScenario(current=>({...current,inputs:{...current.inputs,rain},archiveYear:undefined,rainfallSource:label}));}} />
        <FieldNotes inputs={inputs} update={update} />
        <ForecastPanel key={location.latitude + ":" + location.longitude} location={location} />
      </div>}

      {view === "storage" && <div className="workspace-view-stack"><TankStudio inputs={inputs} update={update} roof={roof} onRoof={updateRoof} />
        <section className="glass-panel workspace-demand">
          <div className="workspace-section-heading"><Droplets size={21} /><h2>Daily water demand</h2></div>
          <div><NumberField label="People in the building" value={inputs.people} min={1} max={100} unit="people" onChange={(people) => update({ people })} /><NumberField label="Daily use per person" value={inputs.dailyPerPerson} min={1} max={500} step={.1} unit="L / day" onChange={(dailyPerPerson) => update({ dailyPerPerson })} /></div>
        </section>
        <details className="glass-panel workspace-disclosure"><summary>Compare capacities and view the calculation</summary><CompareStorage inputs={inputs} update={update} /></details>
      </div>}

      {view === "finance" && <><section className="glass-panel cost-estimate"><h2>Your installation budget</h2><strong>₹{costEstimate.low.toLocaleString("en-IN")}–₹{costEstimate.high.toLocaleString("en-IN")}</strong><p>Storage, gutters, filter and installation. Planning estimate for {roof.tankType.toLowerCase()}, checked against retail tank listings. Local labour, delivery and civil work can change the quote.</p><button className="workspace-inline-action" onClick={()=>updateFinance({installationMode:"estimate"})}>Use automatic estimate</button><a href="https://www.sintexonline.com/water-tanks/?filter_cat=water-storage-tanks" target="_blank" rel="noreferrer">Tank market reference</a></section><FinancePanel costs={finance} estimate={financeEstimate} update={updateFinance} location={location} roofArea={inputs.area} tank={inputs.tank} supplied={result.supplied} rainfallLabel={rainfallLabel} supply={result.monthly} /></>}

      {view === "advisor" && <AIWaterAdvisor inputs={inputs} city={location.name} neighborhood={location.region} annualCollection={result.annualHarvest} waterSupplied={result.supplied} overflow={result.overflow} demandMet={result.coverage} suggestedTank={suggestedTank} rainfallLabel={rainfallLabel} />}

      <input ref={importInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Choose a HydroLens scenario file" onChange={importScenario} />
      <footer className="workspace-footer"><span><Droplets size={16} /> HydroLens</span><span><Save size={15} /> {saved ? "Saved on this device" : "Current session"}</span></footer>
    </main>

    <LocationPicker open={locationOpen} onOpenChange={setLocationOpen} onSelect={selectLocation} />
    <Dialog open={reportOpen} onOpenChange={setReportOpen}><DialogContent className="hydro-dialog workspace-dialog report-dialog">
      <DialogHeader><DialogTitle>Export your plan</DialogTitle><DialogDescription>{locationLabel} · {rainfallLabel}</DialogDescription></DialogHeader>
      <div className="report-preview"><FileText size={24} /><div><strong>HydroLens planning report</strong><span>{reportFinance ? "Includes the finance estimate, water balance and monthly data." : "Water balance, monthly data and assumptions."} Open the HTML report to print or save as PDF.</span></div></div>
      <button className="button primary" onClick={() => downloadText(reportHtml(inputs, locationLabel, customRain, scenario.archiveYear, reportFinance, scenario.rainfallSource), "HydroLens-planning-report.html", "text/html;charset=utf-8")}><ArrowDownToLine size={17} />Download report</button>
      <button className="button secondary" onClick={() => downloadText(JSON.stringify({ ...scenario, finance: reportFinance, results: result }, null, 2), "HydroLens-scenario.json", "application/json")}><Check size={16} />Download editable scenario</button>
    </DialogContent></Dialog>
  </div>;
}
