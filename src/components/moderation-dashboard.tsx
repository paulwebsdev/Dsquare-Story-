"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Report = {
  id: string;
  reason: string;
  status: string;
  created_at: string;
  story_id: string | null;
  comment_id: string | null;
  reported_user_id: string | null;
  reporter_id: string;
  reported_profile:
    | { display_name: string | null; username: string | null }
    | { display_name: string | null; username: string | null }[]
    | null;
};

function reportType(report: Report) {
  if (report.reported_user_id) return "Profile report";
  if (report.comment_id) return "Comment report";
  return "Story report";
}

function shortId(value: string) {
  return value.length > 14 ? value.slice(0, 8) + "…" + value.slice(-4) : value;
}

export function ModerationDashboard() {
  const [db] = useState(() => createClient());
  const [rows, setRows] = useState<Report[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "reviewing">("all");

  async function load() {
    const { data, error: loadError } = await db
      .from("content_reports")
      .select("id,reason,status,created_at,story_id,comment_id,reported_user_id,reporter_id,reported_profile:profiles!content_reports_reported_user_id_fkey(display_name,username)")
      .in("status", ["open", "reviewing"])
      .order("created_at", { ascending: true })
      .limit(100);

    if (loadError) setError(loadError.message);
    else {
      setRows((data || []) as Report[]);
      setError("");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function update(id: string, status: "reviewing" | "resolved" | "dismissed") {
    setBusyId(id);
    setError("");
    const { error: updateError } = await db.from("content_reports").update({ status }).eq("id", id);
    if (updateError) setError(updateError.message);
    else await load();
    setBusyId("");
  }

  async function hideComment(id: string) {
    setBusyId(id);
    setError("");
    const { error: hideError } = await db.from("comments").update({ status: "hidden" }).eq("id", id);
    if (hideError) setError(hideError.message);
    else setError("Comment hidden. The report is still open until you resolve or dismiss it.");
    setBusyId("");
  }

  const openCount = rows.filter((row) => row.status === "open").length;
  const reviewingCount = rows.filter((row) => row.status === "reviewing").length;
  const visibleRows = filter === "all" ? rows : rows.filter((row) => row.status === filter);

  return (
    <section className="moderation-board" aria-label="Community reports">
      <div className="moderation-intro">
        <div>
          <span className="eyebrow">COMMUNITY SAFETY</span>
          <h2>Reports inbox</h2>
          <p>Review reports submitted by members. Check the reason and reported content before taking action.</p>
        </div>
        <button className="button button-outline" onClick={() => void load()}>↻ Refresh reports</button>
      </div>

      <div className="moderation-guide">
        <div><b>1. Review</b><span>Read the report and identify what was reported.</span></div>
        <div><b>2. Take action</b><span>Hide a reported comment if necessary, or keep the report under review.</span></div>
        <div><b>3. Close the report</b><span>Resolve a valid report or dismiss one that does not need action.</span></div>
      </div>

      <div className="moderation-summary">
        <div><strong>{rows.length}</strong><span>Reports in inbox</span></div>
        <div><strong>{openCount}</strong><span>Waiting for review</span></div>
        <div><strong>{reviewingCount}</strong><span>Being reviewed</span></div>
      </div>

      <div className="moderation-filters" aria-label="Filter reports">
        {(["all", "open", "reviewing"] as const).map((value) => (
          <button key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>
            {value === "all" ? "All active reports" : value === "open" ? "Waiting for review" : "Being reviewed"}
          </button>
        ))}
      </div>

      {error && <p role="status" className="moderation-message">{error}</p>}

      {visibleRows.length ? (
        <div className="moderation-report-list">
          {visibleRows.map((report) => {
            const profile = Array.isArray(report.reported_profile) ? report.reported_profile[0] : report.reported_profile;
            const type = reportType(report);
            const target = report.reported_user_id
              ? profile?.display_name || (profile?.username ? "@" + profile.username : "Member profile")
              : report.comment_id ? "Reported comment" : "Reported story";

            return (
              <article className="moderation-report-card" key={report.id}>
                <div className="moderation-report-top">
                  <div className="moderation-report-labels">
                    <span className="moderation-type">{type}</span>
                    <span className={report.status === "reviewing" ? "moderation-status reviewing" : "moderation-status"}>{report.status === "reviewing" ? "Being reviewed" : "Waiting for review"}</span>
                  </div>
                  <time dateTime={report.created_at}>{new Date(report.created_at).toLocaleString()}</time>
                </div>

                <div className="moderation-target">
                  <small>WHAT WAS REPORTED</small>
                  <b>{target}</b>
                  {report.reported_user_id && profile?.username && <a href={"/writer/" + profile.username}>View member profile ↗</a>}
                  <small className="moderation-reference">Report reference: {shortId(report.id)}</small>
                </div>

                <div className="moderation-reason">
                  <small>REASON GIVEN</small>
                  <p>{report.reason}</p>
                </div>

                <div className="moderation-reporter">
                  <span>Submitted by</span>
                  <code>{shortId(report.reporter_id)}</code>
                </div>

                <div className="moderation-actions">
                  {report.status === "open" && <button className="button button-outline" disabled={busyId === report.id} onClick={() => void update(report.id, "reviewing")}>Start review</button>}
                  {report.comment_id && <button className="button button-outline" disabled={busyId === report.comment_id} onClick={() => void hideComment(report.comment_id!)}>Hide reported comment</button>}
                  <button className="button button-dark" disabled={busyId === report.id} onClick={() => void update(report.id, "resolved")}>Resolve report</button>
                  <button className="button button-outline moderation-dismiss" disabled={busyId === report.id} onClick={() => void update(report.id, "dismissed")}>Dismiss report</button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="moderation-empty">
          <span>✓</span>
          <h3>{rows.length ? "No reports in this filter" : "You're all caught up"}</h3>
          <p>{rows.length ? "Choose another filter to see the other active reports." : "There are no open or in-review reports at the moment. New reports will appear here."}</p>
        </div>
      )}
      <p className="moderation-footnote">Only active reports are shown here. Resolved and dismissed reports remain in the database for moderation history.</p>
    </section>
  );
}
