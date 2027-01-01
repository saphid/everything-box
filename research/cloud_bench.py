"""Speed and accuracy of cloud models on quick questions. Needs ANTHROPIC_BASE_URL and
ANTHROPIC_AUTH_TOKEN for an OpenAI-compatible proxy. Models run in parallel, questions in order."""
import json,os,re,time,statistics as s,urllib.request,concurrent.futures as c,datetime as d
from zoneinfo import ZoneInfo as Z
B=os.environ["ANTHROPIC_BASE_URL"];K=os.environ["ANTHROPIC_AUTH_TOKEN"];REPS=3
def left(z,h,m):
    n=d.datetime.now(Z(z));t=n.replace(hour=h,minute=m,second=0,microsecond=0)
    if t<=n:t+=d.timedelta(days=1)
    return (t-n).total_seconds()/60
def dur(z,h,m):
    def ok(o):
        o=o.replace("*","");w=left(z,h,m)
        P=[int(x[0])*60+int(x[1]) for x in re.findall(r"(\d+)\s*(?:hours?|hrs?|h)\b,?\s*(?:and\s*)?(\d+)\s*(?:minutes?|mins?|m)\b",o)]
        if not P:P=[int(x)*60 for x in re.findall(r"(\d+)\s*(?:hours?|hrs?|h)\b",o)]+[int(x) for x in re.findall(r"(\d+)\s*(?:minutes?|mins?|m)\b",o)]
        return bool(P) and abs(P[0]-w)<=1.6
    return ok
def rx(p):return lambda o:bool(re.search(p,o.replace("*",""),re.I))
days=(d.date(2027,3,14)-d.datetime.now(Z("Australia/Melbourne")).date()).days
Q=[("how long until 5pm PST",dur("America/Los_Angeles",17,0)),("hours and minutes left before 9:30pm in London",dur("Europe/London",21,30)),
("how many days until 14 March 2027",rx(rf"\b{days}\b")),("what is 17.5% of 1240",rx(r"\b217\b")),("72 fahrenheit in celsius",rx(r"22\.2")),
("9am Tuesday in Melbourne is what time in New York",rx(r"(?=.*\b5(:00)?\s*p\.?m)(?=.*Monday)")),
("capital of Burkina Faso",rx("Ouagadougou")),("what does HTTP status 418 mean",rx("teapot"))]
M=[("claude-haiku-5-5","none"),("claude-sonnet-5-6","low"),("claude-opus-5-6","low"),("gpt-6-luna","none"),("gpt-6.1-terra","none"),("gemini-4-neon-xhigh","low"),("gemini-3.5-flash-lite","none")]
def ask(m,e,q):
    n=d.datetime.now(Z("Australia/Melbourne"));t=time.time();f=None;o=""
    b={"model":m,"reasoning_effort":e,"stream":True,"max_tokens":1500,"messages":[{"role":"user","content":f"The current time is {n:%A %d %B %Y %H:%M} in Melbourne, where I am ({n.astimezone(d.timezone.utc):%Y-%m-%d %H:%M} UTC). Answer in one short sentence: {q}"}]}
    r=urllib.request.urlopen(urllib.request.Request(B+"/v1/chat/completions",json.dumps(b).encode(),{"Authorization":"Bearer "+K,"Content-Type":"application/json"}),timeout=30)
    for l in r:
        if l.startswith(b"data: {"):
            x=((json.loads(l[6:]).get("choices") or [{}])[0].get("delta") or {}).get("content") or ""
            if x and f is None:f=time.time()-t
            o+=x
    return f,time.time()-t,o.replace("\n"," ")
def run(a):
    m,e=a;F=[];T=[];bad=[];ok=n=0;end=time.time()+58
    for i in range(REPS):
        for q,g in Q:
            if time.time()>end:break
            n+=1
            try:
                f,t,o=ask(m,e,q);T.append(t);F.append(f or t)
                if g(o):ok+=1
                else:bad.append(f"{q} -> {o[:170]}")
            except Exception as x:bad.append(f"{q} ERR {x!r}")
    p=lambda v:sorted(v)[max(0,int(len(v)*.9+.999)-1)]
    return f"{m:23}{e:5} right {ok}/{n} | first word median {s.median(F):.2f}s | done median {s.median(T):.2f}s p90 {p(T):.2f}s max {max(T):.2f}s" if T else m+" failed",bad
if __name__=="__main__":
    print(d.datetime.now(Z("Australia/Melbourne")))
    with c.ThreadPoolExecutor(len(M)) as p:R=list(p.map(run,M))
    for l,_ in R:print(l)
    for l,b in R:
        for x in b:print(l.split()[0],"MISS",x)
