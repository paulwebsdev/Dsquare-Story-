import {OfflineWriter} from "@/components/offline-writer";
export const metadata={title:"Offline Writing Desk"};
export default async function OfflineWritePage({searchParams}:{searchParams:Promise<{draftId?:string}>}){const {draftId}=await searchParams;return <OfflineWriter draftId={draftId}/>;}
