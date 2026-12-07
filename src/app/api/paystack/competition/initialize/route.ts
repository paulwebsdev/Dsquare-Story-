import {NextResponse,type NextRequest} from "next/server";
import {randomUUID} from "node:crypto";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient,getPaystackApiSecret} from "@/lib/paystack/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication is not configured."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user?.email)return NextResponse.json({error:"Sign in with a verified email to enter."},{status:401});
 const body=await request.json().catch(()=>null) as {competition_id?:string;story_id?:string;category?:string}|null;
 if(!body?.competition_id||!body.story_id||!body.category)return NextResponse.json({error:"Choose a competition, story and category."},{status:400});
 let admin;let secret:string;try{admin=createPaystackAdminClient();secret=getPaystackApiSecret();}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Payments are unavailable."},{status:503});}
 const [{data:competition,error:cError},{data:story,error:sError}]=await Promise.all([
  admin.from("creator_competitions").select("id,title,status,entry_fee_minor,categories,starts_at,ends_at,registration_opens_at,registration_closes_at,registration_extended_until,max_entries,min_creator_level").eq("id",body.competition_id).maybeSingle(),
  admin.from("stories").select("id,title,author_id,status").eq("id",body.story_id).maybeSingle()
 ]);
 if(cError||!competition)return NextResponse.json({error:"Competition not found."},{status:404});
 if(sError||!story||story.author_id!==user.id||story.status!=="published")return NextResponse.json({error:"Choose one of your own published stories."},{status:403});
 const now=Date.now();const opens=new Date(competition.registration_opens_at||competition.starts_at).getTime();const closes=new Date(competition.registration_extended_until||competition.registration_closes_at||competition.ends_at).getTime();
 if(competition.status!=="open"||now<opens||now>closes)return NextResponse.json({error:"Registration is not open."},{status:409});
 const categories=(competition.categories||["General"]) as string[];if(!categories.includes(body.category))return NextResponse.json({error:"Choose a category offered by this competition."},{status:400});
 const {data:progress,error:progressError}=await auth.rpc("get_creator_progress");
 if(progressError)return NextResponse.json({error:"Unable to verify your creator eligibility."},{status:503});
 if(Number(progress?.level||1)<Number(competition.min_creator_level||1))return NextResponse.json({error:"Your creator level is not high enough for this competition."},{status:403});
 const [{data:existing},{count:entryCount},{data:pending}]=await Promise.all([
  admin.from("competition_entries").select("id").eq("competition_id",competition.id).eq("user_id",user.id).eq("category",body.category).maybeSingle(),
  admin.from("competition_entries").select("id",{count:"exact",head:true}).eq("competition_id",competition.id).eq("status","submitted"),
  admin.from("competition_entry_payments").select("id").eq("competition_id",competition.id).eq("user_id",user.id).eq("category",body.category).eq("status","pending").limit(1).maybeSingle()
 ]);
 if(existing)return NextResponse.json({error:"You already have an entry in this category."},{status:409});
 if(pending)return NextResponse.json({error:"You already have a payment awaiting confirmation for this category."},{status:409});
 if(competition.max_entries!==null&&Number(entryCount||0)>=Number(competition.max_entries))return NextResponse.json({error:"This competition has reached its entry limit."},{status:409});
 const amount=Number(competition.entry_fee_minor);if(!Number.isSafeInteger(amount)||amount<100)return NextResponse.json({error:"The competition entry fee is invalid."},{status:500});
 const reference="DSQCOMP"+randomUUID().replaceAll("-","").slice(0,20).toUpperCase();
 const {error:orderError}=await admin.from("competition_entry_payments").insert({competition_id:competition.id,user_id:user.id,story_id:story.id,category:body.category,amount_minor:amount,currency:"NGN",provider_reference:reference,status:"pending"});
 if(orderError)return NextResponse.json({error:orderError.message},{status:409});
 const base=process.env.NEXT_PUBLIC_SITE_URL||request.nextUrl.origin;const callback=new URL("/competitions/my-entries",base);callback.searchParams.set("payment","pending");callback.searchParams.set("reference",reference);
 const response=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({email:user.email,amount:String(amount),currency:"NGN",reference,callback_url:callback.toString(),metadata:{product_type:"competition_entry",competition_id:competition.id,story_id:story.id,category:body.category,user_id:user.id}}),cache:"no-store"});
 const result=await response.json().catch(()=>null) as {status?:boolean;message?:string;data?:{authorization_url?:string}}|null;
 if(!response.ok||!result?.status||!result.data?.authorization_url){await admin.from("competition_entry_payments").update({status:"failed",updated_at:new Date().toISOString()}).eq("provider_reference",reference);return NextResponse.json({error:result?.message||"Paystack could not start checkout."},{status:502});}
 return NextResponse.json({authorization_url:result.data.authorization_url,reference});
}
