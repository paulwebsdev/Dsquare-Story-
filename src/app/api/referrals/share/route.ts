import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const db=await createClient();if(!db)return NextResponse.json({error:"Service unavailable."},{status:503});
 const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:"Sign in to continue."},{status:401});
 const body=await request.json().catch(()=>({}));const storyId=String(body.storyId||"");
 if(!/^[0-9a-f-]{36}$/i.test(storyId))return NextResponse.json({error:"Invalid story."},{status:400});
 const {data:story}=await db.from("stories").select("id").eq("id",storyId).eq("status","published").maybeSingle();if(!story)return NextResponse.json({error:"Published story not found."},{status:404});
 const {error}=await db.from("referral_share_events").upsert({user_id:user.id,story_id:storyId},{onConflict:"user_id,story_id",ignoreDuplicates:true});
 if(error)return NextResponse.json({error:"Could not record share action."},{status:400});
 return NextResponse.json({ok:true});
}