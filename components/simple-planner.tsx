"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ArrowDownToLine, BookOpen, Check, IndianRupee, CloudRain, Droplets, FileText, House, Layers3, MapPin, Pause, Play, Save, Sparkles, Sun, Upload, Waves, Wrench, FileDown } from "lucide-react";
import { ClimateHistory } from "./climate-history";
import { RoofDetails } from "./roof-details";
import { TankStudio } from "./tank-studio";
import { RainRehearsal, StormTest, WaterYear } from "./plan-experiments";
import { SolarDesign } from "./solar-design";
import { SystemOverview, BatteryPlanner } from "./system-overview";
import { solarOutput, solarArray, rainCatchment, startingGeneration, batterySizing } from "@/lib/solar-plan";
import type { SolarHistory } from "@/lib/solar-history";
import { HybridFinanceSummary, SolarFinance } from "./solar-finance";
import { DEFAULT_SOLAR_FINANCE, estimateSolarFinance, hybridReturn, type SolarFinanceInputs } from "@/lib/solar-finance";
import { landingRoofArea } from "@/lib/plan-experiments";
import { DEFAULT_ROOF, marketEstimate, type RoofProfile } from "@/lib/roof-profile";
import { openDew } from "@/components/dew-chat";
import { AIWaterAdvisor } from "@/components/ai-water-advisor";
import { FinancePanel } from "@/components/finance-panel";
import { CompareStorage, FieldNotes, NumberField, RainChart } from "@/components/planner-panels";
import { ForecastPanel, LocationPicker } from "@/components/planner-weather";
import { RoofMap } from "@/components/roof-map";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { assetPath } from "@/lib/assets";
import { DEFAULT_FINANCE, estimateFinance, type FinanceInputs } from "@/lib/finance";
import { DEFAULT_INPUTS, PLANNING_RUNOFF, PROFILES, fmt, recommendStorage, simulate, validateInputs, type PlanningInputs } from "@/lib/hydrology";
import { downloadText } from "@/lib/report";
import type { SupplierArea } from "@/lib/supplies";
import { SuppliesPage } from "./supplies-page";
import { parseScenario, SCENARIO_STORAGE_KEY, type SavedScenario } from "@/lib/scenario";
import { getArchivedRain, lastCompleteRainfallYear, LOCATIONS, type PlanningLocation } from "@/lib/weather";
import { FloatingSky, SkyCompanion } from "./sky-companion";
import "./simple-planner.css";
import "./planner-theme.css";

const views = {
  overview: { label: "Overview", icon: Layers3, heading: "Your sun and rain plan" },
  roof: { label: "Roof", icon: House, heading: "Start with your roof" },
  canopy: { label: "Solar canopy", icon: Sun, heading: "Make space for sun and rain" },
  learn: { label: "Rainfall", icon: CloudRain, heading: "Understand your rainfall" },
  storage: { label: "Storage", icon: Waves, heading: "Keep water. Store sunshine." },
  finance: { label: "Finance", icon: IndianRupee, heading: "Savings and payback" },
  supplies: { label: "Supplies & installers", icon: Wrench, heading: "Take your plan off the page" },
  advisor: { label: "Advisor", icon: Sparkles, heading: "A little clarity, with Dew" },
};
type View = keyof typeof views;
const viewIds = Object.keys(views) as View[];
const tabViews: View[] = ["overview","roof","canopy","learn","storage","finance","supplies","advisor"];
const initialScenario: SavedScenario = { schemaVersion: 1, profile: "bengaluru", inputs: DEFAULT_INPUTS };
type ArchiveRequest = { controller: AbortController; location: PlanningLocation };
const areaFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

function profileLocation(profile: typeof PROFILES[number]) {
  return LOCATIONS.find((place) => place.name === profile.city) ?? LOCATIONS[0];
}

