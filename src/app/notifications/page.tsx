import {NotificationFeed} from "@/components/notification-feed";
export const metadata={title:"Notifications"};
export const dynamic="force-dynamic";
export default function NotificationsPage(){return <div className="container narrow"><div className="page-hero"><span className="eyebrow">STAY IN THE LOOP</span><h1>Notifications</h1><p>Your latest follows, story likes and reader conversations.</p></div><NotificationFeed/></div>;}
