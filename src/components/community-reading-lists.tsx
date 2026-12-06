import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
type ListRow={id:string;user_id:string;name:string;description:string|null;updated_at:string;reading_list_items:{id:string}[]};
type Owner={id:string;username:string;display_name:string|null};
export async function CommunityReadingLists(){
 const db=await createClient();if(!db)return null;
 const {data}=await db.from("reading_lists").select("id,user_id,name,description,updated_at,reading_list_items(id)").eq("is_public",true).order("updated_at",{ascending:false}).limit(6);
 const lists=(data||[]) as unknown as ListRow[];if(!lists.length)return null;
 const ids=[...new Set(lists.map(row=>row.user_id))];
 const {data:owners}=await db.from("profiles").select("id,username,display_name").in("id",ids);
 const ownerById=new Map(((owners||[]) as Owner[]).map(owner=>[owner.id,owner]));
 return <section className="app-section community-reading-lists"><div className="section-heading"><div><span className="eyebrow">READER-CURATED COLLECTIONS</span><h2>Community reading lists</h2><p>Discover collections chosen by other readers.</p></div><Link href="/library">Create your own →</Link></div><div className="reading-list-grid">{lists.map(list=>{const owner=ownerById.get(list.user_id);return <article className="reading-list-card" key={list.id}><h3><Link href={"/reading-lists/"+list.id}>{list.name}</Link></h3><p>{list.description||"A reader-curated collection of stories."}</p><small>{list.reading_list_items?.length||0} stories · by {owner?.display_name||owner?.username||"DSquare reader"}</small><Link className="text-link" href={"/reading-lists/"+list.id}>Explore list →</Link></article>;})}</div></section>;
}
