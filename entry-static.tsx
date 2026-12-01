import { createRoot } from "react-dom/client";
import DewChat from "./components/dew-chat";
import RainStory from "./components/rain-story";
import Planner from "./components/simple-planner";
import "./app/globals.css";

const root = document.getElementById("root");
if (!root) throw new Error("HydroLens root element is missing.");

const page = root.dataset.page;
createRoot(root).render(<>{page === "story" ? <RainStory /> : <Planner initialView={page === "roof" ? "roof" : "overview"} />}<DewChat /></>);
