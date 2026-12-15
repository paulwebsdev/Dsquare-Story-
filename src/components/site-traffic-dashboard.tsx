"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import Link from "next/link";
type Row=Record<string,any>;
type Data={range:number;summary:{visitors:number;sessions:number;activeVisitors:number;pageViews:number;totalSeconds:number;averageSeconds:number};topPages:{path:string;count:number}[];sessions:Row[];events:Row[]};
function duration(seconds:number){const n=Math.max(0,Math.floor(seconds||0));if(n<60)return n+"s";const m=Math.floor(n/60),s=n%60;if(m<60)return m+"m "+s+"s";return Math.floor(m/60)+"h "+m%60+"m";}
function date(value:string){return new Date(value).toLocaleString();}
function shortId(value:string){return value?value.slice(0,8).toUpperCase():"—";}
export function SiteTrafficDashboard(){
 const [days,setDays]=useState(7);const [data,setData]=useState<Data|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [search,setSearch]=useState("");
 const refresh=useCallback(async()=>{
  try{const response=await fetch("/api/admin/site-analytics?days="+days,{cache:"no-store"});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Could not load visitor activity.");setData(payload);setError("");}
  catch(e){setError(e instanceof Error?e.message:"Could not load analytics.");}
  finally{setLoading(false);}
 },[days]);
 useEffect(()=>{setLoading(true);void refresh();const timer=window.setInterval(()=>void refresh(),30000);return()=>window.clearInterval(timer)},[refresh]);
 const filtered=useMemo(()=>{const q=search.trim().toLowerCase();if(!q)return data?.sessions||[];return (data?.sessions||[]).filter(s=>[s.visitor_name,s.username,s.visitor_id,s.user_id,s.current_path,s.landing_path].some(v=>String(v||"").toLowerCase().includes(q)));},[data,search]);
 const exportCsv=()=>{if(!data)return;const rows=[["Time","Visitor","Username","Event","Label","Page","Target"],...data.events.map(e=>[e.occurred_at,e.visitor_name,e.username,e.event_type,e.event_label,e.page_path,e.target_path])];const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="dsquare-visitor-activity.csv";a.click();URL.revokeObjectURL(url);};
 return <div className="site-traffic-page">
  <div className="site-traffic-heading"><div><span className="eyebrow">DSQUARE STORIES · LIVE ANALYTICS</span><h1>Visitor activity</h1><p>See who visits, which pages they open, what they click and how long they actively stay.</p></div><div className="site-traffic-actions"><Link className="button button-outline" href="/admin">← Admin dashboard</Link><button className="button button-outline" onClick={()=>void refresh()}>↻ Refresh</button></div></div>
  <div className="site-traffic-toolbar"><label>Time range<select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={1}>Last 24 hours</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label><span className="site-traffic-live"><i/> Auto-refreshes every 30 seconds</span></div>
  {error&&<div className="admin-notice">{error}</div>}
  {loading&&!data?<div className="empty-state">Loading visitor analytics…</div>:data&&<>
   <div className="site-traffic-stats">{[["Unique visitors",data.summary.visitors],["Active now",data.summary.activeVisitors],["Visits / sessions",data.summary.sessions],["Page views",data.summary.pageViews],["Total active time",duration(data.summary.totalSeconds)],["Average time per visit",duration(data.summary.averageSeconds)]].map(([label,value])=><div className="site-traffic-stat" key={String(label)}><strong>{value}</strong><span>{label}</span></div>)}</div>
   <div className="site-traffic-grid">
    <section className="panel"><div className="site-traffic-section-head"><div><h2>Visitors and visits</h2><p>Signed-in members show their profile name. People who have not signed in appear as anonymous visitor IDs.</p></div><span>{filtered.length} visits</span></div><input className="admin-search" placeholder="Search visitor, username or page…" value={search} onChange={e=>setSearch(e.target.value)}/><div className="site-traffic-table-wrap"><table className="site-traffic-table"><thead><tr><th>Visitor</th><th>Last seen</th><th>Time spent</th><th>Pages</th><th>Current page</th><th>Device</th></tr></thead><tbody>{filtered.map(s=>{const active=Date.now()-new Date(s.last_seen_at).getTime()<90000;return <tr key={s.session_id}><td><b>{s.visitor_name}</b><small>{s.username?"@"+s.username:"Visitor "+shortId(s.visitor_id)}</small><small>{active?<em className="traffic-active">Active now</em>:"Visit ended / inactive"}</small></td><td>{date(s.last_seen_at)}</td><td>{duration(s.active_seconds)}</td><td>{s.page_views}</td><td><code>{s.current_path||"/"}</code></td><td>{s.device_type}</td></tr>})}</tbody></table>{!filtered.length&&<div className="empty-state">No visits recorded in this period yet. Open the public site in another tab to create the first visit.</div>}</div></section>
    <section className="panel"><h2>Most visited pages</h2>{data.topPages.length?data.topPages.map(p=><div className="site-traffic-page-row" key={p.path}><code>{p.path}</code><b>{p.count}</b></div>):<p className="muted">No page views recorded yet.</p>}<h2 className="site-traffic-subhead">Recent activity</h2><button className="button button-outline" onClick={exportCsv}>Export activity CSV</button><div className="site-traffic-events">{data.events.slice(0,60).map(e=><article key={e.id}><span className={e.event_type==="click"?"traffic-event-click":"traffic-event-view"}>{e.event_type==="click"?"CLICK":"PAGE VIEW"}</span><div><b>{e.visitor_name}{e.username?" (@"+e.username+")":""}</b><p>{e.event_type==="click"?"Clicked "+(e.event_label||"a control"):"Viewed "+e.page_path}</p><small>{date(e.occurred_at)} · {e.page_path}{e.target_path?" → "+e.target_path:""}</small></div></article>)}</div></section>
   </div>
   <p className="site-traffic-footnote">Time spent is estimated from 15-second foreground heartbeats. Background tabs are not counted. Anonymous visitors are identified by a random browser ID; no IP address, passwords, form contents or private message text are collected.</p>
  </>}
 </div>;
}
