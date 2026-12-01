"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CloudRain, Droplet, Waves } from "lucide-react";
import { assetPath } from "@/lib/assets";
import { storyTranslations } from "@/lib/story-language";
import "./rain-story.css";

const languages = { en: "English", kn: "ಕನ್ನಡ", ta: "தமிழ்", te: "తెలుగు" };
type Language = keyof typeof languages;
const english = [
  "Sky", "Rooftop", "Storage", "Get Started", "Every drop counts",
  "Follow the rain from monsoon clouds to the roof, then see how much water your home could collect.",
  "It starts on your roof.", "Gutters catch the runoff. A downpipe carries it through a filter and into storage.",
  "Ten millimetres of rain on a 100 m² roof adds up to 1,000 litres before losses.",
  "Rainfall", "Roof area", "litres before collection losses", "Move the sliders to try your own numbers.",
  "A garden above. Water below.", "A covered cistern keeps filtered water ready for the dry days ahead.",
  "Follow the rain",
] as const;

export default function RainStory() {
  const [language, setLanguage] = useState<Language>("en");
  const [entering,setEntering] = useState(false);
  const [rain, setRain] = useState(10);
  const [area, setArea] = useState(100);
  const story = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const t = language === "en" ? english : storyTranslations[language];
  const workspace = assetPath("overview/");

  useEffect(() => {
    try {
      const previous = localStorage.getItem("hydrolens-language");
      if (previous && Object.hasOwn(languages, previous)) setLanguage(previous as Language);
    } catch { /* Language selection also works for this visit alone. */ }
    const hash = window.location.hash.slice(1);
    if (["overview", "roof", "learn", "advisor"].includes(hash)) {
      window.location.replace(workspace + "#" + hash);
    }
  }, [workspace]);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const root = document.scrollingElement;
      if (!root) return;
      const range = root.scrollHeight - root.clientHeight;
      const fraction = range > 0 ? Math.max(0, Math.min(1, root.scrollTop / range)) : 0;
      progress.current?.style.setProperty("--journey", String(fraction));
      header.current?.toggleAttribute("data-scrolled", root.scrollTop > 28);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const observer = new ResizeObserver(schedule);
    if (story.current) observer.observe(story.current);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function changeLanguage(next: Language) {
    setLanguage(next);
    try { localStorage.setItem("hydrolens-language", next); } catch { /* Keep the current selection. */ }
  }

  return (
    <div className="rain-story" ref={story} lang={language}>
      {entering&&<div className="journey-transition" role="status"><Droplet size={52}/><strong>Following the rain to your roof…</strong></div>}
      <a className="story-skip" href="#sky-title">Skip to the story</a>
      <header className="story-header" ref={header}>
        <div className="story-header-inner">
          <a className="story-brand" href="#sky"><img src={assetPath("brandmark.svg")} alt="" width={36} height={36} />HydroLens</a>
          <nav aria-label="Rainwater journey">
            <a href="#sky">{t[0]}</a>
            <a href="#rooftop">{t[1]}</a>
            <a href="#storage">{t[2]}</a>
          </nav>
          <div className="story-header-actions">
            <select aria-label="Story language" value={language} onChange={(event) => changeLanguage(event.target.value as Language)}>
              {Object.entries(languages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <a className="story-button story-header-cta" href={workspace} onClick={(event)=>{if(event.ctrlKey||event.metaKey||event.shiftKey)return;event.preventDefault();setEntering(true);try{sessionStorage.setItem("hydrolens-enter","1");}catch{}setTimeout(()=>window.location.assign(workspace),650);}}>{t[3]}</a>
          </div>
        </div>
      </header>

      <div className="story-progress" ref={progress} aria-hidden="true"><i /><Droplet size={18} fill="currentColor" /></div>
      <main>
        <section className="story-hero" id="sky" aria-labelledby="sky-title">
          <svg className="story-filter" aria-hidden="true"><defs><filter id="story-cloud-matte" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 .018  0 0 1 0 .065  10 0 -10 0 -.45" /></filter></defs></svg>
          <img className="story-sky" src={assetPath("story/monsoon-sky.webp")} alt="" fetchPriority="high" />
          <div className="story-rain" aria-hidden="true">
            {Array.from({ length: 22 }, (_, index) => <i key={index} style={{ "--x": (index * 13.7 % 100) + "%", "--delay": "-" + (index * .47 % 3.7) + "s", "--length": (54 + index % 6 * 19) + "px" } as CSSProperties} />)}
          </div>
          <div className="story-hero-content">
            <h1 id="sky-title" tabIndex={-1}>{language === "en" ? <>Every <em>drop</em> counts</> : t[4]}</h1>
            <p>{t[5]}</p>
            <a className="story-button" href={workspace}><Droplet size={17} />{t[3]}</a>
          </div>
          <a className="story-follow" href="#rooftop"><span>{t[15]}</span><i aria-hidden="true" /></a>
        </section>

        <section className="story-chapter story-roof" id="rooftop" aria-labelledby="roof-title">
          <div className="story-chapter-inner">
            <div>
              <CloudRain className="story-chapter-icon" size={27} strokeWidth={1.4} aria-hidden="true" />
              <h2 id="roof-title">{language === "en" ? <>It starts on <em>your roof.</em></> : t[6]}</h2>
              <p>{t[7]}</p>
              <div className="story-estimator" role="group" aria-label="Rainwater estimator">
                <label>{t[9]} <b>{rain} mm</b><input type="range" min={1} max={100} value={rain} onChange={(event) => setRain(event.target.valueAsNumber)} /></label>
                <label>{t[10]} <b>{area} m²</b><input type="range" min={20} max={400} step={5} value={area} onChange={(event) => setArea(event.target.valueAsNumber)} /></label>
                <div className="story-estimate"><output aria-live="polite">{(rain * area).toLocaleString(language + "-IN")}</output><span>{t[11]}</span></div>
              </div>
            </div>
            <img className="story-art" src={assetPath("story/courtyard-roof.webp")} alt="A courtyard house with roof gutters and a downpipe." loading="lazy" />
          </div>
        </section>

        <section className="story-chapter story-tank" id="storage" aria-labelledby="storage-title">
          <div className="story-chapter-inner">
            <img className="story-art" src={assetPath("story/garden-cistern.webp")} alt="A garden cutaway showing a covered cistern below ground." loading="lazy" />
            <div>
              <Waves className="story-chapter-icon" size={27} strokeWidth={1.4} aria-hidden="true" />
              <h2 id="storage-title">{language === "en" ? <>A garden above. <em>Water below.</em></> : t[13]}</h2>
              <p>{t[14]}</p>
              <a className="story-button" href={workspace}><Droplet size={17} />{t[3]}</a>
            </div>
          </div>
        </section>
      </main>
      <footer className="story-footer">
        <a className="story-brand" href="#sky"><img src={assetPath("brandmark.svg")} alt="" width={30} height={30} />HydroLens</a>
        <a href={workspace}>{t[3]}</a>
      </footer>
    </div>
  );
}
