import type { Plugin } from "vite";
import { answerQuestion } from "./advisor";
export function localAdvisor(env: Record<string,string>): Plugin {
  return {
    name:"hydrolens-local-advisor",
    configureServer(server) {
      server.middlewares.use(async (req,res,next)=>{
        if (!["/api/chat","/api/health"].includes(req.url ?? "")) return next();
        res.setHeader("Content-Type","application/json");
        res.setHeader("Cache-Control","no-store");
        if(req.url==="/api/health") {
          res.end(JSON.stringify({configured:Boolean(env.GEMINI_API_KEY),model:env.GEMINI_MODEL||"gemini-3.1-flash-lite-preview"})); return;
        }
        if(req.method!=="POST") {res.statusCode=405;res.end(JSON.stringify({error:"Use POST."}));return;}
        try {
          const chunks:Buffer[]=[];let size=0;
          for await(const chunk of req){size+=chunk.length;if(size>32000)throw Error("Request too large");chunks.push(chunk);}
          const result=await answerQuestion(JSON.parse(Buffer.concat(chunks).toString("utf8")),env.GEMINI_API_KEY??"",env.GEMINI_MODEL);
          res.statusCode=result.status;res.end(JSON.stringify(result.data));
        }catch{res.statusCode=400;res.end(JSON.stringify({error:"Invalid plan or question."}));}
      });
    },
  };
}
