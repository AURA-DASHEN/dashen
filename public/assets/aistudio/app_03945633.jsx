import { useState, useEffect, useRef } from "react";

const THEMES = {
  gold: {id:"gold", name:"Honey", e:"🍯", p:"#FFB020", d:"#CC7000", bg:"#04040E", surface:"#0C0C1E", card:"#0F0F22", border:"#18183A", ub1:"#FFB020", ub2:"#CC7000"},
  fire: {id:"fire", name:"Blaze", e:"🔥", p:"#FF1C1C", d:"#880000", bg:"#0E0404", surface:"#1C0808", card:"#220A0A", border:"#2E1010", ub1:"#FF1C1C", ub2:"#AA0000"},
  ocean:{id:"ocean",name:"Ocean", e:"🌊", p:"#00AAFF", d:"#0044AA", bg:"#04080E", surface:"#080E1C", card:"#0A1222", border:"#101830", ub1:"#0099EE", ub2:"#0044AA"},
  void: {id:"void", name:"Void",  e:"🌌", p:"#9B59B6", d:"#5B2C6F", bg:"#060408", surface:"#0E0814", card:"#120A1A", border:"#1A0E28", ub1:"#9B59B6", ub2:"#6C3483"},
};
const B = {red:"#FF1C1C",gold:"#FFB020",blue:"#00AAFF",neon:"#00FFE0",white:"#FFFFFF",gray:"#9999BB",muted:"#2E2E55",dim:"#55557A",deep:"#07071A"};
const SK_P="mentor-v10-profile", SK_C="mentor-v10-convs", SK_TH="mentor-v10-theme", SK_LG="mentor-v10-lang";
const VERSION="1.26 Beta";
const BRAND={name:"BLAZE",maker:"Blaze",studio:"Aura"};

const LANGS={
  en:{flag:"🇬🇧",name:"English",   next:"NEXT →",build:"BUILD MY MENTOR ✓",skip:"Skip for now",newSession:"+ START SESSION",noSessions:"No sessions yet.",startOne:"Start one. Let's go.",pastSessions:"PAST SESSIONS",chat:"CHAT",pro:"PRO",settings:"SETTINGS",inputPh:"Talk to your mentor…",mentorIn:"BLAZE IS IN.",mentorSub:"What's your #1 goal and your deadline?\nWe build the attack plan right now."},
  es:{flag:"🇪🇸",name:"Español",   next:"SIGUIENTE →",build:"CONSTRUIR MI MENTOR ✓",skip:"Omitir por ahora",newSession:"+ NUEVA SESIÓN",noSessions:"Sin sesiones aún.",startOne:"Empieza una. Vamos.",pastSessions:"SESIONES ANTERIORES",chat:"CHAT",pro:"PRO",settings:"AJUSTES",inputPh:"Habla con tu mentor…",mentorIn:"BLAZE AQUÍ.",mentorSub:"¿Cuál es tu objetivo #1 y tu fecha límite?\nConstruimos el plan de ataque ahora mismo."},
  fr:{flag:"🇫🇷",name:"Français",  next:"SUIVANT →",build:"CONSTRUIRE MON MENTOR ✓",skip:"Passer pour l'instant",newSession:"+ NOUVELLE SESSION",noSessions:"Aucune session encore.",startOne:"Lance-toi. Allons-y.",pastSessions:"SESSIONS PASSÉES",chat:"CHAT",pro:"PRO",settings:"RÉGLAGES",inputPh:"Parle à ton mentor…",mentorIn:"BLAZE EST LÀ.",mentorSub:"C'est quoi ton objectif #1 et ta date limite?\nOn construit le plan d'attaque maintenant."},
  pt:{flag:"🇧🇷",name:"Português", next:"PRÓXIMO →",build:"CONSTRUIR MEU MENTOR ✓",skip:"Pular por agora",newSession:"+ NOVA SESSÃO",noSessions:"Nenhuma sessão ainda.",startOne:"Começa uma. Vamos lá.",pastSessions:"SESSÕES ANTERIORES",chat:"CHAT",pro:"PRO",settings:"CONFIGURAÇÕES",inputPh:"Fale com seu mentor…",mentorIn:"BLAZE AQUI.",mentorSub:"Qual é seu objetivo #1 e seu prazo?\nConstruímos o plano de ataque agora."},
};

const QS=[
  {k:"celebrity",  q:"Who's your favorite celebrity?",                              e:"⭐", ph:"Zendaya, Drake, MrBeast…",      skippable:true},
  {k:"marryNow",   q:"Who would you marry right now if you had to?",                e:"💍", ph:"Be honest…",                    skippable:true, marriageQ:true},
  {k:"marryMoney", q:"If you had all the money in the world, who would you marry?", e:"👑", ph:"Dream big…",                    skippable:true, marriageQ:true},
  {k:"idol",       q:"Who's your idol?",                                            e:"🔥", ph:"Who you actually study…",       skippable:true},
  {k:"athlete",    q:"Who's your favorite athlete?",                                e:"⚡", ph:"LeBron, Messi, Ronaldo…",       skippable:true},
  {k:"rapper",     q:"Who's your favorite rap artist?",                             e:"🎤", ph:"Drake, Kendrick, J. Cole…",     skippable:true},
  {k:"superhero",  q:"Who's your favorite superhero?",                              e:"🦸", ph:"Spider-Man, Batman…",           skippable:true},
];

// ---- Blaze API client ----
// The prompt, model and API key live on YOUR server (see /server). The app only sends
// the chat + a few profile answers. __API_URL__ / __APP_KEY__ are injected at build time.
const API_URL = typeof __API_URL__ !== "undefined" ? __API_URL__ : "";
const APP_KEY = typeof __APP_KEY__ !== "undefined" ? __APP_KEY__ : "";
const SK_DEV = "blaze-device-id";

async function getDeviceId(){
  try{const r=await window.storage.get(SK_DEV);if(r?.value)return r.value;}catch(_){}
  const id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():uid()+uid();
  try{await window.storage.set(SK_DEV,id);}catch(_){}
  return id;
}

async function askBlaze(profile,messages,lang){
  if(!API_URL)throw new Error("App isn't configured yet (missing server address).");
  const deviceId=await getDeviceId();
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),60000);
  let res;
  try{
    res=await fetch(API_URL.replace(/\/$/,"")+"/chat",{
      method:"POST",signal:ctrl.signal,
      headers:{"Content-Type":"application/json","x-blaze-key":APP_KEY},
      body:JSON.stringify({deviceId,lang,profile:profile||{},messages:messages.slice(-30)}),
    });
  }catch(e){
    throw new Error(e.name==="AbortError"?"Took too long. Try again.":"Can't reach Blaze right now. Check your connection.");
  }finally{clearTimeout(timer);}
  let data=null;
  try{data=await res.json();}catch(_){}
  if(!res.ok)throw new Error(data?.error||"Something went wrong. Try again in a minute.");
  if(!data?.reply)throw new Error("Empty response. Try again.");
  return data.reply;
}