export default function Planner({ initialView = "overview" }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [motionPaused,setMotionPaused] = useState(false);
  const [scenario, setScenario] = useState<SavedScenario>(initialScenario);
  const [locationOpen, setLocationOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [supplierSite, setSupplierSite] = useState<{ key: string; area: SupplierArea }>();
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [archiveStatus, setArchiveStatus] = useState<"idle" | "loading" | "failed">("idle");
  const [solarHistory, setSolarHistory] = useState<{data:SolarHistory;key:string}|null>(null);
  const archiveRequest = useRef<ArchiveRequest | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const main = useRef<HTMLElement>(null);

  const roof = scenario.roof ?? DEFAULT_ROOF;
  const usableRoofArea = Math.max(0, scenario.inputs.area * (1-roof.obstructions/100));
  const array = solarArray(usableRoofArea, roof);
  const catchment = rainCatchment(scenario.inputs.area, array.footprint, roof.connectedRoofPercent);
  const inputs = useMemo(() => ({...scenario.inputs, area: catchment.total, runoff: PLANNING_RUNOFF, efficiency: 1}), [scenario.inputs, catchment.total]);
  const costEstimate = useMemo(() => marketEstimate(inputs.area, inputs.tank, roof), [inputs.area, inputs.tank, roof]);
  const finance = useMemo(() => {const saved=scenario.finance;if(inputs.area===0)return {...(saved??DEFAULT_FINANCE),installation:0,maintenance:0,grant:0,rebate:0};return {...(saved ?? DEFAULT_FINANCE), installation: saved && saved.installationMode === "quote" ? saved.installation : costEstimate.total, installationMode: saved && saved.installationMode === "quote" ? "quote" as const : "estimate" as const};},[scenario.finance,costEstimate.total,inputs.area]);
  const reportFinance = finance;
  const profile = PROFILES.find((p) => p.id === scenario.profile) ?? PROFILES[0];
  const location = scenario.location ?? profileLocation(profile);
  const siteKey = [location.name, location.region, location.latitude, location.longitude].join("|");
  const site = supplierSite?.key === siteKey ? supplierSite.area : { city: location.name, region: location.region, area: "" };
  const solarKey = [location.latitude,location.longitude,roof.solarTilt??15,roof.solarDirection??"South"].join("|");
  const solarData = solarHistory?.key === solarKey ? solarHistory.data : null;
  const historicalGeneration = solarOutput(solarData, usableRoofArea, roof);
  const solarGeneration = historicalGeneration ?? startingGeneration(array.kwp,roof);
  const solarSource = solarData && historicalGeneration!==null ? solarData.startYear+"–"+solarData.endYear+" sunlight history for "+location.name : "Illustrative solar yield of 1,200 kWh/kWp/year before your shade allowance";
  const solarFinance = scenario.solarFinance ?? DEFAULT_SOLAR_FINANCE;
  const solarKwp = array.kwp;
  const solarReturn = useMemo(()=>estimateSolarFinance(solarGeneration,roof.monthlyElectricity??250,solarKwp,finance.years,solarFinance,{region:location.region,building:roof.building}),[solarGeneration,roof.monthlyElectricity,solarKwp,finance.years,solarFinance,location.region,roof.building]);
  const locationLabel = [location.name, location.region].filter(Boolean).join(", ");
  const customRain = inputs.rain.some((value, index) => value !== profile.rain[index]);
  const rainfallLabel = scenario.rainfallSource ?? (scenario.archiveYear ? scenario.archiveYear + " Open-Meteo rainfall" : customRain ? "Entered rainfall" : profile.city + " sample rainfall");
  const year = lastCompleteRainfallYear();
  const result = useMemo(() => simulate(inputs), [inputs]);
  const financeEstimate = useMemo(() => estimateFinance(result.monthly, finance), [result.monthly, finance]);
  const suggestedTank = useMemo(() => recommendStorage(inputs).recommended?.tank ?? null, [inputs]);

  useEffect(() => {
    const frame=requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent("hydrolens:context", {detail:{inputs,page:view,location,rainfall:rainfallLabel,finance:{water:financeEstimate.withSupport,costEstimate,solar:solarReturn,combined:hybridReturn(financeEstimate.withSupport,solarReturn)},drainage:{gross:scenario.inputs.area, ...catchment},solar:{source:solarSource,generation:solarGeneration,kwp:solarKwp,history:solarData?{start:solarData.startYear,end:solarData.endYear}:null},roof,suggestedTank,annualSupply:result.supplied,annualOverflow:result.overflow}})));
    return()=>cancelAnimationFrame(frame);
  }, [inputs,view,location,rainfallLabel,financeEstimate,costEstimate,roof,suggestedTank,result,solarGeneration,solarKwp,solarReturn,solarData,solarSource,scenario.inputs.area,catchment.total,catchment.panels,catchment.uncovered]);

  const cancelRainLoad = useCallback(() => {
    archiveRequest.current?.controller.abort();
    archiveRequest.current = null;
    setArchiveStatus("idle");
  }, []);

  useEffect(() => {
    const root=main.current?.closest<HTMLElement>(".water-workspace");
    const header=root?.querySelector<HTMLElement>(".workspace-header");
    if(!root||!header)return;
    const measure=()=>root.style.setProperty("--workspace-scroll-offset",(getComputedStyle(header).position==="sticky"?header.offsetHeight+16:18)+"px");
    const observer=new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener("resize",measure);
    measure();
    return()=>{observer.disconnect();window.removeEventListener("resize",measure);};
  },[]);

  useEffect(() => {
    let restored = initialScenario;
    try {
      const stored = localStorage.getItem(SCENARIO_STORAGE_KEY);
      if (stored) restored = parseScenario(JSON.parse(stored));
    } catch { /* Use the ready-to-run starting scenario. */ }
    const url = new URL(window.location.href);
    const area = landingRoofArea(url.searchParams.get("roofArea"));
    if (area !== null) {
      restored = { ...restored, inputs: { ...restored.inputs, area } };
      setNotice("Applied the " + area + " m² roof from the rain studio.");
    }
    setScenario(restored);
    setReady(true);
    return () => archiveRequest.current?.controller.abort();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("roofArea")) {
      url.searchParams.delete("roofArea");
      window.history.replaceState(window.history.state, "", url);
    }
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
    setSupplierSite(undefined);
    cancelRainLoad();
    const sample = PROFILES.find((p) => p.city === next.name) ?? PROFILES[0];
    const newCity = location.name !== next.name || location.region !== next.region;
    setScenario((current) => ({
      ...current, profile: sample.id, location: next, archiveYear: undefined, rainfallSource: undefined,
      inputs: { ...current.inputs, rain: [...sample.rain] },
      solarFinance: newCity && current.solarFinance ? {...current.solarFinance,grant:0,supportMode:current.solarFinance.supportMode==="confirmed"||current.solarFinance.grant>0?"none":current.solarFinance.supportMode} : current.solarFinance,
      finance: newCity && current.finance ? { ...current.finance, grant: 0, rebate: 0, rebateYears: undefined } : current.finance,
    }));
    setNotice(newCity && (finance.grant || finance.rebate || solarFinance.grant) ? "The location changed. Confirmed grants and rebates were reset." : "");
  }

  function updateRoof(patch: Partial<RoofProfile>) {
    setScenario(current=>{
      const changedBuilding=patch.building!==undefined && patch.building!==(current.roof??DEFAULT_ROOF).building;
      return {...current,roof:{...(current.roof??DEFAULT_ROOF),...patch},
        solarFinance:changedBuilding&&current.solarFinance ? {...current.solarFinance,grant:0,supportMode:undefined} : current.solarFinance};
    });
  }

  function updateFinance(patch: Partial<FinanceInputs>) {
    setScenario((current) => ({ ...current, finance: { ...(current.finance ?? finance), ...patch } }));
  }
  function updateSolarFinance(patch: Partial<SolarFinanceInputs>) {
    setScenario(current=>({...current,solarFinance:{...(current.solarFinance??DEFAULT_SOLAR_FINANCE),...patch}}));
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
      setSupplierSite(undefined);
      setNotice("Scenario imported.");
    } catch (error) {
      setNotice(error instanceof SyntaxError ? "This file contains invalid JSON." : error instanceof Error ? error.message : "This scenario could not be opened.");
    }
  }

  async function downloadProject() {
    if (reportBusy) return;
    setReportBusy(true);
    const hours = roof.backupHours ?? 6;
    const modules = roof.batteryModules ?? Math.min(200, batterySizing(roof.backupLoadKw ?? .5, hours, 0).recommended);
    try {
      const { projectPdf } = await import("@/lib/project-pdf");
      projectPdf({
        site, building: roof.building, grossRoof: scenario.inputs.area, catchment: inputs.area,
        tank: inputs.tank, tankType: roof.tankType, waterUse: roof.use, waterSupply: result.supplied,
        waterDemand: result.demand, rainfall: rainfallLabel, panels: array.panels, solarKwp,
        direction: roof.solarDirection ?? "South", tilt: roof.solarTilt ?? 15, generation: solarGeneration,
        solarSource, electricityDemand: (roof.monthlyElectricity ?? 250) * 12, batteryUnits: modules, backupHours: hours,
        years: finance.years, water: financeEstimate.withSupport, solar: solarReturn,
      }).save("HydroLens-Project-Blueprint.pdf");
    } catch {
      setReportOpen(false);
      setNotice("The PDF could not be generated. Try downloading it again.");
    } finally {
      setReportBusy(false);
    }
  }

  return <div className="water-workspace" data-motion={motionPaused?"paused":"playing"}>
    <FloatingSky/>
    <a className="skip-link" href="#workspace-main" onClick={(event) => {
      event.preventDefault();
      main.current?.focus();
      main.current?.scrollIntoView();
    }}>Skip to planner</a>
    <header className="workspace-header">
      <div className="workspace-header-inner">
        <a className="workspace-brand" href={assetPath("")} aria-label="HydroLens home"><img src={assetPath("brandmark.svg")} alt="" width={35} height={35} /><span>HydroLens<small>Sun &amp; rain studio</small></span></a>
        <nav className="workspace-nav" aria-label="Planner navigation">{tabViews.map((id) => {
          const { icon: Icon, label } = views[id];
          return <a key={id} href={"#" + id} onClick={(event) => {
            if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            navigate(id);
          }} aria-current={view === id ? "page" : undefined}><Icon size={17} /><span>{label}</span></a>;
        })}<button className="workspace-motion" aria-pressed={motionPaused} onClick={()=>setMotionPaused(value=>!value)}>{motionPaused?<Play size={15}/>:<Pause size={15}/>}<span>{motionPaused?"Resume motion":"Pause motion"}</span></button></nav>
        <div className="workspace-actions">
          <button className="button secondary" aria-label="Import scenario" onClick={() => importInput.current?.click()}><Upload size={16} /><span>Import</span></button>
          <button className="button workspace-export" aria-label="Export report" onClick={() => setReportOpen(true)}><ArrowDownToLine size={16} /><span>Export</span></button>
        </div>
      </div>
    </header>

    <main data-view={view} className="workspace-main" id="workspace-main" ref={main} tabIndex={-1}>
      <div className="workspace-title-row">
        <svg className="workspace-orbit" viewBox="0 0 250 140" fill="none" aria-hidden="true"><ellipse cx="124" cy="75" rx="112" ry="38" transform="rotate(-17 124 75)" stroke="currentColor"/><circle cx="165" cy="43" r="26" fill="currentColor" fillOpacity=".12" stroke="currentColor"/><circle className="workspace-orbit-dot" cx="38" cy="99" r="4" fill="currentColor"/><path d="M98 45C94 51 87 58 87 64a11 11 0 0 0 22 0c0-6-7-13-11-19Z" stroke="currentColor"/></svg>
        <div key={view}><div className="workspace-kicker">{view === "overview" ? "Planning overview" : views[view].label + " workspace"}</div><h1>{views[view].heading}</h1><p className="workspace-intro">{{overview:"One connected plan for your roof, electricity and water.",roof:"Measure the space. We’ll connect it to your solar and water estimates.",canopy:"Choose your panel footprint, then explore what your location can supply.",learn:"See the seasons behind your supply and test a drier year.",storage:"Explore tank capacity and battery backup around your actual needs.",finance:"Follow the costs, savings and assumptions behind your plan.",supplies:"Find the materials and trades you need near your project address.",advisor:"Explore your numbers and ask about the next step."}[view]}</p></div>
        <SkyCompanion kind={view === "supplies" ? "roof" : view}/>
        <button className="workspace-location" aria-label={"Change location, " + locationLabel} onClick={() => setLocationOpen(true)}>
          <span className="workspace-location-icon"><MapPin size={19} /></span><span><strong>{location.name}</strong><small>{location.region || "Selected location"}</small></span><span className="workspace-location-change">Change</span>
        </button>
      </div>
      <div className="workspace-plan-strip" aria-label="Current design"><span><House size={15}/>{areaFormat.format(scenario.inputs.area)} m² roof</span><span><Sun size={15}/>{array.panels} panels · {array.kwp.toFixed(1)} kWp</span><span><Droplets size={15}/>{areaFormat.format(inputs.area)} m² rain catchment</span><button onClick={()=>navigate("learn")} title={rainfallLabel}>{scenario.archiveYear||scenario.rainfallSource?"Historical rainfall":"Example rainfall · choose data"}</button></div>
      {notice && <div className="scenario-notice" role="status">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}

      {view === "overview" && <>
        <SystemOverview area={usableRoofArea} roof={roof} water={result.supplied} coverage={result.coverage} tank={inputs.tank} solar={solarGeneration} solarSource={solarSource} electricityUsed={solarReturn.used} onSolar={()=>navigate("canopy")} onStorage={()=>navigate("storage")}/>
        <HybridFinanceSummary solar={solarReturn} source={solarSource} years={finance.years} water={financeEstimate.withSupport} waterCoverage={result.coverage} onSolar={()=>navigate("canopy")}/>
        <div className="overview-seasons">
          <WaterYear months={result.monthly} />
          <section className="glass-panel plan-experiment overview-setup"><h2>Your setup</h2>
            <button onClick={() => navigate("roof")}><House size={20}/><span>Connected rain catchment<strong>{areaFormat.format(inputs.area)} m²</strong></span><small>Measure roof</small></button>
            <button onClick={() => navigate("storage")}><Waves size={20}/><span>Tank capacity<strong>{fmt(inputs.tank)} L</strong></span><small>Test storage</small></button>
            <button onClick={() => navigate("supplies")}><Wrench size={20}/><span>Find supplies & installers</span></button>
            <button onClick={() => void downloadProject()} disabled={reportBusy}><FileDown size={20}/><span>{reportBusy ? "Preparing PDF…" : "Download project PDF"}</span></button>
            <button onClick={() => openDew("What should I improve in this plan first?")}><Sparkles size={20}/><span>Ask Dew about this plan</span></button>
          </section>
        </div>
      </>}

      <div className="workspace-grid workspace-roof-grid" hidden={view !== "roof"}>
        <RoofMap area={scenario.inputs.area} onArea={(area) => update({ area })} expanded={view === "roof"} />
        {view === "roof" && <RoofDetails profile={roof} update={updateRoof} area={scenario.inputs.area} catchment={catchment} />}
      </div>
      {view === "roof" && <div className="roof-storm"><StormTest inputs={inputs}/></div>}
      {view === "canopy" && <SolarDesign area={usableRoofArea} rainfall={result.annualRain} profile={roof} update={updateRoof} location={location} initialHistory={solarData} onHistory={(data,key)=>setSolarHistory({data,key})}/>}

      {view === "learn" && <div className="workspace-view-stack">
        <section className="glass-panel workspace-rain-source">
          <div><div className="workspace-section-heading"><BookOpen size={21} /><h2>Rainfall used in this plan</h2></div><p>{rainfallLabel}. Monthly values can be edited below.</p>
          {scenario.archiveYear && <p className="field-help">Historical estimate for {location.name} from <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.</p>}</div>
          <button className="button primary" disabled={archiveStatus === "loading"} onClick={() => void loadRain()}><CloudRain size={17} />{archiveStatus === "loading" ? "Loading rainfall…" : "Use " + year + " rainfall"}</button>
          {archiveStatus === "failed" && <p className="workspace-data-error" role="status">Couldn’t retrieve a complete year for {location.name}. Your current rainfall values are still in use.</p>}
        </section>
        <RainChart inputs={inputs} source={rainfallLabel} />
        <RainRehearsal inputs={inputs}/>
        <ClimateHistory key={location.latitude+":"+location.longitude} location={location} onUse={(rain,label)=>{cancelRainLoad();setScenario(current=>({...current,inputs:{...current.inputs,rain},archiveYear:undefined,rainfallSource:label}));}} />
        <FieldNotes inputs={inputs} update={update} />
        <ForecastPanel key={location.latitude + ":" + location.longitude} location={location} />
      </div>}

      {view === "storage" && <div className="workspace-view-stack"><TankStudio inputs={inputs} update={update} roof={roof} onRoof={updateRoof} />
        <BatteryPlanner roof={roof} update={updateRoof} solar={historicalGeneration}/>
        <section className="glass-panel workspace-demand">
          <div className="workspace-section-heading"><Droplets size={21} /><h2>Water you want to replace</h2></div>
          <div><NumberField label="People in the building" value={inputs.people} min={1} max={100} unit="people" onChange={(people) => update({ people })} /><NumberField label="Non-drinking water use per person" value={inputs.dailyPerPerson} min={1} max={500} step={.1} unit="L / day" onChange={(dailyPerPerson) => update({ dailyPerPerson })} /></div>
        </section>
        <details className="glass-panel workspace-disclosure"><summary>Compare capacities and view the calculation</summary><CompareStorage inputs={inputs} update={update} /></details>
      </div>}

      {view === "finance" && <div className="finance-workspace"><HybridFinanceSummary solar={solarReturn} source={solarSource} years={finance.years} water={financeEstimate.withSupport} waterCoverage={result.coverage} onSolar={()=>navigate("canopy")}/><FinancePanel costs={finance} estimate={financeEstimate} update={updateFinance} location={location}
        roofArea={inputs.area} tank={inputs.tank} supplied={result.supplied} rainfallLabel={rainfallLabel} supply={result.monthly} budget={costEstimate} /><SolarFinance result={solarReturn} region={location.region} source={solarSource} years={finance.years} inputs={solarFinance} update={updateSolarFinance}/></div>}

      {view === "supplies" && <SuppliesPage key={siteKey} area={site} onArea={area => setSupplierSite({ key: siteKey, area })}
        onDownload={() => void downloadProject()} downloading={reportBusy} tank={inputs.tank} panels={array.panels} catchment={inputs.area} />}

      {view === "advisor" && <AIWaterAdvisor inputs={inputs} city={location.name} annualCollection={result.annualHarvest} waterSupplied={result.supplied} overflow={result.overflow} demandMet={result.coverage} suggestedTank={suggestedTank} rainfallLabel={rainfallLabel} solar={solarGeneration} source={solarSource} kwp={solarKwp} />}

      <input ref={importInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Choose a HydroLens scenario file" onChange={importScenario} />
      <footer className="workspace-footer"><span><Droplets size={16} /> HydroLens</span><span><Save size={15} /> {saved ? "Saved on this device" : "Current session"}</span></footer>
    </main>

    <LocationPicker open={locationOpen} onOpenChange={setLocationOpen} onSelect={selectLocation} />
    <Dialog open={reportOpen} onOpenChange={setReportOpen}><DialogContent className="hydro-dialog workspace-dialog report-dialog">
      <DialogHeader><DialogTitle>Export your plan</DialogTitle><DialogDescription>{locationLabel} · {rainfallLabel}</DialogDescription></DialogHeader>
      <div className="report-preview"><FileText size={24} /><div><strong>HydroLens project blueprint</strong><span>Three pages covering your location, supply, installation, costs and sourcing contacts.</span></div></div>
      <button className="button primary" disabled={reportBusy} onClick={() => void downloadProject()}><ArrowDownToLine size={17} />{reportBusy ? "Preparing PDF…" : "Download project PDF"}</button>
      <button className="button secondary" onClick={() => downloadText(JSON.stringify({ ...scenario, finance: reportFinance, results: result }, null, 2), "HydroLens-scenario.json", "application/json")}><Check size={16} />Download editable scenario</button>
    </DialogContent></Dialog>
  </div>;
}
