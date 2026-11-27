"use client";
import { useCallback, useEffect, useState } from "react";
import type { Organization, ScoreWeights, Settings, SourceStatus, Venue } from "@/lib/types";

const TABS = ["API health", "Scoring", "Refresh", "Coverage", "Verification", "Duplicates", "Errors & freshness"] as const;
type Tab = (typeof TABS)[number];

function useAdmin() {
  const [token, setToken] = useState("");
  useEffect(() => { try { setToken(sessionStorage.getItem("ksr-admin") || ""); } catch {} }, []);
  const save = (t: string) => { setToken(t); try { sessionStorage.setItem("ksr-admin", t); } catch {} };
  const api = useCallback(async (path: string, init?: RequestInit) => {
    const r = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? (typeof j.error === "string" ? j.error : JSON.stringify(j.error)) : r.statusText);
    return j;
  }, [token]);
  return { token, save, api };
}

export function AdminDashboard({ venues, orgs }: { venues: Pick<Venue, "id" | "name" | "address" | "category" | "verified" | "hidden" | "provenance" | "region">[]; orgs: Organization[] }) {
  const { token, save, api } = useAdmin();
  const [tab, setTab] = useState<Tab>("API health");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [storage, setStorage] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [dups, setDups] = useState<{ distance: number; reason: string; a: { id: string; name: string; address?: string; source?: string }; b: { id: string; name: string; address?: string; source?: string } }[]>([]);
  const [vlist, setVlist] = useState(venues);
  const [olist, setOlist] = useState(orgs);
  const [vq, setVq] = useState("");

  const load = useCallback(async () => {
    try {
      const j = await api("/api/admin/settings");
      setSettings(j.settings); setSources(j.sources); setStorage(j.storage); setErr(null);
    } catch (e) { setErr((e as Error).message); }
  }, [api]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(async () => {
      try { const j = await api("/api/admin/refresh"); setLog(j.log); if (!j.running) { setRunning(false); load(); } } catch {}
    }, 2000);
    return () => clearInterval(t);
  }, [running, api, load]);

  useEffect(() => { if (tab === "Duplicates") api("/api/admin/duplicates").then((j) => setDups(j.pairs)).catch((e) => setErr(e.message)); }, [tab, api]);

  const refresh = async (only?: string[]) => {
    try { await api("/api/admin/refresh", { method: "POST", body: JSON.stringify({ only, force: true }) }); setRunning(true); setLog([]); setMsg("Refresh started — progress below; pages update automatically when it completes."); }
    catch (e) { setErr((e as Error).message); }
  };
  const saveSettings = async (patch: Partial<Settings>) => {
    try { const j = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(patch) }); setSettings(j.settings); setMsg("Saved. Scores recalculate immediately."); load(); }
    catch (e) { setErr((e as Error).message); }
  };
  const patchVenue = async (id: string, body: object) => {
    try { const v = await api(`/api/admin/venues/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) }); setVlist((l) => l.map((x) => (x.id === id ? { ...x, ...v } : x))); setDups((d) => d.filter((p) => p.a.id !== id && p.b.id !== id)); }
    catch (e) { setErr((e as Error).message); }
  };
  const patchOrg = async (id: string, body: object) => {
    try { const o = await api(`/api/admin/organizations/${id}`, { method: "PATCH", body: JSON.stringify(body) }); setOlist((l) => l.map((x) => (x.id === id ? o : x))); }
    catch (e) { setErr((e as Error).message); }
  };

  return (
    <div className="space-y-4">
      <div className="panel p-3 flex flex-wrap items-center gap-2">
        <input type="password" className="input w-64" placeholder="Admin token (ADMIN_TOKEN)" defaultValue={token} onBlur={(e) => save(e.target.value)} />
        <button className="btn" onClick={load}>Connect</button>
        <span className="text-[12px] text-[var(--text-3)]">Storage: <b className="text-[var(--text-2)]">{storage || "—"}</b></span>
        {err && <span className="text-[12px] text-rose-300">⚠ {err}</span>}
        {msg && <span className="text-[12px] text-emerald-300">{msg}</span>}
      </div>
      <div className="flex flex-wrap gap-1">{TABS.map((t) => <button key={t} onClick={() => { setTab(t); setMsg(null); }} className={`chip !text-[12px] !py-1 !px-3 ${tab === t ? "chip-on" : ""}`}>{t}</button>)}</div>

      {tab === "API health" && (
        <section className="panel p-4">
          <div className="flex justify-between items-center mb-3"><h2 className="label">Integrations</h2><button className="btn btn-primary" disabled={running} onClick={() => refresh()}>{running ? "Refreshing…" : "Refresh all due + curated"}</button></div>
          <table className="data">
            <thead><tr><th>Source</th><th>Configured</th><th>Enabled</th><th>Last run</th><th>Last success</th><th>Records</th><th>Error</th><th></th></tr></thead>
            <tbody>{sources.map((s) => (
              <tr key={s.id}>
                <td className="font-medium">{s.name}<div className="text-[11px] text-[var(--text-3)]">{s.kind}{s.liveCapable ? " · live-capable" : ""}</div></td>
                <td>{s.configured ? "✓" : <span className="text-[var(--text-3)]">missing key</span>}</td>
                <td>{s.enabled ? "✓" : "—"}</td>
                <td className="text-[12px]">{s.lastRunAt ? new Date(s.lastRunAt).toLocaleString() : "—"}</td>
                <td className="text-[12px]">{s.lastSuccessAt ? new Date(s.lastSuccessAt).toLocaleString() : "—"}</td>
                <td className="num">{s.recordsLastRun ?? "—"}</td>
                <td className="text-[11px] text-rose-300 max-w-xs">{s.lastError || ""}</td>
                <td><button className="btn !py-1" disabled={running || !s.configured} onClick={() => refresh([s.id])}>Run</button></td>
              </tr>
            ))}</tbody>
          </table>
          {log.length > 0 && <pre className="mt-3 panel-2 p-3 text-[11px] font-mono max-h-64 overflow-auto scroll-thin whitespace-pre-wrap">{log.join("\n")}</pre>}
        </section>
      )}

      {tab === "Scoring" && settings && <WeightsEditor weights={settings.weights} onSave={(w) => saveSettings({ weights: w })} />}

      {tab === "Refresh" && settings && (
        <section className="panel p-4">
          <h2 className="label mb-3">Refresh intervals</h2>
          <p className="text-[12px] text-[var(--text-3)] mb-3">The scheduler (ENABLE_SCHEDULER=1, or /api/cron) runs a source only after its interval has elapsed. Keep intervals within each provider&apos;s terms — minimum 15 minutes.</p>
          <table className="data">
            <thead><tr><th>Source</th><th>Enabled</th><th>Interval (minutes)</th></tr></thead>
            <tbody>{sources.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td><input type="checkbox" defaultChecked={s.enabled} onChange={(e) => saveSettings({ sourceOverrides: { [s.id]: { enabled: e.target.checked } } } as never)} /></td>
                <td><input type="number" min={15} className="input w-28 num" defaultValue={s.refreshMinutes} onBlur={(e) => +e.target.value !== s.refreshMinutes && saveSettings({ sourceOverrides: { [s.id]: { refreshMinutes: Math.max(15, +e.target.value) } } } as never)} /></td>
              </tr>
            ))}</tbody>
          </table>
          <label className="flex items-center gap-2 mt-4 text-[13px]"><input type="checkbox" defaultChecked={settings.showModerateByDefault} onChange={(e) => saveSettings({ showModerateByDefault: e.target.checked })} /> Show moderate-activity venues on the map by default</label>
          <label className="flex items-center gap-2 mt-2 text-[13px]">Mark datasets stale after <input type="number" className="input w-20 num" defaultValue={settings.staleAfterHours} onBlur={(e) => saveSettings({ staleAfterHours: Math.max(1, +e.target.value) })} /> hours</label>
        </section>
      )}

      {tab === "Coverage" && settings && (
        <section className="panel p-4">
          <h2 className="label mb-3">Geographic coverage</h2>
          {(["dc", "nj", "ny"] as const).map((r) => (
            <label key={r} className="flex items-center gap-2 text-[13px] mb-1">
              <input type="checkbox" checked={settings.enabledRegions.includes(r)} onChange={(e) => { const next = e.target.checked ? [...settings.enabledRegions, r] : settings.enabledRegions.filter((x) => x !== r); if (next.length) saveSettings({ enabledRegions: next }); }} />
              {r === "dc" ? "Washington, D.C. metro" : r === "nj" ? "New Jersey" : "New York City"}
            </label>
          ))}
          <p className="text-[12px] text-[var(--text-3)] mt-3">To add a city: add a region and its areas in <code>lib/regions.ts</code>, then run <code>npm run ingest -- --only=osm</code>. See docs/ADMIN_GUIDE.md.</p>
        </section>
      )}

      {tab === "Verification" && (
        <section className="panel p-4 space-y-5">
          <div>
            <h2 className="label mb-2">Organizations</h2>
            <table className="data"><thead><tr><th>Name</th><th>Website</th><th>iCal feed URL</th><th>Status</th></tr></thead>
              <tbody>{olist.map((o) => (
                <tr key={o.id}>
                  <td>{o.name}</td>
                  <td><a className="text-blue-300 text-[12px]" href={o.website} target="_blank" rel="noreferrer">{o.website.replace(/^https?:\/\//, "")}</a></td>
                  <td><input className="input w-64 text-[12px]" placeholder="https://…/calendar.ics" defaultValue={o.calendarIcsUrl || ""} onBlur={(e) => e.target.value !== (o.calendarIcsUrl || "") && patchOrg(o.id, { calendarIcsUrl: e.target.value })} /></td>
                  <td><button className={`btn !py-1 ${o.verified ? "!border-emerald-500/50" : ""}`} onClick={() => patchOrg(o.id, { verified: !o.verified })}>{o.verified ? "✓ Verified" : "Mark verified"}</button></td>
                </tr>
              ))}</tbody></table>
          </div>
          <div>
            <div className="flex justify-between items-center mb-2"><h2 className="label">Venues</h2><input className="input w-64" placeholder="Filter venues…" value={vq} onChange={(e) => setVq(e.target.value)} /></div>
            <div className="max-h-[480px] overflow-auto scroll-thin">
              <table className="data"><thead><tr><th>Name</th><th>Address</th><th>Source</th><th>Verify</th><th>Visibility</th></tr></thead>
                <tbody>{vlist.filter((v) => !vq || v.name.toLowerCase().includes(vq.toLowerCase())).slice(0, 300).map((v) => (
                  <tr key={v.id} className={v.hidden ? "opacity-50" : ""}>
                    <td>{v.name}</td><td className="text-[12px] text-[var(--text-2)]">{v.address}</td>
                    <td className="text-[11px]">{v.provenance[0]?.sourceUrl ? <a href={v.provenance[0].sourceUrl} target="_blank" rel="noreferrer" className="text-blue-300">{v.provenance[0].source}</a> : v.provenance[0]?.source}</td>
                    <td><button className="btn !py-1" onClick={() => patchVenue(v.id, { verified: !v.verified })}>{v.verified ? "✓ Verified" : "Verify"}</button></td>
                    <td><button className="btn !py-1" onClick={() => patchVenue(v.id, { hidden: !v.hidden })}>{v.hidden ? "Unhide" : "Hide (closed/irrelevant)"}</button></td>
                  </tr>
                ))}</tbody></table>
            </div>
          </div>
        </section>
      )}

      {tab === "Duplicates" && (
        <section className="panel p-4">
          <h2 className="label mb-2">Possible duplicates</h2>
          <p className="text-[12px] text-[var(--text-3)] mb-3">Same-source duplicates and cross-source matches within 60 m with similar names are merged automatically at ingestion. These pairs are close but were not auto-merged.</p>
          {dups.length === 0 && <p className="text-[13px] text-[var(--text-3)]">No candidates.</p>}
          <table className="data"><tbody>{dups.map((p) => (
            <tr key={p.a.id + p.b.id}>
              <td>{p.a.name}<div className="text-[11px] text-[var(--text-3)]">{p.a.address} · {p.a.source}</div></td>
              <td>{p.b.name}<div className="text-[11px] text-[var(--text-3)]">{p.b.address} · {p.b.source}</div></td>
              <td className="text-[12px] num">{p.distance} m<div className="text-[11px] text-[var(--text-3)]">{p.reason}</div></td>
              <td className="space-x-1 whitespace-nowrap">
                <button className="btn !py-1" onClick={() => patchVenue(p.b.id, { mergeInto: p.a.id })}>Keep left</button>
                <button className="btn !py-1" onClick={() => patchVenue(p.a.id, { mergeInto: p.b.id })}>Keep right</button>
                <button className="btn !py-1" onClick={() => setDups((d) => d.filter((x) => x !== p))}>Not a duplicate</button>
              </td>
            </tr>
          ))}</tbody></table>
        </section>
      )}

      {tab === "Errors & freshness" && settings && (
        <section className="panel p-4">
          <h2 className="label mb-2">Data freshness</h2>
          <table className="data"><thead><tr><th>Source</th><th>Age of last success</th><th>Interval</th><th>State</th></tr></thead>
            <tbody>{sources.map((s) => {
              const age = s.lastSuccessAt ? (Date.now() - new Date(s.lastSuccessAt).getTime()) / 60000 : null;
              const stale = age != null && age > Math.max(s.refreshMinutes * 2, settings.staleAfterHours * 60);
              return (
                <tr key={s.id}><td>{s.name}</td><td className="num">{age == null ? "never" : age < 120 ? `${Math.round(age)} min` : age < 2880 ? `${Math.round(age / 60)} h` : `${Math.round(age / 1440)} d`}</td>
                  <td className="num">{Math.round(s.refreshMinutes / 60)} h</td>
                  <td>{s.lastError ? <span className="text-rose-300 text-[12px]">Error: {s.lastError}</span> : !s.configured ? <span className="text-[var(--text-3)] text-[12px]">Not configured</span> : stale ? <span className="text-amber-300">Stale</span> : age == null ? "Not run" : <span className="text-emerald-300">Fresh</span>}</td></tr>
              );
            })}</tbody></table>
          <p className="text-[12px] text-[var(--text-3)] mt-3">Historical trend snapshots are written after every ingestion run — see Analytics → Area Opportunity Score over time.</p>
        </section>
      )}
    </div>
  );
}

function WeightsEditor({ weights, onSave }: { weights: ScoreWeights; onSave: (w: ScoreWeights) => void }) {
  const [w, setW] = useState(weights);
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  const labels: Record<keyof ScoreWeights, string> = { footTraffic: "Public foot traffic", events: "Event activity", popularity: "Venue popularity", culturalRelevance: "Korean cultural/community relevance", youngAdult: "Young-adult-oriented programming", recurring: "Recurring social activities" };
  return (
    <section className="panel p-4 max-w-2xl">
      <h2 className="label mb-3">Social Activity Score weights</h2>
      {(Object.keys(labels) as (keyof ScoreWeights)[]).map((k) => (
        <div key={k} className="grid grid-cols-[1fr_180px_48px] gap-3 items-center mb-2 text-[13px]">
          <span>{labels[k]}</span>
          <input type="range" min={0} max={50} value={w[k]} onChange={(e) => setW({ ...w, [k]: +e.target.value })} />
          <span className="num text-right">{total ? Math.round((w[k] / total) * 100) : 0}%</span>
        </div>
      ))}
      <p className="text-[12px] text-[var(--text-3)] mt-2">Weights are relative (normalized to 100%). Components without data are excluded and lower the coverage factor.</p>
      <div className="flex gap-2 mt-3">
        <button className="btn btn-primary" onClick={() => onSave(w)}>Save weights</button>
        <button className="btn" onClick={() => setW({ footTraffic: 30, events: 20, popularity: 15, culturalRelevance: 15, youngAdult: 10, recurring: 10 })}>Reset to defaults</button>
      </div>
    </section>
  );
}
