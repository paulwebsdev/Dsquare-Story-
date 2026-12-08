"use client";

import {useEffect, useState} from "react";
import {Download, X} from "lucide-react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: "accepted" | "dismissed"; platform: string}>;
}

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setDismissed(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!installEvent || dismissed) return null;

  const install = async () => {
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstallEvent(null);
  };

  return (
    <aside style={{position:"fixed",zIndex:60,left:16,right:16,bottom:"calc(76px + env(safe-area-inset-bottom))",maxWidth:440,margin:"0 auto",padding:14,border:"1px solid var(--line)",borderRadius:16,background:"var(--surface)",color:"var(--ink)",boxShadow:"0 12px 40px #0002",display:"flex",alignItems:"center",gap:12}}>
      <span aria-hidden="true" style={{width:42,height:42,borderRadius:12,background:"#173d2b",color:"#fff",display:"grid",placeItems:"center",flexShrink:0}}><Download size={20}/></span>
      <span style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:14}}>Install DSquare Stories</strong><small style={{display:"block",fontSize:12,color:"var(--muted)"}}>Add the app to your home screen for quick access.</small></span>
      <button type="button" onClick={install} className="button button-dark" style={{padding:"9px 13px",fontSize:12}}>Install</button>
      <button type="button" onClick={()=>setDismissed(true)} aria-label="Dismiss install prompt" style={{border:0,background:"transparent",color:"var(--muted)",padding:4,cursor:"pointer"}}><X size={18}/></button>
    </aside>
  );
}
