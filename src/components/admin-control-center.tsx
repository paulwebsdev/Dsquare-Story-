"use client";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {WriterStudio} from "@/components/writer-studio";
import {ModerationDashboard} from "@/components/moderation-dashboard";

type Category={id:string;name:string;slug:string;description:string;display_order:number;is_active:boolean};
type Story={id:string;title:string;slug:string;status:string;created_at:string;author_id:string;profiles?:{display_name:string|null;username:string|null}|null};
type Profile={id:string;username:string|null;display_name:string|null;created_at:string};

export function AdminControlCenter(){
 const [db]=useState(()=>createClient());
 const [tab,setTab]=useState("overview");
 const [stats,setStats]=useState({stories:0,published:0,drafts:0,profiles:0,categories:0,reports:0});
 const [categories,setCategories]=useState<Category[]>([]);
 const [stories,setStories]=useState<Story[]>([]);
 const [profiles,setProfiles]=useState<Profile[]>([]);
 const [name,setName]=useState("");const [description,setDescription]=useState("");const [editing,setEditing]=useState("");
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [loading,setLoading]=useState(true);
 async function load(){
  setLoading(true);
  const [all,pub,draft,people,cats,reports,catRows,storyRows,profileRows]=await Promise.all([
   db.from("stories").select("id",{count:"exact",head:true}),
   db.from("stories").select("id",{count:"exact",head:true}).eq("status","published"),
   db.from("stories").select("id",{count:"exact",head:true}).eq("status","draft"),
   db.from("profiles").select("id",{count:"exact",head:true}),
   db.from("categories").select("id",{count:"exact",head:true}),
   db.from("content_reports").select("id",{count:"exact",head:true}).in("status",["open","reviewing"]),
   db.from("categories").select("id,name,slug,description,display_order,is_active").order("display_order"),
   db.from("stories").select("id,title,slug,status,created_at,author_id").order("created_at",{ascending:false}).limit(100),
   db.from("profiles").select("id,username,display_name,created_at").order("created_at",{ascending:false}).limit(100)
  ]);
  setStats({stories:all.count||0,published:pub.count||0,drafts:draft.count||0,profiles:people.count||0,categories:cats.count||0,reports:reports.count||0});
  setCategories((catRows.data||[]) as Category[]);setStories((storyRows.data||[]) as Story[]);setProfiles((profileRows.data||[]) as Profile[]);
  const err=[all,pub,draft,people,cats,reports,catRows,storyRows,profileRows].find(x=>x.error);
  if(err?.error)setNotice(err.error.message);
  setLoading(false);
 }
 useEffect(()=>{const t=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(t)},[]);
 function slugify(value:string){return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60)}
 async function saveCategory(e:React.FormEvent){e.preventDefault();setBusy(true);const payload={name:name.trim(),slug:slugify(name),description:description.trim(),display_order:categories.length+1,is_active:true};const result=editing?await db.from("categories").update({name:payload.name,slug:payload.slug,description:payload.description}).eq("id",editing):await db.from("categories").insert(payload);setNotice(result.error?.message|| (editing?"Category updated.":"Category created."));if(!result.error){setName("");setDescription("");setEditing("");await load()}setBusy(false)}
 async function toggleCategory(c:Category){const {error}=await db.from("categories").update({is_active:!c.is_active}).eq("id",c.id);setNotice(error?.message||(c.is_active?"Category hidden from readers.":"Category activated."));if(!error)await load()}
 async function setStoryStatus(s:Story,status:"published"|"draft"|"archived"){if(!window.confirm("Change this story to "+status+"?"))return;const {error}=await db.from("stories").update({status,...(status==="published"?{published_at:new Date().toISOString()}:{})}).eq("id",s.id);setNotice(error?.message||"Story status updated.");if(!error)await load()}
 const tabs=[["overview","Overview"],["stories","Stories"],["categories","Categories"],["users","Users"],["moderation","Moderation"],["publishing","Create & edit"]];
 return <div className="admin-centre">
  <nav className="admin-tabs" aria-label="Admin sections">{tabs.map(([id,label])=><button key={id} className={tab===id?"button button-dark":"button button-outline"} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {notice&&<p className="form-success" role="status">{notice}</p>}
  {loading?<div className="empty-state">Loading platform data…</div>:<>
   {tab==="overview"&&<><div className="analytics-grid admin-stats">{[["Stories",stats.stories],["Published",stats.published],["Drafts",stats.drafts],["Members",stats.profiles],["Categories",stats.categories],["Open reports",stats.reports]].map(([label,value])=><div key={String(label)}><strong>{value}</strong><span>{label}</span></div>)}</div><section className="panel"><h2>Platform overview</h2><p className="muted">Your central workspace for content, members, categories and community safety.</p><div className="admin-quick-actions">{tabs.slice(1).map(([id,label])=><button key={id} className="button button-outline" onClick={()=>setTab(id)}>{label}</button>)}</div></section></>}
   {tab==="stories"&&<section className="panel"><h2>All stories</h2><p className="muted">Latest 100 stories across the platform. Change publication status here.</p>{stories.length?stories.map(s=><article className="admin-row" key={s.id}><div><strong>{s.title}</strong><small>/{s.slug} · {s.status} · {new Date(s.created_at).toLocaleDateString()}</small></div><div className="admin-row-actions">{s.status!=="published"&&<button className="text-link" onClick={()=>void setStoryStatus(s,"published")}>Publish</button>}{s.status==="published"&&<button className="text-link" onClick={()=>void setStoryStatus(s,"draft")}>Unpublish</button>}{s.status!=="archived"&&<button className="text-link danger-link" onClick={()=>void setStoryStatus(s,"archived")}>Archive</button>}</div></article>):<p className="muted">No stories have been created yet.</p>}</section>}
   {tab==="categories"&&<div className="admin-two-col"><section className="panel"><h2>{editing?"Edit category":"Add category"}</h2><form className="stack-form" onSubmit={saveCategory}><label>Category name<input required maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label><label>Description<textarea rows={3} maxLength={300} value={description} onChange={e=>setDescription(e.target.value)}/></label><button className="button button-dark" disabled={busy||!slugify(name)}>{editing?"Save category":"Create category"}</button>{editing&&<button type="button" className="button button-outline" onClick={()=>{setEditing("");setName("");setDescription("")}}>Cancel</button>}</form></section><section className="panel"><h2>Categories ({categories.length})</h2>{categories.map(c=><article className="admin-row" key={c.id}><div><strong>{c.name}</strong><small>{c.slug} · {c.is_active?"Active":"Hidden"}</small></div><div className="admin-row-actions"><button className="text-link" onClick={()=>{setEditing(c.id);setName(c.name);setDescription(c.description)}}>Edit</button><button className="text-link" onClick={()=>void toggleCategory(c)}>{c.is_active?"Hide":"Activate"}</button></div></article>)}</section></div>}
   {tab==="users"&&<section className="panel"><h2>Members</h2><p className="muted">Latest 100 registered profiles. Account suspension and trusted-role changes must be performed through secure server-side administration; they are not exposed as unsafe browser controls.</p>{profiles.map(p=><article className="admin-row" key={p.id}><div><strong>{p.display_name||p.username||"Member"}</strong><small>@{p.username||"no-username"} · Joined {new Date(p.created_at).toLocaleDateString()}</small></div></article>)}</section>}
   {tab==="moderation"&&<section className="panel"><h2>Community moderation</h2><p className="muted">Review reports, hide comments, resolve or dismiss reports.</p><div className="admin-stats"><strong>{stats.reports} open or reviewing reports</strong></div><ModerationDashboard/></section>}
   {tab==="publishing"&&<section className="panel"><h2>Story publishing studio</h2><p className="muted">Create stories, add chapters, edit drafts, preview and publish.</p><WriterStudio/></section>}
  </>}
 </div>
}
function ModerationLink(){return <a className="button button-outline" href="#moderation-dashboard" onClick={()=>window.dispatchEvent(new CustomEvent("dsquare-open-moderation"))}>Open moderation tools below</a>}
