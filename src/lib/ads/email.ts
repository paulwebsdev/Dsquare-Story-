export async function sendAdvertiserNotice(to:string|undefined|null,subject:string,message:string,idempotencyKey:string){
 const key=process.env.RESEND_API_KEY;const from=process.env.RESEND_FROM_EMAIL;
 if(!key||!from||!to)return {sent:false,reason:"email_not_configured"};
 const html="<div style=\"font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#182238\"><h1 style=\"color:#315bd6\">DSquare Stories</h1><h2>"+subject.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")+"</h2><p>"+message.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")+"</p><p><a href=\"https://dsquarestories.name.ng/advertise\">Open advertiser centre</a></p></div>";
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":idempotencyKey},body:JSON.stringify({from,to,subject:"DSquare Stories: "+subject,text:message+"\n\nAdvertiser centre: https://dsquarestories.name.ng/advertise",html}),cache:"no-store"});
 if(!response.ok)throw new Error("Advertiser email could not be sent.");
 return {sent:true};
}