import Link from "next/link";
import {AdEventTracker} from "@/components/ad-event-tracker";
import {createClient} from "@/lib/supabase/server";
export async function AdPlacement({placement="homepage"}:{placement:"homepage"|"story"|"discover"|"category"|"search"|"featured"}){
 const db=await createClient();if(!db)return null;
 const {data}=await db.from("ad_campaigns").select("id,name,destination_url,image_url").eq("placement",placement).in("status",["active","scheduled"]).eq("review_status","approved").in("payment_status",["paid","not_required"]).or("starts_at.is.null,starts_at.lte."+new Date().toISOString()).or("ends_at.is.null,ends_at.gt."+new Date().toISOString()).order("impressions",{ascending:true}).order("created_at",{ascending:true}).limit(1).maybeSingle();
 if(!data)return null;
 let destination:string|undefined;try{const u=new URL(data.destination_url||"");if(u.protocol==="https:")destination=u.toString()}catch{}
 let imageUrl:string|undefined;try{const image=new URL(data.image_url||"");if(image.protocol==="https:")imageUrl=image.toString()}catch{}\n if(!imageUrl)return null;\n const content=<><AdEventTracker campaignId={data.id}/><span className="ad-label">ADVERTISEMENT</span><img src={imageUrl} alt={data.name+" advertisement"} loading="lazy"/><strong>{data.name}</strong></>;
 return <aside className="ad-placement" aria-label="Advertisement">{destination?<Link href={"/api/ads/"+data.id+"/click"} target="_blank" rel="sponsored noopener noreferrer">{content}</Link>:content}</aside>;
}
