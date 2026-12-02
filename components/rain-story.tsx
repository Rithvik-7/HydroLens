"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, CloudRain, Droplet, House, IndianRupee, Languages, Pause, Play, Sun, Waves } from "lucide-react";
import { assetPath } from "@/lib/assets";
import { languageNames, storyCopy, type StoryLanguage } from "@/lib/story-language";
import { DEFAULT_INPUTS, PLANNING_RUNOFF } from "@/lib/hydrology";
import { CanopyScene } from "./canopy-scene";
import { makeLandingScene } from "./landing-scene";
import { FloatingSky, LineDoodle } from "./sky-companion";
import "./rain-story.css";

const sections = ["sky", "rooftop", "rain", "sun"] as const;
const destinations = ["canopy", "storage", "finance"] as const;
const destinationIcons = [Sun, Waves, IndianRupee];
const plannerHashes = ["overview", "roof", "canopy", "learn", "storage", "finance", "supplies", "advisor"];
const exampleMonthlySolar = 2600 / 12;

function chapterProgress(offsets: number[], scroll: number) {
  const index = Math.max(0, offsets.findLastIndex(offset => offset <= scroll));
  if (index === offsets.length - 1) return index;
  return index + Math.max(0, scroll - offsets[index]) / Math.max(1, offsets[index + 1] - offsets[index]);
}

