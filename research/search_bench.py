"""One live-search question per model, three runs. Same proxy variables as cloud_bench.py."""
import json,os,time,urllib.request,urllib.error,concurrent.futures as c
B=os.environ["ANTHROPIC_BASE_URL"];K=os.environ["ANTHROPIC_AUTH_TOKEN"]
truth=json.load(urllib.request.urlopen("https://nodejs.org/dist/index.json",timeout=15))
truth=next(x["version"].lstrip("v") for x in truth if "-" not in x["version"])
Q="What is the newest stable (non-prerelease) Node.js version right now? Search the web once. Reply with only the version."
def post(p,b,h={}):
    return json.load(urllib.request.urlopen(urllib.request.Request(B+p,json.dumps(b).encode(),{"Authorization":"Bearer "+K,"Content-Type":"application/json",**h}),timeout=45))
def run(m):
    out=[]
    for i in range(3):
        t=time.time()
        try:
            if m.startswith("claude"):
                d=post("/v1/messages",{"model":m,"max_tokens":1500,"messages":[{"role":"user","content":Q}],"tools":[{"type":"web_search_20250305","name":"web_search","max_uses":1}]},{"anthropic-version":"2023-06-01"})
                o="".join(x.get("text","") for x in d["content"]);n=sum(x["type"]=="server_tool_use" for x in d["content"])
            else:
                d=post("/v1/responses",{"model":m,"input":Q,"reasoning":{"effort":"low"},"tools":[{"type":"web_search"}]})
                o="".join(y.get("text","") for x in d["output"] if x["type"]=="message" for y in x["content"]);n=sum(x["type"]=="web_search_call" for x in d["output"])
            out.append(f"{m:20} {time.time()-t:5.2f}s searches={n} {'RIGHT' if truth in o else 'WRONG'} {o[:90]!r}")
        except urllib.error.HTTPError as x:out.append(f"{m} HTTP {x.code} {x.read()[:200]}");break
        except Exception as x:out.append(f"{m} {x!r}")
    return out
print("truth",truth)
with c.ThreadPoolExecutor(5) as p:
    for r in p.map(run,["claude-haiku-5-5","claude-sonnet-5-6","gpt-6-luna","gpt-6.1-terra"]):print("\n".join(r))