const uid=()=>`${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
const fmtTime=iso=>new Date(iso).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const fmtDate=iso=>new Date(iso).toLocaleDateString([],{month:"short",day:"numeric"});

let _actx=null;
function getACtx(){
  try{
    if(!_actx||_actx.state==="closed") _actx=new(window.AudioContext||window.webkitAudioContext)();
    if(_actx.state==="suspended") _actx.resume();
    return _actx;
  }catch(_){return null;}
}
function playSound(type="switch"){
  try{
    const ctx=getACtx();if(!ctx)return;
    const o=ctx.createOscillator();
    const g=ctx.createGain();
    o.connect(g);g.connect(ctx.destination);
    if(type==="switch"){
      o.frequency.setValueAtTime(440,ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(880,ctx.currentTime+0.08);
      o.frequency.exponentialRampToValueAtTime(660,ctx.currentTime+0.15);
      g.gain.setValueAtTime(0.3,ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.2);
      o.start(ctx.currentTime);o.stop(ctx.currentTime+0.2);
    } else if(type==="confirm"){
      o.type="sine";
      o.frequency.setValueAtTime(523,ctx.currentTime);
      o.frequency.setValueAtTime(659,ctx.currentTime+0.1);
      o.frequency.setValueAtTime(784,ctx.currentTime+0.2);
      g.gain.setValueAtTime(0.25,ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.35);
      o.start(ctx.currentTime);o.stop(ctx.currentTime+0.35);
    } else if(type==="send"){
      o.type="sine";
      o.frequency.setValueAtTime(800,ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(1200,ctx.currentTime+0.06);
      g.gain.setValueAtTime(0.15,ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.12);
      o.start(ctx.currentTime);o.stop(ctx.currentTime+0.12);
    }
  }catch(_){}
}

function GlobalCSS({T}){
  return(<style>{`
    *{box-sizing:border-box;margin:0;padding:0;}
    ::-webkit-scrollbar{width:2px;}
    ::-webkit-scrollbar-thumb{background:${T.border};border-radius:2px;}
    input,textarea{font-family:inherit;caret-color:${T.p};}
    input::placeholder,textarea::placeholder{color:${T.muted};}
    button{font-family:inherit;cursor:pointer;outline:none;border:none;}
    @keyframes blink{0%,60%,100%{opacity:.15;transform:scale(.55);}30%{opacity:1;transform:scale(1);}}
    @keyframes rise{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:translateY(0);}}
    @keyframes fadeUp{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}
    @keyframes neonFlow{0%{background-position:0% 50%;}50%{background-position:100% 50%;}100%{background-position:0% 50%;}}
    @keyframes pulseGlow{0%,100%{opacity:.45;}50%{opacity:1;}}
    @keyframes float3d{0%,100%{transform:translateY(0px) rotateX(2deg);}50%{transform:translateY(-8px) rotateX(-2deg);}}
    @keyframes orb1{0%,100%{transform:translate(0,0) scale(1);}33%{transform:translate(30px,-20px) scale(1.1);}66%{transform:translate(-20px,15px) scale(.95);}}
    @keyframes orb2{0%,100%{transform:translate(0,0) scale(1);}33%{transform:translate(-25px,20px) scale(1.08);}66%{transform:translate(20px,-10px) scale(.92);}}
    @keyframes shimmer{0%{left:-100%;}100%{left:200%;}}
    @keyframes typingDot{0%,80%,100%{transform:scale(.55);opacity:.3;}40%{transform:scale(1);opacity:1;}}
    @keyframes slideQ{from{opacity:0;transform:translateX(28px);}to{opacity:1;transform:translateX(0);}}
    @keyframes cardPop{from{opacity:0;transform:translateY(16px) scale(.97);}to{opacity:1;transform:translateY(0) scale(1);}}
    @keyframes gradShift{0%{background-position:0% 50%;}50%{background-position:100% 50%;}100%{background-position:0% 50%;}}
    .c-row{transition:all .2s;cursor:pointer;}
    .c-row:hover{transform:translateX(3px);border-color:${T.p}55!important;}
    .c-del:hover{color:#FF4444!important;}
    .tab-btn{transition:all .2s;}
    .send-btn{transition:all .2s;}
    .send-btn:active{transform:scale(.9);}
    .new-btn{transition:all .2s;}
    .new-btn:active{transform:scale(.96);}
    .theme-tile{transition:all .22s;}
    .theme-tile:hover{transform:scale(1.04);}
    .stab{transition:color .18s;}
    .skip-btn{transition:color .18s,opacity .18s;}
    .skip-btn:hover{color:#fff!important;opacity:1!important;}
    .check-row{transition:all .18s;}
    .check-row:hover{border-color:${T.p}66!important;}
    @keyframes flameRise{0%{transform:scaleY(1) translateY(0);opacity:.9;}100%{transform:scaleY(.1) translateY(-60px);opacity:0;}}
    @keyframes flameWaver{0%,100%{transform:skewX(-3deg) scaleX(1);}25%{transform:skewX(4deg) scaleX(.88);}50%{transform:skewX(-5deg) scaleX(.95);}75%{transform:skewX(3deg) scaleX(.9);}}
    @keyframes flamePulse{0%,100%{opacity:.7;transform:scaleY(1);}50%{opacity:1;transform:scaleY(1.08);}}
    @keyframes sparkle{0%{transform:translate(0,0) scale(1);opacity:1;}100%{transform:translate(var(--tx),var(--ty)) scale(0);opacity:0;}}
    @keyframes blazeGlow{0%,100%{text-shadow:0 0 20px #FF440077,0 0 40px #FF880044;}50%{text-shadow:0 0 30px #FF6600aa,0 0 60px #FFB02066,0 0 80px #FF440033;}}
    @keyframes wingFlap{0%,100%{transform:scaleX(1) rotate(0deg);}50%{transform:scaleX(1.06) rotate(1.5deg);}}
  `}</style>)
}

const TAGLINES=[
  ["I'm not any random person.","I'm the person you wanna become."],
  ["You signed the contract.","Now we build."],
  ["While you sleep,","I'm already working."],
  ["The goat doesn't announce itself.","It just IS."],
  ["Every struggle","led to this."],
  ["Your starting point","is just a coordinate."],
  ["They're counting on you to quit.","Don't give them that."],
];
function getDailyTagline(){
  const d=new Date();
  const idx=(d.getDay()*7+d.getDate())%TAGLINES.length;
  return TAGLINES[idx];
}

export default function App(){
  const[screen,setScreen]=useState("loading");
  const[ageVerified,setAgeVerified]=useState(false);
  const[tcAccepted,setTcAccepted]=useState(false);
  const[profile,setProfile]=useState(null);
  const[tab,setTab]=useState("chat");
  const[stab,setStab]=useState("general");
  const[convs,setConvs]=useState([]);
  const[activeId,setActiveId]=useState(null);
  const[input,setInput]=useState("");
  const[sending,setSending]=useState(false);
  const[themeId,setThemeId]=useState("gold");
  const[lang,setLang]=useState("en");
  const bottomRef=useRef(null);
  const taRef=useRef(null);
  const TH=THEMES[themeId]||THEMES.gold;
  const L=LANGS[lang]||LANGS.en;
  const T={...B,...TH,white:"#FFFFFF",neon:"#00FFE0",userBubble:TH.ub1,userBubble2:TH.ub2};

  useEffect(()=>{
    (async()=>{
      let prof=null,saved=[],st="gold",sl="en";
      try{const r=await window.storage.get(SK_P);if(r?.value)prof=JSON.parse(r.value);}catch(_){}
      try{const r=await window.storage.get(SK_C);if(r?.value)saved=JSON.parse(r.value);}catch(_){}
      try{const r=await window.storage.get(SK_TH);if(r?.value)st=r.value;}catch(_){}
      try{const r=await window.storage.get(SK_LG);if(r?.value)sl=r.value;}catch(_){}
      setConvs(saved);setProfile(prof);setThemeId(THEMES[st]?st:"gold");setLang(LANGS[sl]?sl:"en");
      setScreen(prof?"main":"gate");
    })();
  },[]);

  useEffect(()=>{if(screen==="main")window.storage.set(SK_C,JSON.stringify(convs)).catch(()=>{});},[convs,screen]);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:"smooth"});},[convs,activeId,sending]);
  useEffect(()=>{const ta=taRef.current;if(!ta)return;ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,120)+"px";},[input]);

  const saveTheme=async id=>{playSound('switch');setThemeId(id);try{await window.storage.set(SK_TH,id);}catch(_){}};
  const updateLang=async l=>{setLang(l);try{await window.storage.set(SK_LG,l);}catch(_){}};
  const activeConv=convs.find(c=>c.id===activeId)??null;

  const onGatePassed=()=>setScreen("onboarding");
  const onBoardDone=async answers=>{
    setProfile(answers);
    try{await window.storage.set(SK_P,JSON.stringify(answers));}catch(_){}
    setScreen("main");
  };
  const startConv=()=>{
    const c={id:uid(),title:"New Session",messages:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
    setConvs(p=>[c,...p]);setActiveId(c.id);setTab("chat");
  };
  const delConv=(id,e)=>{e?.stopPropagation();setConvs(p=>p.filter(c=>c.id!==id));if(activeId===id)setActiveId(null);};
  const send=async()=>{
    if(!input.trim()||sending||!activeId)return;
    const text=input.trim(),ts=new Date().toISOString();
    const history=convs.find(c=>c.id===activeId)?.messages??[];
    setInput("");
    setConvs(p=>p.map(c=>{
      if(c.id!==activeId)return c;
      const title=c.messages.length===0?(text.length>42?text.slice(0,42)+"…":text):c.title;
      return{...c,title,messages:[...c.messages,{role:"user",content:text,ts}],updatedAt:ts};
    }));
    setSending(true);
    try{
      const reply=await askBlaze(profile,[...history.filter(m=>!m.err).map(m=>({role:m.role,content:m.content})),{role:"user",content:text}],lang);
      const nowTs=new Date().toISOString();
      setConvs(p=>p.map(c=>c.id!==activeId?c:{...c,messages:[...c.messages,{role:"assistant",content:reply,ts:nowTs}],updatedAt:nowTs}));
    }catch(err){
      const nowTs=new Date().toISOString();
      setConvs(p=>p.map(c=>c.id!==activeId?c:{...c,messages:[...c.messages,{role:"assistant",content:`⚠️ ${err.message||"Try again."}`,err:true,ts:nowTs}]}));
    }
    setSending(false);
  };
  const onKey=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();playSound('send');send();}};

  return(
    <div style={{width:"100%",maxWidth:430,height:"100vh",maxHeight:900,margin:"0 auto",background:T.bg,display:"flex",flexDirection:"column",color:T.white,overflow:"hidden",fontFamily:"Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"}}>
      <GlobalCSS T={T}/>
      {screen==="loading"&&<LoadScreen T={T}/>}
      {screen==="gate"&&<GateScreen T={T} onPass={onGatePassed} ageVerified={ageVerified} setAgeVerified={setAgeVerified} tcAccepted={tcAccepted} setTcAccepted={setTcAccepted}/>}
      {screen==="onboarding"&&<Onboarding onDone={onBoardDone} T={T} L={L}/>}
      {screen==="main"&&<>
        <AppHeader tab={tab} conv={activeConv} onBack={()=>setActiveId(null)} T={T}/>
        <div style={{flex:1,overflow:"hidden",display:"flex",flexDirection:"column"}}>
          {tab==="chat"&&(activeId&&activeConv
            ?<ChatPane conv={activeConv} input={input} setInput={setInput} sending={sending} onSend={send} onKey={onKey} bottomRef={bottomRef} taRef={taRef} T={T} L={L}/>
            :<HomePane convs={convs} onNew={startConv} onSelect={id=>{setActiveId(id);setTab("chat");}} onDelete={delConv} profile={profile} T={T} L={L}/>
          )}
          {tab==="pro"&&<ProPane T={T}/>}
          {tab==="settings"&&<SettingsPane convs={convs} setConvs={setConvs} setActiveId={setActiveId} profile={profile} setProfile={setProfile} setScreen={setScreen} T={T} themeId={themeId} onTheme={saveTheme} lang={lang} updateLang={updateLang} stab={stab} setStab={setStab}/>}
        </div>
        <BottomNav tab={tab} setTab={setTab} T={T} L={L}/>
      </>}
    </div>
  );
}

function LoadScreen({T}){
  return(
    <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",background:T.bg,position:"relative",overflow:"hidden"}}>
      {/* 3D orbs */}
      <div style={{position:"absolute",width:280,height:280,borderRadius:"50%",background:`radial-gradient(circle,${T.p}33 0%,transparent 65%)`,top:"10%",left:"-10%",animation:"orb1 8s ease-in-out infinite",pointerEvents:"none"}}/>
      <div style={{position:"absolute",width:220,height:220,borderRadius:"50%",background:`radial-gradient(circle,${T.blue}22 0%,transparent 65%)`,bottom:"5%",right:"-8%",animation:"orb2 6s ease-in-out infinite",pointerEvents:"none"}}/>
      {/* Grid */}
      <div style={{position:"absolute",inset:0,backgroundImage:`linear-gradient(${T.border}44 1px,transparent 1px),linear-gradient(90deg,${T.border}44 1px,transparent 1px)`,backgroundSize:"40px 40px",opacity:.3,pointerEvents:"none"}}/>
      <div style={{textAlign:"center",position:"relative",zIndex:1}}>
        <div style={{fontSize:11,letterSpacing:"0.35em",color:T.p,marginBottom:10,textTransform:"uppercase",opacity:.7}}>AURA</div>
        <div style={{fontWeight:900,fontSize:46,letterSpacing:"0.1em",lineHeight:1,marginBottom:4,color:"#FFFFFF",textShadow:"0 0 20px #FF440077,0 0 40px #FF660044",animation:"blazeGlow 1.5s ease-in-out infinite"}}>BLAZE</div>
        <div style={{fontSize:9,color:"rgba(255,176,32,.7)",letterSpacing:"0.25em",marginBottom:24,textTransform:"uppercase"}}>BY AURA</div>
        <div style={{display:"flex",gap:7,justifyContent:"center"}}>
          {[0,1,2].map(i=><div key={i} style={{width:8,height:8,borderRadius:"50%",background:T.p,boxShadow:`0 0 12px ${T.p}`,animation:`blink 1.3s ease-in-out ${i*0.22}s infinite`}}/>)}
        </div>
      </div>
    </div>
  );
}

/* ══ AGE + T&C GATE ══ */
function GateScreen({T,onPass,ageVerified,setAgeVerified,tcAccepted,setTcAccepted}){
  const canPass=ageVerified&&tcAccepted;
  return(
    <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"32px 28px",background:`radial-gradient(ellipse at 50% 0%,#0D0025,${T.bg} 65%)`}}>
      <div style={{animation:"rise .5s ease",width:"100%",maxWidth:360}}>
        {/* 3D Hero — no silhouette */}
        <div style={{textAlign:"center",marginBottom:32,position:"relative"}}>
          {/* Ambient orb */}
          <div style={{position:"absolute",width:200,height:200,borderRadius:"50%",background:`radial-gradient(circle,${T.p}28 0%,transparent 68%)`,top:"50%",left:"50%",transform:"translate(-50%,-60%)",pointerEvents:"none",animation:"pulseGlow 3s ease-in-out infinite"}}/>
          <div style={{position:"relative",zIndex:1}}>
            <div style={{fontSize:9,letterSpacing:"0.3em",color:T.p,marginBottom:8,textTransform:"uppercase"}}>AURA</div>
            <BlazeFlameHero T={T} size="md"/>
            <div style={{fontSize:13,color:"rgba(255,255,255,.7)",lineHeight:1.7,marginTop:6}}>I'm the person you wanna become.</div>
          </div>
        </div>

        {/* Age checkbox */}
        <div onClick={()=>setAgeVerified(v=>!v)} style={{display:"flex",alignItems:"center",gap:14,marginBottom:16,cursor:"pointer",padding:"14px 16px",background:T.card,border:`1px solid ${ageVerified?T.gold:T.border}`,borderRadius:14,transition:"border-color .2s"}}>
          <div className="check-box" style={{width:22,height:22,borderRadius:6,border:`2px solid ${ageVerified?T.gold:T.muted}`,background:ageVerified?T.gold:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>
            {ageVerified&&<span style={{color:"#000",fontSize:14,fontWeight:900}}>✓</span>}
          </div>
          <div>
            <div style={{fontWeight:700,fontSize:14}}>I am 18 or older</div>
            <div style={{fontSize:11,color:T.dim,marginTop:2}}>This app is for adults only</div>
          </div>
        </div>

        {/* T&C checkbox */}
        <div onClick={()=>setTcAccepted(v=>!v)} style={{display:"flex",alignItems:"center",gap:14,marginBottom:28,cursor:"pointer",padding:"14px 16px",background:T.card,border:`1px solid ${tcAccepted?T.gold:T.border}`,borderRadius:14,transition:"border-color .2s"}}>
          <div className="check-box" style={{width:22,height:22,borderRadius:6,border:`2px solid ${tcAccepted?T.gold:T.muted}`,background:tcAccepted?T.gold:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>
            {tcAccepted&&<span style={{color:"#000",fontSize:14,fontWeight:900}}>✓</span>}
          </div>
          <div>
            <div style={{fontWeight:700,fontSize:14}}>I accept the Terms & Conditions</div>
            <div style={{fontSize:11,color:T.dim,marginTop:2}}>By using BLAZE you agree to our T&C. BLAZE is an AI, not a human or a licensed professional. Coaching content is for motivation only, not medical, legal, financial or mental-health advice.</div>
          </div>
        </div>

        <button onClick={()=>{if(canPass)onPass();}} style={{
          width:"100%",padding:"16px",borderRadius:14,border:"none",
          color:canPass?"#000":T.muted,fontWeight:800,fontSize:15,letterSpacing:"0.12em",
          background:canPass?"linear-gradient(135deg,#FF4400,#FF8800,#FFB020)":T.surface,
          boxShadow:canPass?"0 4px 28px #FF660066":"none",
          transition:"all .25s",marginBottom:12,
        }}>{canPass?"LET'S GO →":"CHECK BOTH BOXES TO CONTINUE"}</button>

        {canPass&&<>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <div style={{flex:1,height:1,background:T.border}}/>
            <div style={{fontSize:10,color:T.muted,letterSpacing:"0.1em"}}>OR</div>
            <div style={{flex:1,height:1,background:T.border}}/>
          </div>
          <button onClick={()=>{
            alert("Google Sign-In: Add your Firebase config to enable this.\nSet CLIENT_ID in the code to your Google OAuth Client ID.");
          }} style={{
            width:"100%",padding:"14px 16px",borderRadius:14,
            background:"#FFFFFF",border:"1px solid #E0E0E0",
            display:"flex",alignItems:"center",justifyContent:"center",gap:12,
            color:"#1a1a1a",fontWeight:600,fontSize:14,transition:"all .18s",
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>
        </>}
      </div>
    </div>
  );
}

/* ══ ONBOARDING ══ */
function Onboarding({onDone,T,L}){
  const[step,setStep]=useState(-1);
  const[answers,setAnswers]=useState({});
  const[val,setVal]=useState("");
  const[leaving,setLeaving]=useState(false);
  const[married,setMarried]=useState(false);
  const inputRef=useRef(null);

  useEffect(()=>{if(step>=0)setTimeout(()=>inputRef.current?.focus(),280);},[step]);

  const skipStep=()=>{
    const updated={...answers,[QS[step].k]:"skipped"};
    setAnswers(updated);setVal("");
    if(step<QS.length-1){setLeaving(true);setTimeout(()=>{setStep(s=>s+1);setLeaving(false);},200);}
    else onDone({...updated,married:married?"yes":"no"});
  };

  const next=()=>{
    if(step===-1){setStep(0);return;}
    if(!val.trim()&&!married)return;
    const updated={...answers,[QS[step].k]:val.trim()||"skipped"};
    setAnswers(updated);setVal("");
    if(step<QS.length-1){setLeaving(true);setTimeout(()=>{setStep(s=>s+1);setLeaving(false);},200);}
    else onDone({...updated,married:married?"yes":"no"});
  };

  const back=()=>{
    if(step<=0)return;
    setLeaving(true);
    setTimeout(()=>{const p=step-1;setStep(p);const prev=answers[QS[p].k];setVal(prev==="skipped"?"":prev||"");setLeaving(false);},200);
  };

  const isMarriageQ=step>=0&&QS[step]?.marriageQ;
  const showInput=!(isMarriageQ&&married);
  const canNext=isMarriageQ?(married||val.trim().length>0):val.trim().length>0;

  return(
    <div style={{flex:1,display:"flex",flexDirection:"column",background:`radial-gradient(ellipse at 50% 0%,#0D0025,${T.bg} 65%)`,position:"relative",overflow:"hidden"}}>
      <div style={{position:"absolute",width:300,height:300,borderRadius:"50%",background:`radial-gradient(circle,${T.red}14,transparent 65%)`,top:"5%",left:"50%",transform:"translateX(-50%)",pointerEvents:"none",animation:"pulseGlow 4s ease-in-out infinite"}}/>

      {step>=0&&(
        <div style={{height:2,background:T.border,flexShrink:0}}>
          <div style={{height:"100%",width:`${((step+1)/QS.length)*100}%`,background:`linear-gradient(90deg,${T.red},${T.gold},${T.blue})`,transition:"width .4s cubic-bezier(.4,0,.2,1)"}}/>
        </div>
      )}

      {/* Skip button top right */}
      {step>=0&&(
        <div style={{position:"absolute",top:step>=0?14:14,right:16,zIndex:10}}>
          <button className="skip-btn" onClick={skipStep} style={{background:"none",border:"none",color:T.muted,fontSize:12,letterSpacing:"0.08em",padding:"6px 10px",transition:"color .18s"}}>
            {L.skip} →
          </button>
        </div>
      )}

      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"24px 28px"}}>
        {step===-1?(
          <div style={{textAlign:"center",animation:"rise .5s ease"}}>
            <BlazeFlameHero T={T} size="md"/>
            <div style={{color:T.gray,fontSize:13,lineHeight:1.9,marginTop:8,marginBottom:6}}>
              I'm not any random person.<br/>
              I'm your mentor. I'm your idol.<br/>
              <span style={{color:T.dim}}>I'm the person you wanna become.</span>
            </div>
            <div style={{color:T.dim,fontSize:10,marginBottom:28,letterSpacing:"0.1em"}}>7 QUESTIONS — YOU CAN SKIP ANY</div>
            <button onClick={()=>setStep(0)} className="new-btn" style={{background:`linear-gradient(135deg,${T.red},#990000)`,border:"none",borderRadius:16,color:T.white,padding:"15px 48px",fontWeight:800,fontSize:15,letterSpacing:"0.14em",boxShadow:`0 0 32px ${T.red}55`,marginBottom:12}}>I'M READY →</button>
            <br/>
            <button onClick={()=>onDone({married:"no"})} style={{background:"none",border:"none",color:T.muted,fontSize:12,letterSpacing:"0.06em",marginTop:4}}>Skip all questions →</button>
          </div>
        ):(
          <div key={step} style={{width:"100%",maxWidth:360,opacity:leaving?0:1,transform:leaving?"translateX(20px)":"translateX(0)",transition:"opacity .18s,transform .18s",paddingTop:28}}>
            <div style={{display:"flex",gap:5,marginBottom:24,justifyContent:"center"}}>
              {QS.map((_,i)=><div key={i} style={{height:4,borderRadius:2,width:i===step?24:4,background:i<step?T.gold:i===step?`linear-gradient(90deg,${T.red},${T.gold})`:T.muted,transition:"width .3s,background .3s"}}/>)}
            </div>
            <div style={{textAlign:"center",marginBottom:22}}>
              <div style={{fontSize:34,marginBottom:10}}>{QS[step].e}</div>
              <div style={{fontSize:10,letterSpacing:"0.2em",color:T.dim,marginBottom:10,textTransform:"uppercase"}}>Question {step+1} of {QS.length}</div>
              <div style={{fontWeight:800,fontSize:17,lineHeight:1.4}}>{QS[step].q}</div>
            </div>

            {/* Already married option for marriage questions */}
            {isMarriageQ&&(
              <div onClick={()=>setMarried(v=>!v)} style={{display:"flex",alignItems:"center",gap:12,marginBottom:12,cursor:"pointer",padding:"12px 14px",background:married?`${T.gold}18`:T.surface,border:`1px solid ${married?T.gold:T.border}`,borderRadius:12,transition:"all .2s"}}>
                <div style={{width:20,height:20,borderRadius:5,border:`2px solid ${married?T.gold:T.muted}`,background:married?T.gold:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s"}}>
                  {married&&<span style={{color:"#000",fontSize:12,fontWeight:900}}>✓</span>}
                </div>
                <span style={{fontSize:13,color:married?T.gold:T.gray,fontWeight:married?700:400}}>I'm already married 💍</span>
              </div>
            )}

            {showInput&&(
              <input ref={inputRef} value={val} onChange={e=>setVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")next();}} placeholder={QS[step].ph}
                style={{width:"100%",padding:"15px 18px",background:T.surface,border:`1px solid ${T.border}`,borderRadius:14,color:T.white,fontSize:15,outline:"none",marginBottom:14,transition:"border-color .2s,box-shadow .2s"}}
                onFocus={e=>{e.target.style.borderColor=`${T.gold}88`;e.target.style.boxShadow=`0 0 0 3px ${T.gold}18`;}}
                onBlur={e=>{e.target.style.borderColor=T.border;e.target.style.boxShadow="none";}}/>
            )}

            {!showInput&&<div style={{height:14}}/>}

            <button onClick={next} disabled={!canNext} style={{width:"100%",padding:"15px",borderRadius:14,border:"none",color:T.white,fontWeight:800,fontSize:14,letterSpacing:"0.1em",background:canNext?`linear-gradient(135deg,${T.red},#990000)`:T.surface,boxShadow:canNext?`0 0 22px ${T.red}44`:"none",transition:"all .2s",marginBottom:8}}>
              {step===QS.length-1?L.build:L.next}
            </button>
            {step>0&&<button onClick={back} style={{width:"100%",padding:"10px",background:"none",border:"none",color:T.muted,fontSize:12,letterSpacing:"0.06em"}}>← back</button>}
          </div>
        )}
      </div>
    </div>
  );
}


function AppHeader({tab,conv,onBack,T}){
  const inConv=tab==="chat"&&conv;
  return(
    <div style={{background:T.bg,borderBottom:`1px solid ${T.border}`,padding:"13px 18px",minHeight:58,display:"flex",alignItems:"center",gap:12,flexShrink:0,position:"relative",overflow:"hidden"}}>
      {/* Shimmer line */}
      <div style={{position:"absolute",top:0,left:0,right:0,height:1,background:`linear-gradient(90deg,transparent,${T.p},transparent)`,opacity:.6}}/>
      {/* 3D depth glow */}
      <div style={{position:"absolute",right:0,top:0,bottom:0,width:120,background:`linear-gradient(270deg,${T.p}08,transparent)`,pointerEvents:"none"}}/>
      {inConv&&<button onClick={onBack} style={{background:"none",border:"none",color:T.p,fontSize:26,lineHeight:1,flexShrink:0,padding:"0 4px 0 0"}}>‹</button>}
      <div style={{flex:1,minWidth:0}}>
        {inConv?(
          <><div style={{fontSize:8,color:T.muted,letterSpacing:"0.28em",textTransform:"uppercase",marginBottom:2}}>SESSION</div>
          <div style={{fontWeight:700,fontSize:14,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{conv.title}</div></>
        ):(
          <><div style={{fontWeight:900,fontSize:20,letterSpacing:"0.12em",background:`linear-gradient(135deg,${T.p},${T.white} 60%,${T.p})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",display:"inline-block"}}>BLAZE</div>
          <div style={{fontSize:8,color:T.muted,letterSpacing:"0.22em",textTransform:"uppercase",marginTop:1}}>by Aura</div></>
        )}
      </div>
      <div style={{width:8,height:8,borderRadius:"50%",flexShrink:0,background:T.p,boxShadow:`0 0 12px ${T.p}`,animation:"pulseGlow 2s ease-in-out infinite"}}/>
    </div>
  );
}

function BlazeFlameHero({T, size="lg"}) {
  const isLg = size==="lg";
  const W = isLg ? 340 : 270;
  const H = isLg ? 200 : 160;
  const mid = W / 2;

  return (
    <div style={{position:"relative", display:"inline-block", width:W, height:H+60}}>

      {/* ══ SVG FLAMES ══ */}
      <svg width={W} height={H+60} viewBox={`0 0 ${W} ${H+60}`}
        style={{position:"absolute",top:0,left:0,overflow:"visible",zIndex:0,pointerEvents:"none"}}>
        <defs>
          <radialGradient id="gbase" cx="50%" cy="100%" r="80%">
            <stop offset="0%" stopColor="#fff" stopOpacity=".9"/>
            <stop offset="20%" stopColor="#FFE000"/>
            <stop offset="50%" stopColor="#FF5500"/>
            <stop offset="100%" stopColor="#AA0000" stopOpacity="0"/>
          </radialGradient>
          <filter id="fblur2"><feGaussianBlur stdDeviation="4"/></filter>
          <filter id="fblur1"><feGaussianBlur stdDeviation="2"/></filter>
          <filter id="fglow2">
            <feGaussianBlur stdDeviation="5" result="b"/>
            <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>

        {/* ── BASE GROUND FIRE ── */}
        <ellipse cx={mid} cy={H+50} rx={isLg?110:88} ry={isLg?26:20} fill="url(#gbase)" filter="url(#fblur2)" opacity=".85">
          <animate attributeName="rx" values={`${isLg?110:88};${isLg?126:102};${isLg?110:88}`} dur="1.1s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values=".85;1;.85" dur="1.1s" repeatCount="indefinite"/>
        </ellipse>

        {/* ── LEFT WING MAIN ARCH ── big orange sweep from centre-left to upper-left */}
        <path stroke="#FF3300" strokeWidth="28" fill="none" strokeLinecap="round" filter="url(#fblur2)" opacity=".65">
          <animate attributeName="d" dur="1.8s" repeatCount="indefinite"
            values={`M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120};
                     M${mid-20} ${H+40} Q${mid-96} ${H-28} ${mid-155} ${H-128};
                     M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120}`}/>
        </path>
        <path stroke="#FF7700" strokeWidth="14" fill="none" strokeLinecap="round" opacity=".85">
          <animate attributeName="d" dur="1.8s" repeatCount="indefinite"
            values={`M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120};
                     M${mid-20} ${H+40} Q${mid-96} ${H-28} ${mid-155} ${H-128};
                     M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120}`}/>
        </path>
        <path stroke="#FFD000" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".9">
          <animate attributeName="d" dur="1.8s" repeatCount="indefinite"
            values={`M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120};
                     M${mid-20} ${H+40} Q${mid-96} ${H-28} ${mid-155} ${H-128};
                     M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120}`}/>
        </path>
        <path stroke="#FFFFFF" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity=".7">
          <animate attributeName="d" dur="1.8s" repeatCount="indefinite"
            values={`M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120};
                     M${mid-20} ${H+40} Q${mid-96} ${H-28} ${mid-155} ${H-128};
                     M${mid-20} ${H+40} Q${mid-90} ${H-20} ${mid-160} ${H-120}`}/>
        </path>

        {/* LEFT WING SECONDARY */}
        <path stroke="#FF5500" strokeWidth="18" fill="none" strokeLinecap="round" filter="url(#fblur1)" opacity=".6">
          <animate attributeName="d" dur="1.5s" begin="0.25s" repeatCount="indefinite"
            values={`M${mid-28} ${H+42} Q${mid-70} ${H-10} ${mid-118} ${H-100};
                     M${mid-28} ${H+42} Q${mid-75} ${H-16} ${mid-113} ${H-108};
                     M${mid-28} ${H+42} Q${mid-70} ${H-10} ${mid-118} ${H-100}`}/>
        </path>
        <path stroke="#FFB020" strokeWidth="7" fill="none" strokeLinecap="round" opacity=".75">
          <animate attributeName="d" dur="1.5s" begin="0.25s" repeatCount="indefinite"
            values={`M${mid-28} ${H+42} Q${mid-70} ${H-10} ${mid-118} ${H-100};
                     M${mid-28} ${H+42} Q${mid-75} ${H-16} ${mid-113} ${H-108};
                     M${mid-28} ${H+42} Q${mid-70} ${H-10} ${mid-118} ${H-100}`}/>
        </path>

        {/* LEFT TIP FEATHER */}
        <path stroke="#FF2200" strokeWidth="12" fill="none" strokeLinecap="round" filter="url(#fblur1)" opacity=".5">
          <animate attributeName="d" dur="1.3s" begin="0.4s" repeatCount="indefinite"
            values={`M${mid-35} ${H+44} Q${mid-58} ${H+5} ${mid-82} ${H-60};
                     M${mid-35} ${H+44} Q${mid-62} ${H+0} ${mid-78} ${H-66};
                     M${mid-35} ${H+44} Q${mid-58} ${H+5} ${mid-82} ${H-60}`}/>
        </path>
        <path stroke="#FFCC00" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".65">
          <animate attributeName="d" dur="1.3s" begin="0.4s" repeatCount="indefinite"
            values={`M${mid-35} ${H+44} Q${mid-58} ${H+5} ${mid-82} ${H-60};
                     M${mid-35} ${H+44} Q${mid-62} ${H+0} ${mid-78} ${H-66};
                     M${mid-35} ${H+44} Q${mid-58} ${H+5} ${mid-82} ${H-60}`}/>
        </path>

        {/* ── RIGHT WING MAIN ARCH ── */}
        <path stroke="#FF3300" strokeWidth="28" fill="none" strokeLinecap="round" filter="url(#fblur2)" opacity=".65">
          <animate attributeName="d" dur="1.8s" begin="0.15s" repeatCount="indefinite"
            values={`M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120};
                     M${mid+20} ${H+40} Q${mid+96} ${H-28} ${mid+155} ${H-128};
                     M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120}`}/>
        </path>
        <path stroke="#FF7700" strokeWidth="14" fill="none" strokeLinecap="round" opacity=".85">
          <animate attributeName="d" dur="1.8s" begin="0.15s" repeatCount="indefinite"
            values={`M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120};
                     M${mid+20} ${H+40} Q${mid+96} ${H-28} ${mid+155} ${H-128};
                     M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120}`}/>
        </path>
        <path stroke="#FFD000" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".9">
          <animate attributeName="d" dur="1.8s" begin="0.15s" repeatCount="indefinite"
            values={`M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120};
                     M${mid+20} ${H+40} Q${mid+96} ${H-28} ${mid+155} ${H-128};
                     M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120}`}/>
        </path>
        <path stroke="#FFFFFF" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity=".7">
          <animate attributeName="d" dur="1.8s" begin="0.15s" repeatCount="indefinite"
            values={`M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120};
                     M${mid+20} ${H+40} Q${mid+96} ${H-28} ${mid+155} ${H-128};
                     M${mid+20} ${H+40} Q${mid+90} ${H-20} ${mid+160} ${H-120}`}/>
        </path>

        {/* RIGHT WING SECONDARY */}
        <path stroke="#FF5500" strokeWidth="18" fill="none" strokeLinecap="round" filter="url(#fblur1)" opacity=".6">
          <animate attributeName="d" dur="1.5s" begin="0.4s" repeatCount="indefinite"
            values={`M${mid+28} ${H+42} Q${mid+70} ${H-10} ${mid+118} ${H-100};
                     M${mid+28} ${H+42} Q${mid+75} ${H-16} ${mid+113} ${H-108};
                     M${mid+28} ${H+42} Q${mid+70} ${H-10} ${mid+118} ${H-100}`}/>
        </path>
        <path stroke="#FFB020" strokeWidth="7" fill="none" strokeLinecap="round" opacity=".75">
          <animate attributeName="d" dur="1.5s" begin="0.4s" repeatCount="indefinite"
            values={`M${mid+28} ${H+42} Q${mid+70} ${H-10} ${mid+118} ${H-100};
                     M${mid+28} ${H+42} Q${mid+75} ${H-16} ${mid+113} ${H-108};
                     M${mid+28} ${H+42} Q${mid+70} ${H-10} ${mid+118} ${H-100}`}/>
        </path>

        {/* RIGHT TIP FEATHER */}
        <path stroke="#FF2200" strokeWidth="12" fill="none" strokeLinecap="round" filter="url(#fblur1)" opacity=".5">
          <animate attributeName="d" dur="1.3s" begin="0.6s" repeatCount="indefinite"
            values={`M${mid+35} ${H+44} Q${mid+58} ${H+5} ${mid+82} ${H-60};
                     M${mid+35} ${H+44} Q${mid+62} ${H+0} ${mid+78} ${H-66};
                     M${mid+35} ${H+44} Q${mid+58} ${H+5} ${mid+82} ${H-60}`}/>
        </path>
        <path stroke="#FFCC00" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".65">
          <animate attributeName="d" dur="1.3s" begin="0.6s" repeatCount="indefinite"
            values={`M${mid+35} ${H+44} Q${mid+58} ${H+5} ${mid+82} ${H-60};
                     M${mid+35} ${H+44} Q${mid+62} ${H+0} ${mid+78} ${H-66};
                     M${mid+35} ${H+44} Q${mid+58} ${H+5} ${mid+82} ${H-60}`}/>
        </path>

        {/* ── CENTRAL RISING FLAMES (5 tongues) ── */}
        {[mid-48,mid-24,mid,mid+24,mid+48].map((x,i)=>(
          <g key={i}>
            <ellipse cx={x} cy={H+36} rx={10-i%3} ry={isLg?52+i*7:40+i*5}
              fill={["#FF4400","#FF6600","#FFB020","#FF6600","#FF4400"][i]}
              opacity=".82" filter="url(#fblur1)">
              <animate attributeName="ry"
                values={`${isLg?52+i*7:40+i*5};${isLg?66+i*7:52+i*5};${isLg?52+i*7:40+i*5}`}
                dur={`${0.6+i*0.14}s`} repeatCount="indefinite"/>
              <animate attributeName="opacity" values=".82;1;.82" dur={`${0.6+i*0.14}s`} repeatCount="indefinite"/>
            </ellipse>
            <ellipse cx={x} cy={H+36} rx={5} ry={isLg?30+i*4:22+i*3} fill="#FFEE00" opacity=".9">
              <animate attributeName="ry"
                values={`${isLg?30+i*4:22+i*3};${isLg?40+i*4:30+i*3};${isLg?30+i*4:22+i*3}`}
                dur={`${0.5+i*0.12}s`} begin={`${i*0.07}s`} repeatCount="indefinite"/>
            </ellipse>
            <ellipse cx={x} cy={H+36} rx={2} ry={isLg?14+i*2:10+i*2} fill="#FFFFFF" opacity=".75">
              <animate attributeName="ry"
                values={`${isLg?14+i*2:10+i*2};${isLg?20+i*2:15+i*2};${isLg?14+i*2:10+i*2}`}
                dur={`${0.45+i*0.1}s`} begin={`${i*0.05}s`} repeatCount="indefinite"/>
            </ellipse>
          </g>
        ))}

        {/* ── SPARKS ── */}
        {[{x:mid-64,dy:-90},{x:mid-40,dy:-110},{x:mid-14,dy:-100},{x:mid+14,dy:-105},{x:mid+40,dy:-108},{x:mid+64,dy:-88},{x:mid-95,dy:-70},{x:mid+95,dy:-66}].map((s,i)=>(
          <g key={i}>
            <circle cx={s.x} cy={H+30} r={i%2===0?3.5:2.5}
              fill={["#FFFFFF","#FFD700","#FF8800","#FFE000","#FF4400","#FFFFFF","#FFD700","#FF8800"][i]}
              opacity="0">
              <animate attributeName="cy" values={`${H+30};${H+30+s.dy}`}
                dur={`${0.85+i*0.14}s`} begin={`${i*0.13}s`} repeatCount="indefinite"/>
              <animate attributeName="opacity" values="0;1;0"
                dur={`${0.85+i*0.14}s`} begin={`${i*0.13}s`} repeatCount="indefinite"/>
              <animate attributeName="r" values={`${i%2===0?3.5:2.5};1.5;0`}
                dur={`${0.85+i*0.14}s`} begin={`${i*0.13}s`} repeatCount="indefinite"/>
            </circle>
          </g>
        ))}
      </svg>

      {/* ══ BLAZE TEXT on top ══ */}
      <div style={{
        position:"absolute",
        bottom: isLg?90:72,
        left:0,right:0,
        textAlign:"center",
        zIndex:2,
      }}>
        <div style={{
          fontWeight:900,
          fontSize: isLg?72:56,
          letterSpacing:"0.06em",
          color:"#FFFFFF",
          fontFamily:"Impact,'Arial Black',sans-serif",
          textShadow:"0 0 12px #FF440088, 0 0 28px #FF660055, 0 0 55px #FF220033",
          animation:"blazeGlow 1.4s ease-in-out infinite",
          lineHeight:1,
          userSelect:"none",
        }}>BLAZE</div>
        <div style={{
          fontSize:8,
          letterSpacing:"0.28em",
          color:"rgba(255,176,32,.6)",
          textTransform:"uppercase",
          marginTop:5,
        }}>BY AURA</div>
      </div>
    </div>
  );
}


function HomePane({convs,onNew,onSelect,onDelete,profile,T,L}){
  const sorted=[...convs].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));
  return(
    <div style={{flex:1,overflowY:"auto",overflowX:"hidden"}}>
      {/* BLAZE HERO */}
      <div style={{position:"relative",overflow:"hidden",padding:"20px 20px 24px",background:`linear-gradient(180deg,#080008,${T.bg} 70%)`,borderBottom:`1px solid ${T.border}`}}>
        {/* Subtle grid */}
        <div style={{position:"absolute",inset:0,backgroundImage:`linear-gradient(${T.border}33 1px,transparent 1px),linear-gradient(90deg,${T.border}33 1px,transparent 1px)`,backgroundSize:"36px 36px",opacity:.2,pointerEvents:"none"}}/>
        <div style={{position:"relative",zIndex:1,textAlign:"center"}}>
          {/* Animated BLAZE with flames */}
          <BlazeFlameHero T={T} size="lg"/>

          {/* Rotating daily tagline */}
          <div style={{marginTop:8,marginBottom:6}}>
            {getDailyTagline().map((line,i)=>(
              <div key={i} style={{fontSize:i===0?12:13,color:i===0?T.muted:T.gray,fontWeight:i===1?600:400,letterSpacing:"0.04em",lineHeight:1.6}}>{line}</div>
            ))}
          </div>

          {/* Stats */}
          {convs.length>0&&(
            <div style={{display:"flex",gap:8,justifyContent:"center",marginBottom:16,marginTop:12}}>
              {[{v:convs.length,l:"Sessions"},{v:convs.reduce((a,c)=>a+c.messages.length,0),l:"Messages"}].map(({v,l})=>(
                <div key={l} style={{padding:"8px 16px",background:T.card,border:`1px solid ${T.border}`,borderRadius:12,boxShadow:"0 4px 12px #00000044"}}>
                  <div style={{fontWeight:800,fontSize:18,color:"#FF6600"}}>{v}</div>
                  <div style={{fontSize:8,color:T.muted,letterSpacing:"0.12em",textTransform:"uppercase"}}>{l}</div>
                </div>
              ))}
            </div>
          )}

          <button onClick={onNew} className="new-btn" style={{
            marginTop:convs.length>0?0:14,
            background:"linear-gradient(135deg,#FF4400,#FF8800,#FFB020)",
            border:"none",borderRadius:16,color:"#000",
            fontWeight:900,fontSize:13,letterSpacing:"0.14em",
            padding:"14px 40px",
            boxShadow:"0 4px 28px #FF660066,0 0 0 1px #FF880033",
          }}>{L.newSession}</button>
        </div>
      </div>

      {/* Sessions list */}
      <div style={{padding:"16px 16px 8px"}}>
        {sorted.length===0?(
          <div style={{textAlign:"center",padding:"44px 20px"}}>
            <div style={{fontSize:40,marginBottom:12,opacity:.25}}>💬</div>
            <div style={{fontSize:14,color:T.muted,lineHeight:1.8}}>{L.noSessions}<br/><span style={{color:T.dim,fontSize:12}}>{L.startOne}</span></div>
          </div>
        ):(
          <>
            <div style={{fontSize:9,color:T.muted,letterSpacing:"0.24em",textTransform:"uppercase",marginBottom:12}}>{L.pastSessions}</div>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {sorted.map((c,i)=>(
                <div key={c.id} className="c-row" onClick={()=>onSelect(c.id)} style={{
                  background:`linear-gradient(135deg,${T.card},${T.surface})`,
                  border:`1px solid ${T.border}`,
                  borderRadius:16,padding:"14px 16px",
                  display:"flex",alignItems:"center",gap:12,
                  animation:`cardPop .25s ease ${Math.min(i,4)*.06}s both`,
                  position:"relative",overflow:"hidden",
                  boxShadow:`0 4px 20px #00000033`,
                }}>
                  {/* Top shimmer bar */}
                  <div style={{position:"absolute",top:0,left:0,right:0,height:1,background:`linear-gradient(90deg,transparent,${T.p}55,transparent)`}}/>
                  {/* Left accent */}
                  <div style={{width:3,height:44,borderRadius:2,flexShrink:0,background:`linear-gradient(180deg,${T.p},${T.blue})`,boxShadow:`0 0 8px ${T.p}66`}}/>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontWeight:700,fontSize:14,marginBottom:4,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.title}</div>
                    <div style={{color:T.muted,fontSize:10,letterSpacing:"0.04em"}}>{c.messages.length} msg · {fmtDate(c.updatedAt)}</div>
                    {c.messages.length>0&&<div style={{fontSize:11,color:T.dim,marginTop:4,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",lineHeight:1.4}}>{c.messages[c.messages.length-1].content.slice(0,52)}…</div>}
                  </div>
                  <button className="c-del" onClick={e=>onDelete(c.id,e)} style={{background:"none",border:"none",color:T.muted,fontSize:16,padding:"4px 8px",flexShrink:0,transition:"color .18s"}}>✕</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ChatPane({conv,input,setInput,sending,onSend,onKey,bottomRef,taRef,T,L}){
  const canSend=input.trim().length>0&&!sending;
  return(
    <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
      <div style={{flex:1,overflowY:"auto",padding:"12px 14px 6px"}}>
        {conv.messages.length===0&&!sending&&(
          <div style={{textAlign:"center",padding:"32px 24px",animation:"rise .35s ease"}}>
            <div style={{fontSize:30,marginBottom:10}}>🔥</div>
            <div style={{fontWeight:800,fontSize:16,marginBottom:10,letterSpacing:"0.04em"}}>{L.mentorIn}</div>
            <div style={{color:T.gray,fontSize:13,lineHeight:1.85,whiteSpace:"pre-line"}}>{L.mentorSub}<br/><span style={{color:T.muted}}>It doesn't matter where you're starting from.</span></div>
          </div>
        )}
        {conv.messages.map((m,i)=><Bubble key={i} msg={m} T={T}/>)}
        {sending&&<TypingDots T={T}/>}
        <div ref={bottomRef} style={{height:4}}/>
      </div>
      <div style={{padding:"10px 12px 14px",borderTop:`1px solid ${T.border}`,background:T.deep,display:"flex",gap:10,alignItems:"flex-end",flexShrink:0}}>
        <textarea ref={taRef} value={input} onChange={e=>setInput(e.target.value)} onKeyDown={onKey} placeholder={L.inputPh} rows={1}
          style={{flex:1,background:T.surface,border:`1px solid ${T.border}`,borderRadius:14,color:T.white,padding:"11px 14px",fontSize:14,resize:"none",outline:"none",lineHeight:1.55,overflowY:"auto",maxHeight:120,transition:"border-color .2s,box-shadow .2s",fontFamily:"inherit"}}
          onFocus={e=>{e.target.style.borderColor=`${T.gold}66`;e.target.style.boxShadow=`0 0 0 3px ${T.gold}14`;}}
          onBlur={e=>{e.target.style.borderColor=T.border;e.target.style.boxShadow="none";}}/>
        <button onClick={()=>{playSound("send");onSend();}} disabled={!canSend} className="send-btn"
          style={{width:46,height:46,borderRadius:14,border:"none",flexShrink:0,background:canSend?`linear-gradient(135deg,${T.p},${T.d})`:T.surface,color:canSend?"#fff":T.muted,fontSize:20,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:canSend?`0 0 22px ${T.gold}55`:"none",transition:"all .2s"}}>↑</button>
      </div>
    </div>
  );
}

function Bubble({msg,T}){
  const isU=msg.role==="user";
  return(
    <div style={{display:"flex",justifyContent:isU?"flex-end":"flex-start",alignItems:"flex-start",gap:9,marginBottom:12,animation:"fadeUp .2s ease"}}>
      {!isU&&<div style={{width:32,height:32,borderRadius:"50%",flexShrink:0,background:`linear-gradient(135deg,${T.red},${T.blue})`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:12,boxShadow:`0 0 14px ${T.red}55`}}>M</div>}
      <div style={{maxWidth:"78%",background:isU?`linear-gradient(145deg,${T.userBubble},${T.userBubble2})`:T.card,border:isU?"none":`1px solid ${T.border}`,borderRadius:isU?"16px 3px 16px 16px":"3px 16px 16px 16px",padding:"11px 14px",fontSize:14,lineHeight:1.7,boxShadow:isU?`0 4px 18px ${T.gold}30`:"none",color:isU?"#000":T.white}}>
        <div style={{whiteSpace:"pre-wrap",wordBreak:"break-word"}}>{msg.content}</div>
        <div style={{fontSize:9,marginTop:7,textAlign:"right",letterSpacing:"0.04em",color:isU?"rgba(0,0,0,.4)":T.muted}}>{fmtTime(msg.ts)}</div>
      </div>
    </div>
  );
}

function TypingDots({T}){
  return(
    <div style={{display:"flex",alignItems:"flex-start",gap:9,marginBottom:12}}>
      <div style={{width:32,height:32,borderRadius:"50%",flexShrink:0,background:`linear-gradient(135deg,${T.red},${T.blue})`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:12,boxShadow:`0 0 14px ${T.red}55`}}>M</div>
      <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:"3px 16px 16px 16px",padding:"13px 18px",display:"flex",gap:6,alignItems:"center"}}>
        {[0,1,2].map(i=><div key={i} style={{width:7,height:7,borderRadius:"50%",background:`linear-gradient(135deg,${T.gold},${T.blue})`,animation:`typingDot 1.3s ease-in-out ${i*0.22}s infinite`}}/>)}
      </div>
    </div>
  );
}

function ProPane({T}){
  const items=[
    {e:"🎯",t:"GOAL WAR ROOM",d:"Full breakdown: milestones, checkpoints, daily targets. Nothing forgotten."},
    {e:"🏋️",t:"DAILY TRAINING",d:"Custom physical routines built around YOUR schedule and what you're chasing."},
    {e:"🧠",t:"MINDSET SESSIONS",d:"Mental toughness drills. Pressure inoculation. Staying locked in."},
    {e:"📅",t:"PAID LEAVE PLANNER",d:"Probably 6 hours. During that time — only what I recommend. You send the link before you watch. You signed the contract."},
    {e:"📊",t:"LIFE DASHBOARD",d:"Sleep, nutrition, output, training. Full picture. Every metric."},
    {e:"🔥",t:"CUSTOM SPEECHES",d:"Your mentor's voice. Your fire. Any time you need it. While you sleep, I'm already working."},
  ];
  return(
    <div style={{flex:1,overflowY:"auto",padding:18}}>
      <div style={{background:`linear-gradient(145deg,#1E0508,#060A28)`,border:`1px solid ${T.red}44`,borderRadius:16,padding:24,textAlign:"center",marginBottom:18}}>
        <div style={{fontWeight:900,fontSize:28,letterSpacing:"0.14em",marginBottom:6,background:`linear-gradient(135deg,${T.p},#fff 55%,${T.p})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>BLAZE PRO</div>
        <div style={{color:T.gray,fontSize:13,lineHeight:1.75}}>Body. Mind. Goals. Life.<br/>Let me do it while you sleep.</div>
        <div style={{marginTop:16,display:"inline-block",padding:"10px 28px",background:`linear-gradient(135deg,${T.red},${T.blue})`,borderRadius:10,fontWeight:800,fontSize:12,letterSpacing:"0.14em"}}>COMING SOON</div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:9}}>
        {items.map((f,i)=>(
          <div key={i} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:"14px 16px",display:"flex",gap:14,alignItems:"flex-start",animation:`rise .2s ease ${i*.06}s both`,position:"relative",overflow:"hidden"}}>
            <div style={{position:"absolute",top:0,left:0,bottom:0,width:3,background:`linear-gradient(180deg,${T.red},${T.blue})`,opacity:.7}}/>
            <div style={{fontSize:22,flexShrink:0,marginTop:1,marginLeft:4}}>{f.e}</div>
            <div><div style={{fontWeight:700,fontSize:11,letterSpacing:"0.12em",marginBottom:4}}>{f.t}</div><div style={{color:T.gray,fontSize:12,lineHeight:1.6}}>{f.d}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsPane({convs,setConvs,setActiveId,profile,setProfile,setScreen,T,themeId,onTheme,lang,updateLang,stab,setStab}){
  const[cleared,setCleared]=useState(false);
  const clearSessions=async()=>{setConvs([]);setActiveId(null);try{await window.storage.delete(SK_C);}catch(_){}setCleared(true);setTimeout(()=>setCleared(false),2500);};
  const resetAll=async()=>{setConvs([]);setActiveId(null);setProfile(null);try{await window.storage.delete(SK_C);await window.storage.delete(SK_P);}catch(_){}setScreen("gate");};
  const STABS=[{id:"general",l:"General"},{id:"customize",l:"Customize"},{id:"about",l:"About"}];
  return(
    <div style={{flex:1,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",borderBottom:`1px solid ${T.border}`,background:T.deep,flexShrink:0}}>
        {STABS.map(s=><button key={s.id} className="stab" onClick={()=>setStab(s.id)} style={{flex:1,padding:"12px 0",background:"none",border:"none",color:stab===s.id?T.p:T.muted,fontWeight:stab===s.id?800:500,fontSize:11,letterSpacing:"0.1em",textTransform:"uppercase",borderBottom:stab===s.id?`2px solid ${T.p}`:"2px solid transparent",transition:"color .18s"}}>{s.l}</button>)}
      </div>
      <div style={{flex:1,padding:18,overflowY:"auto"}}>

        {/* ── GENERAL ── */}
        {stab==="general"&&(
          <>
            {profile&&(
              <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:16,marginBottom:14}}>
                <div style={{fontSize:9,color:T.muted,letterSpacing:"0.22em",textTransform:"uppercase",marginBottom:12}}>YOUR PROFILE</div>
                <div style={{display:"flex",flexDirection:"column",gap:9}}>
                  {QS.map(({k,q,e})=>profile[k]&&profile[k]!=="skipped"&&(
                    <div key={k} style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                      <span style={{fontSize:14,flexShrink:0,marginTop:1}}>{e}</span>
                      <div style={{minWidth:0}}>
                        <div style={{fontSize:9,color:T.muted,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:2}}>{q.replace("?","")}</div>
                        <div style={{fontSize:13,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{profile[k]}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,overflow:"hidden",marginBottom:14}}>
              <div style={{padding:"14px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:14,color:T.gray}}>Sessions saved</span>
                <span style={{fontWeight:700,color:T.red}}>{convs.length}</span>
              </div>
              <div style={{height:1,background:T.border}}/>
              <button onClick={clearSessions} style={{width:"100%",padding:"14px 16px",background:"none",border:"none",color:cleared?"#22CC77":T.red,textAlign:"left",fontSize:14,transition:"color .3s"}}>{cleared?"✓ Sessions cleared":"Clear all sessions"}</button>
              <div style={{height:1,background:T.border}}/>
              <button onClick={resetAll} style={{width:"100%",padding:"14px 16px",background:"none",border:"none",color:T.gray,textAlign:"left",fontSize:14}}>Reset profile & restart</button>
            </div>
          </>
        )}

        {/* ── CUSTOMIZE ── */}
        {stab==="customize"&&(
          <>
            {/* Theme presets */}
            <div style={{marginBottom:24}}>
              <div style={{fontSize:9,color:T.muted,letterSpacing:"0.22em",textTransform:"uppercase",marginBottom:12}}>THEME</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {Object.values(THEMES).map(th=>{
                  const active=themeId===th.id;
                  return(
                    <button key={th.id} onClick={()=>onTheme(th.id)} style={{
                      padding:"16px 12px",borderRadius:14,border:`2px solid ${active?th.p:T.border}`,
                      background:active?`${th.p}18`:T.card,
                      display:"flex",alignItems:"center",gap:10,
                      transition:"all .18s",
                    }}>
                      <div style={{width:32,height:32,borderRadius:"50%",flexShrink:0,
                        background:`linear-gradient(135deg,${th.p},${th.d})`,
                        boxShadow:active?`0 0 14px ${th.p}77`:"none",
                        display:"flex",alignItems:"center",justifyContent:"center",
                        fontSize:16}}>{th.e}</div>
                      <div style={{textAlign:"left"}}>
                        <div style={{fontWeight:700,fontSize:13,color:active?th.p:T.gray}}>{th.name}</div>
                        <div style={{fontSize:10,color:T.muted,marginTop:2}}>{active?"Active":"Tap to apply"}</div>
                      </div>
                      {active&&<div style={{marginLeft:"auto",width:8,height:8,borderRadius:"50%",background:th.p,boxShadow:`0 0 8px ${th.p}`}}/>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Language */}
            <div>
              <div style={{fontSize:9,color:T.muted,letterSpacing:"0.22em",textTransform:"uppercase",marginBottom:12}}>LANGUAGE</div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {Object.entries(LANGS).map(([code,l])=>{
                  const active=lang===code;
                  return(
                    <button key={code} onClick={()=>updateLang(code)} style={{
                      padding:"13px 16px",borderRadius:12,
                      border:`1px solid ${active?T.p:T.border}`,
                      background:active?`${T.p}18`:T.card,
                      display:"flex",alignItems:"center",gap:12,
                      transition:"all .18s",
                    }}>
                      <span style={{fontSize:20}}>{l.flag}</span>
                      <span style={{fontSize:14,fontWeight:active?700:400,color:active?T.p:T.gray}}>{l.name}</span>
                      {active&&<div style={{marginLeft:"auto",fontSize:12,color:T.p}}>✓</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ── ABOUT ── */}
        {stab==="about"&&(
          <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:14,padding:20}}>
            <div style={{fontWeight:900,fontSize:20,letterSpacing:"0.16em",marginBottom:4,
              background:`linear-gradient(90deg,${T.red},${T.gold},${T.blue})`,
              WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>BLAZE</div>
            <div style={{fontSize:10,color:T.muted,letterSpacing:"0.1em",marginBottom:4}}>by Aura</div>
            <div style={{fontSize:11,color:T.p,letterSpacing:"0.12em",marginBottom:14}}>Version {VERSION}</div>
            <div style={{color:T.gray,fontSize:13,lineHeight:1.85,marginBottom:14}}>
              I'm not any random person.<br/>
              I'm your mentor. I'm your idol.<br/>
              I'm the person you wanna become.<br/>
              <span style={{color:T.dim}}>You signed the contract. Welcome.</span>
            </div>
            <div style={{background:T.surface,borderRadius:10,padding:"10px 14px",marginBottom:14}}>
              <div style={{fontSize:10,color:T.muted,letterSpacing:"0.12em",marginBottom:6}}>CREATED BY</div>
              <div style={{fontWeight:800,fontSize:16,color:T.p}}>Blaze</div>
              <div style={{fontSize:11,color:T.dim}}>Aura · All rights reserved</div>
            </div>
            <div style={{borderTop:`1px solid ${T.border}`,paddingTop:14,display:"flex",flexDirection:"column",gap:8}}>
              {[["🔥","AI coaching — your exact voice"],["💾","Sessions saved until you delete them"],["🌍","4 languages supported"],["🎨","4 theme presets"],["🔞","18+ only"]].map(([e,t])=>(
                <div key={t} style={{display:"flex",gap:10,alignItems:"center"}}>
                  <span style={{fontSize:14}}>{e}</span>
                  <span style={{fontSize:12,color:T.muted}}>{t}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BottomNav({tab,setTab,T,L}){
  const tabs=[{id:"chat",l:L.chat,i:"💬"},{id:"pro",l:L.pro,i:"⚡"},{id:"settings",l:L.settings,i:"⚙️"}];
  return(
    <div style={{background:T.bg,display:"flex",padding:"8px 12px 18px",flexShrink:0,position:"relative",gap:8}}>
      {/* Top border glow */}
      <div style={{position:"absolute",top:0,left:"10%",right:"10%",height:1,background:`linear-gradient(90deg,transparent,${T.p}77,transparent)`}}/>
      {tabs.map(t=>{
        const active=tab===t.id;
        return(
          <button key={t.id} className="tab-btn" onClick={()=>setTab(t.id)} style={{
            flex:1,border:"none",
            background:active?`linear-gradient(135deg,${T.p}22,${T.p}08)`:T.card,
            borderRadius:14,
            border:active?`1px solid ${T.p}44`:`1px solid ${T.border}`,
            color:active?T.p:T.muted,
            display:"flex",flexDirection:"column",alignItems:"center",gap:4,
            padding:"10px 0 8px",
            boxShadow:active?`0 0 20px ${T.p}22`:"none",
            transition:"all .22s",
          }}>
            <span style={{fontSize:18}}>{t.i}</span>
            <span style={{fontSize:8,letterSpacing:"0.16em",fontWeight:800}}>{t.l}</span>
          </button>
        );
      })}
    </div>
  );
}