export default function RainStory() {
  const [language, setLanguage] = useState<StoryLanguage>("en");
  const [area, setArea] = useState(100);
  const [rain, setRain] = useState(15);
  const [demand, setDemand] = useState(250);
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);
  const story = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const t = storyCopy[language];
  const workspace = assetPath("overview/");
  const canopyLink = workspace + "#canopy";
  const roofLink = workspace + "?roofArea=" + area + "#roof";
  const litres = Math.round(area * rain * PLANNING_RUNOFF);
  const number = (amount: number) => amount.toLocaleString(language + "-IN");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("hydrolens-language");
      if (saved && Object.hasOwn(languageNames, saved)) setLanguage(saved as StoryLanguage);
    } catch { /* The page also works without device storage. */ }
    const hash = window.location.hash.slice(1);
    if (plannerHashes.includes(hash)) window.location.replace(workspace + "#" + hash);
  }, [workspace]);

  useEffect(() => {
    const root=story.current;
    if(!root||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add("story-entered");observer.unobserve(entry.target);}
    }),{threshold:.08});
    root.querySelectorAll(".story-measure,.story-chapter-copy,.story-links a").forEach(element=>observer.observe(element));
    return()=>observer.disconnect();
  },[]);

  useEffect(() => {
    const scene = story.current;
    const stage = flight.current;
    const surface = canvas.current;
    const navigation = header.current;
    if (!scene || !stage || !surface || !navigation) return;
    const anchors = sections.map(id => scene.querySelector<HTMLElement>("#" + id)!);
    const context = surface.getContext("2d");
    const render = context ? makeLandingScene(context, assetPath("story/canopy-residence.webp"), () => window.dispatchEvent(new Event("resize"))) : null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stacked = window.matchMedia("(max-width: 780px)");
    let offsets = sections.map(() => 0);
    let stageEnd = 0;
    let clock = 0;
    let lastPaint = 0;
    let visible = false;
    let frame = 0;
    let progress = 0;
    let layoutDirty = true;
    let scrollDirty = true;
    let paintDirty = true;
    let width = 0, height = 0;

    const readLayout = () => {
      scene.style.setProperty("--story-header-height", navigation.offsetHeight + "px");
      width = surface.clientWidth;
      height = surface.clientHeight;
      if (context && width && height) {
        const scale = Math.min(window.devicePixelRatio || 1, 1.5);
        const pixelWidth = Math.round(width * scale), pixelHeight = Math.round(height * scale);
        if (surface.width !== pixelWidth || surface.height !== pixelHeight) {
          surface.width = pixelWidth;
          surface.height = pixelHeight;
        }
        context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      }
      const scroll = window.scrollY;
      offsets = anchors.map(section => section.getBoundingClientRect().top + scroll);
      stageEnd = stage.getBoundingClientRect().bottom + scroll;
      layoutDirty = false;
    };

    const draw = (now: number) => {
      frame = 0;
      if (layoutDirty) readLayout();
      if (scrollDirty) {
        const scroll = window.scrollY;
        const position = chapterProgress(offsets, scroll);
        visible = scroll < stageEnd && scroll + innerHeight > offsets[0];
        const active = Math.max(0, offsets.findLastIndex(offset => offset <= scroll + innerHeight * .35));
        setChapter(active);
        scene.style.setProperty("--story-progress", String(position / (sections.length - 1)));
        const nextProgress = Math.min(2, reduced.matches ? active : position);
        if (nextProgress !== progress) paintDirty = true;
        progress = nextProgress;
        scrollDirty = false;
      }

      const motion = render && !reduced.matches && scene.dataset.motion !== "paused" && visible && !document.hidden;
      if (render && visible && width && height && (paintDirty || (motion && now - lastPaint >= 30))) {
        if (motion && lastPaint) clock += Math.min(.06, (now - lastPaint) / 1000);
        render(width, height, progress, clock, 0, !stacked.matches);
        paintDirty = false;
        lastPaint = motion ? now : 0;
      }
      if (motion) schedule();
      else lastPaint = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onScroll = () => {
      scrollDirty = true;
      schedule();
    };
    const resize = () => {
      layoutDirty = true;
      paintDirty = true;
      onScroll();
    };
    const motionChange = () => {
      lastPaint = 0;
      paintDirty = true;
      onScroll();
    };
    const motionObserver = new MutationObserver(motionChange);
    motionObserver.observe(scene, { attributes: true, attributeFilter: ["data-motion"] });
    const layout = new ResizeObserver(resize);
    layout.observe(navigation);
    layout.observe(surface);
    for (const element of anchors) layout.observe(element);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", motionChange);
    reduced.addEventListener("change", motionChange);
    stacked.addEventListener("change", resize);
    resize();
    return () => {
      layout.disconnect();
      motionObserver.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", motionChange);
      reduced.removeEventListener("change", motionChange);
      stacked.removeEventListener("change", resize);
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("hydrolens:context", { detail: {
      page: "Solar and rainwater landing story", inputs: {...DEFAULT_INPUTS, area, runoff: PLANNING_RUNOFF, efficiency: 1},
      showerDepthMm: rain, estimatedRunoffLitres: litres,
      rainfall: "Single-shower example. Household, annual rainfall and tank defaults are examples.",
      solar: {exampleAnnualKwh: 2600, exampleSystemKw: 2, enteredMonthlyDemandKwh: demand},
    }})));
    return () => cancelAnimationFrame(frame);
  }, [area, rain, litres, demand]);

  return <div ref={story} className="rain-story" lang={language} data-motion={paused ? "paused" : "playing"}>
    <FloatingSky landing/>
    <a className="story-skip" href="#sky-title">{t.skip}</a>
    <header ref={header} className="story-header"><div className="story-shell story-header-inner">
      <a className="story-brand" href="#sky"><img src={assetPath("brandmark.svg")} width={40} height={40} alt="" />HydroLens</a>
      <nav className="story-header-nav" aria-label={t.chapterNav}>{sections.slice(1).map((id, i) => <a key={id} href={"#" + id} aria-current={chapter === i + 1 ? "location" : undefined}>{t.chapters[i + 1]}</a>)}          <button className="story-motion" type="button" aria-label={paused ? t.resume : t.pause} title={paused ? t.resume : t.pause} onClick={() => setPaused(current => !current)}>
            {paused ? <Play size={18} aria-hidden="true"/> : <Pause size={18} aria-hidden="true"/>}
            <span aria-hidden="true">{paused ? t.resume : t.pause}</span>
          </button></nav>
      <div className="story-header-actions">
        <label className="story-language"><Languages size={16} aria-hidden="true" /><select aria-label={t.chooseLanguage} value={language} onChange={event => {
          const next = event.currentTarget.value as StoryLanguage;
          setLanguage(next);
          try { localStorage.setItem("hydrolens-language", next); } catch { /* Use the current visit. */ }
        }}>{Object.entries(languageNames).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label>
        <a href={workspace} className="story-button story-header-cta" aria-label={t.start}>{t.planner}</a>
      </div>
    </div></header>

    <nav className="story-rail" aria-label={t.chapterNav}>
      <div className="story-rail-track" aria-hidden="true"><Droplet size={12}/></div>
      {sections.map((id, i) => <a key={id} href={"#" + id} aria-label={t.chapters[i]} aria-current={chapter === i ? "location" : undefined}><span>{t.chapters[i]}</span></a>)}
    </nav>

    <main>
      <div className="story-flight" ref={flight}>
        <div className="story-flight-backdrop">
          <canvas className="story-scene" ref={canvas} aria-hidden="true" />
          <div className="story-flight-shade" aria-hidden="true" />
          <p className="story-scene-note" data-visible={chapter > 0}>{t.concept}</p>

        </div>
        <div className="story-flight-content">
      <section id="sky" className="story-sky">
        <div className="story-sky-copy">
          <p className="story-kicker"><Sun size={16} aria-hidden="true" />{t.label}<Droplet size={15} aria-hidden="true" /></p>
          <h1 id="sky-title" tabIndex={-1}>{t.title[0]}<em>{t.title[1]}</em></h1>
          <p className="story-intro">{t.intro}</p>
          <a className="story-button" href={workspace}>{t.start}<ArrowUpRight size={18} aria-hidden="true"/></a>
        </div>
        <a className="story-scroll" href="#rooftop"><span>{t.follow}</span><ArrowDown size={17} aria-hidden="true"/></a>
      </section>

      <section className="story-flight-chapter" id="rooftop" tabIndex={-1}><div className="story-shell">
        <div className="story-flight-copy">
          <p className="story-kicker"><House size={17} aria-hidden="true"/>{t.chapters[1]}</p>
          <h2>{t.journey}</h2><p>{t.stages[0][1]}</p>
          <ul className="story-system-parts" aria-label={t.label}>{t.stages.map(([title]) => <li key={title}>{title}</li>)}</ul>
          <a className="story-scroll" href="#rain"><span>{t.chapters[2]}</span><ArrowDown size={16} aria-hidden="true"/></a>
        </div>
        <div className="story-mobile-scene"><CanopyScene mode="sun" caption={t.concept}/></div>
      </div></section>
      <section className="story-flight-chapter" id="rain" tabIndex={-1}><div className="story-shell">
        <div className="story-flight-copy">
          <p className="story-kicker"><CloudRain size={17} aria-hidden="true"/>{t.chapters[2]}</p>
          <h2>{t.rainJourney}</h2><p>{t.stages[1][1]}</p><p>{t.stages[2][1]}</p>
          <a className="story-scroll" href="#rain-example"><span>{t.waterTitle}</span><ArrowDown size={16} aria-hidden="true"/></a>
        </div>
        <div className="story-mobile-scene"><CanopyScene mode="rain" caption={t.concept}/></div>
      </div></section>
        </div>
      </div>

      <section className="story-water" id="rain-example" tabIndex={-1}><div className="story-shell story-chapter-grid">
        <div className="story-chapter-copy">
          <p className="story-kicker"><CloudRain size={19} aria-hidden="true"/>{t.chapters[2]}</p>
          <h2>{t.waterTitle}</h2><p>{t.waterIntro}</p>
          <div className="story-controls">
            <label htmlFor="studio-rain"><span>{t.rain}<b>{rain} mm</b></span><input id="studio-rain" type="range" min="1" max="100" value={rain} onChange={event => setRain(event.currentTarget.valueAsNumber)} /></label>
            <label htmlFor="studio-area"><span>{t.area}<b>{area} m²</b></span><input id="studio-area" type="range" min="20" max="400" step="5" value={area} onChange={event => setArea(event.currentTarget.valueAsNumber)} /></label>
          </div>
          <a href={roofLink} className="story-inline-link">{t.use}<ArrowUpRight size={16} aria-hidden="true"/></a>
        </div>
        <figure className="story-measure story-water-measure">
          <LineDoodle kind="learn" className="story-water-doodle"/>
          <figcaption><output htmlFor="studio-area studio-rain">{number(litres)} <small>L</small></output><strong>{t.capture}</strong><p>{t.assumption}</p></figcaption>
        </figure>
      </div></section>

      <section className="story-solar" id="sun" tabIndex={-1}><div className="story-shell story-chapter-grid">
        <div className="story-chapter-copy">
          <p className="story-kicker"><Sun size={19} aria-hidden="true"/>{t.chapters[3]}</p>
          <h2>{t.sunTitle}</h2><p>{t.sunIntro}</p>
          <div className="story-controls"><label htmlFor="landing-demand"><span>{t.electricity}<b>{demand} kWh</b></span><input id="landing-demand" type="range" min="50" max="1000" step="25" value={demand} onChange={event => setDemand(event.currentTarget.valueAsNumber)} /></label></div>
          <a href={canopyLink} className="story-inline-link">{t.routes[0][0]}<ArrowUpRight size={16} aria-hidden="true"/></a>
        </div>
        <figure className="story-measure story-solar-measure">
          <div className="story-solar-example-tag"><Sun size={17} aria-hidden="true"/>2 kW</div>
          <figcaption>
            <div className="story-solar-result"><output htmlFor="landing-demand">{number(Math.round(exampleMonthlySolar / demand * 100))}<small>%</small></output><strong>{t.solarShare}</strong></div>
            <div className="story-energy-comparison" aria-hidden="true">
              <div><span>{t.chapters[3]}<b>{number(Math.round(exampleMonthlySolar))} kWh</b></span><i style={{width: (exampleMonthlySolar / Math.max(exampleMonthlySolar, demand) * 100) + "%"}}/></div>
              <div><span>{t.electricity}<b>{number(demand)} kWh</b></span><i style={{width: (demand / Math.max(exampleMonthlySolar, demand) * 100) + "%"}}/></div>
            </div>
            <p>{t.solarAssumption}</p>
          </figcaption>
        </figure>
      </div></section>

      <section className="story-close" id="storage"><LineDoodle kind="canopy" className="story-close-doodle"/><div className="story-shell">
        <h2>{t.tools}</h2>
        <div className="story-links">{t.routes.map(([title, detail], i) => {
          const Icon = destinationIcons[i];
          return <a key={destinations[i]} href={workspace + "#" + destinations[i]}><Icon size={21} aria-hidden="true"/><span><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight size={16} aria-hidden="true"/></a>;
        })}</div>
        <a className="story-button" href={workspace}>{t.start}<ArrowUpRight size={18} aria-hidden="true"/></a>
      </div></section>
    </main>
    <footer className="story-footer"><div className="story-shell"><a className="story-brand" href="#sky"><img src={assetPath("brandmark.svg")} width={28} height={28} alt="" />HydroLens</a><span>{t.label}</span></div></footer>
  </div>;
}
