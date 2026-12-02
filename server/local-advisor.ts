import type { Plugin } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";
import { answerQuestion, resolveGeminiModel } from "./advisor";
import { findSuppliers } from "./suppliers";
export function localAdvisor(env: Record<string,string>): Plugin {
  async function middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
        if (!["/api/chat","/api/health","/api/suppliers"].includes(req.url ?? "")) return next();
        res.setHeader("Content-Type","application/json");
        res.setHeader("Cache-Control","no-store");
        if(req.url==="/api/health") {
          res.end(JSON.stringify({configured:Boolean(env.GEMINI_API_KEY),model:resolveGeminiModel(env.GEMINI_MODEL)})); return;
        }
        if(req.method!=="POST") {res.statusCode=405;res.end(JSON.stringify({error:"Use POST."}));return;}
        try {
          const chunks:Buffer[]=[];let size=0;
          for await(const chunk of req){size+=chunk.length;if(size>32000)throw Error("Request too large");chunks.push(chunk);}
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          const result = req.url === "/api/suppliers"
            ? await findSuppliers(body,env.GOOGLE_PLACES_API_KEY)
            : await answerQuestion(body,env.GEMINI_API_KEY??"",env.GEMINI_MODEL);
          res.statusCode=result.status;res.end(JSON.stringify(result.data));
        }catch{res.statusCode=400;res.end(JSON.stringify({error:"Invalid plan or question."}));}
  }
  return {
    name:"hydrolens-local-advisor",
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}
