import json,time,urllib.request,datetime as d
from zoneinfo import ZoneInfo
def ask(model,p,sys=None,fmt=None):
    b={"model":model,"stream":True,"think":False,"messages":([{"role":"system","content":sys}] if sys else [])+[{"role":"user","content":p}],"options":{"temperature":0,"num_ctx":16384,"num_predict":300}}
    if fmt:b["format"]=fmt
    t=time.time();first=None;out=""
    r=urllib.request.Request("http://localhost:11434/api/chat",json.dumps(b).encode(),{"Content-Type":"application/json"})
    for l in urllib.request.urlopen(r,timeout=60):
        c=json.loads(l).get("message",{}).get("content","")
        if c and first is None:first=time.time()-t
        out+=c
    return first or 0,time.time()-t,out.replace("\n"," ")
now=d.datetime.now().astimezone()
sys=f"Current local time: {now:%A %d %B %Y %H:%M} Melbourne (UTC+11). Answer in one short sentence."
la=now.astimezone(ZoneInfo("America/Los_Angeles"));print("truth: now",now,"| LA",la,"| until 17:00:",la.replace(hour=17,minute=0,second=0)-la)
Q=["how long until 5pm PST","what is 17.5% of 1240","how many days until 14 March 2027","72 fahrenheit in celsius","what is the capital of Burkina Faso","what does the HTTP status 418 mean"]
for m in ["qwen3.5:2b","glm-5.3-flash:cloud"]:
    print("##",m)
    for q in Q:
        try:
            f,t,o=ask(m,q,sys);print(f"{f*1000:5.0f}ms first {t*1000:5.0f}ms total | {q} -> {o[:260]}")
        except Exception as e:print(q,"ERR",repr(e)[:150]);break
print("## qwen router/extraction (code does the maths)")
S={"type":"object","properties":{"kind":{"enum":["time_until","math","convert","fact","web_search","agent_task"]},"time_24h":{"type":"string"},"iana_zone":{"type":"string"}},"required":["kind"]}
RS="Classify the query. time_until: countdown to a clock time (fill time_24h HH:MM and iana_zone). math. convert: units. fact: stable knowledge. web_search: needs current information. agent_task: multi-step work or code changes."
for q in Q[:1]+["how much longer til five in the arvo LA time","who won the cricket last night","fix the failing CI on raycast-t3","cheapest flights to Tokyo in March","72 fahrenheit in celsius"]:
    f,t,o=ask("qwen3.5:2b",q,RS,S);print(f"{t*1000:5.0f}ms | {q} -> {o[:200]}")
