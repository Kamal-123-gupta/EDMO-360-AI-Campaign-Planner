import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import {
  Activity, ArrowLeft, ArrowRight, BarChart3, Bell, Check, CheckCircle2,
  ChevronRight, Circle, LayoutDashboard, Megaphone, Menu, Plus, Rocket,
  Search, ShieldCheck, UserCircle, Users, WandSparkles, X
} from "lucide-react";

interface User { id: string; name: string; email: string; role: "marketing" | "advisor" }
interface Brief { eventType: string; program: string; title: string; date: string; time: string; audience: string; goal: number; budget: number }
interface Recommendation { id: string; channel: string; objective: string; audience: string; reason: string; budget: number; costPerRegistration: number; estimatedRegistrations: number; selected: boolean }
interface Asset { id: string; campaignId: string; channel: string; type: "ad" | "landing" | "form"; content: Record<string, unknown>; approved: boolean; updatedAt: string }
interface Campaign { id: string; brief: Brief; status: string; planApproved: boolean; recommendations: Recommendation[]; assets: Asset[]; launchedAt?: string; createdAt: string; updatedAt: string }
interface Audit { id: string; user: string; role: string; action: string; campaignId: string; timestamp: string; details: Record<string, unknown> }

const tokenKey = "edmo_token";
const userKey = "edmo_user";
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function api(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem(tokenKey);
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body.data;
}

function App() {
  const [user, setUser] = useState<User | null>(() => {
    try { return JSON.parse(localStorage.getItem(userKey) || "null"); } catch { return null; }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return <Login onLogin={(u, token) => { localStorage.setItem(tokenKey, token); localStorage.setItem(userKey, JSON.stringify(u)); setUser(u); }} />;

  function logout() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
    setUser(null);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand"><div className="brand-mark">E</div><div><strong>EDMO 360</strong><span>Connected University</span></div></div>
        <nav className="side-nav">
          <NavLink to="/" end><LayoutDashboard size={18}/>Overview</NavLink>
          {user.role === "marketing" && <>
            <NavLink to="/planner"><WandSparkles size={18}/>Campaign Planner</NavLink>
            <NavLink to="/assets"><Megaphone size={18}/>Creative Assets</NavLink>
            <NavLink to="/audit"><Activity size={18}/>Activity & Audit</NavLink>
          </>}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{user.name.split(" ").map((n) => n[0]).join("")}</div>
          <div><strong>{user.name}</strong><span>{user.role === "marketing" ? "Marketing User" : "Admissions Advisor"}</span></div>
          <button onClick={logout} title="Sign out"><ArrowLeft size={16}/></button>
        </div>
      </aside>
      {sidebarOpen && <button className="scrim" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)}><Menu size={20}/></button>
          <div className="breadcrumbs"><span>Connected University</span><ChevronRight size={14}/><strong>Campaign planner</strong></div>
          <div className="top-actions">
            <button className="icon-button"><Search size={18}/></button>
            <button className="icon-button notification"><Bell size={18}/><i /></button>
            <div className="top-avatar">{user.name.split(" ").map((n) => n[0]).join("")}</div>
          </div>
        </header>
        <Routes>
          <Route path="/" element={<Overview user={user}/>} />
          {user.role === "marketing" ? <>
            <Route path="/planner" element={<Planner user={user}/>} />
            <Route path="/assets" element={<Assets />} />
            <Route path="/audit" element={<Audit />} />
          </> : <Route path="*" element={<AccessDenied />} />}
        </Routes>
      </main>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (u: User, token: string) => void }) {
  const [account, setAccount] = useState("marketing");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      onLogin(body.data.user, body.data.token);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in"); }
    finally { setLoading(false); }
  }
  return (
    <div className="login-page">
      <div className="login-brand"><div className="brand-mark large">E</div><div><strong>EDMO 360</strong><span>Campaign Planner</span></div></div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-icon"><ShieldCheck size={24}/></div>
        <h1>Welcome back</h1>
        <p>Select a demo account to open the workspace.</p>
        <label>Demo account</label>
        <div className="account-options">
          <button type="button" className={account === "marketing" ? "active" : ""} onClick={() => setAccount("marketing")}><div className="avatar">AM</div><div><strong>Alex Morgan</strong><span>Marketing User</span></div>{account === "marketing" && <Check size={16}/>}</button>
          <button type="button" className={account === "advisor" ? "active" : ""} onClick={() => setAccount("advisor")}><div className="avatar advisor">JL</div><div><strong>Jordan Lee</strong><span>Admissions Advisor</span></div>{account === "advisor" && <Check size={16}/>}</button>
        </div>
        {error && <div className="alert error">{error}</div>}
        <button className="primary full" disabled={loading}>{loading ? "Signing in…" : "Continue to workspace"}<ArrowRight size={16}/></button>
      </form>
      <span className="login-footer">Fictional institution · Connected University</span>
    </div>
  );
}

function Page({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return <div className="page"><div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions}</div>{children}</div>;
}

function Overview({ user }: { user: User }) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [logs, setLogs] = useState<Audit[]>([]);
  const navigate = useNavigate();
  useEffect(() => { api("/api/campaigns").then(setCampaigns).catch(() => setCampaigns([])); api("/api/audit-logs").then(setLogs).catch(() => setLogs([])); }, []);
  const draft = campaigns.filter((c) => c.status !== "Launched" && c.status !== "Ready to Launch").length;
  const approved = campaigns.filter((c) => c.planApproved).length;
  const launched = campaigns.filter((c) => c.status === "Launched").length;
  const budget = campaigns.reduce((sum, c) => sum + c.recommendations.filter((r) => r.selected).reduce((s, r) => s + r.budget, 0), 0);
  const registrations = campaigns.reduce((sum, c) => sum + c.recommendations.filter((r) => r.selected).reduce((s, r) => s + r.estimatedRegistrations, 0), 0);

  if (user.role === "advisor") return <AccessDenied />;
  return (
    <Page title="Campaign overview" description="Plan, review and launch Connected University campaigns."
      actions={<button className="primary" onClick={() => navigate("/planner")}><Plus size={16}/>New campaign</button>}>
      <div className="metrics">
        <Metric label="Total campaigns" value={campaigns.length} icon={<Megaphone/>}/>
        <Metric label="Draft campaigns" value={draft} icon={<Circle/>}/>
        <Metric label="Pending approvals" value={campaigns.filter((c) => c.status === "Assets Ready").length} icon={<ShieldCheck/>}/>
        <Metric label="Launched" value={launched} icon={<Rocket/>}/>
        <Metric label="Planned budget" value={`$${budget.toLocaleString()}`} icon={<BarChart3/>}/>
        <Metric label="Est. registrations" value={registrations.toLocaleString()} icon={<Users/>}/>
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading"><div><h2>Campaign performance</h2><p>Estimated registrations by channel</p></div><span className="status neutral">Current plans</span></div>
          <BarChart campaigns={campaigns}/>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest workspace actions</p></div></div>
          <div className="activity-list">{logs.slice(0, 6).map((log) => <div className="activity-item" key={log.id}><div className="activity-dot"><Check size={12}/></div><div><strong>{log.action}</strong><span>{log.user} · {new Date(log.timestamp).toLocaleString()}</span></div></div>)}
          {logs.length === 0 && <div className="empty-compact">No activity yet. Create a campaign to begin.</div>}</div>
        </section>
      </div>
    </Page>
  );
}

function Metric({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  return <div className="metric"><div className="metric-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>;
}

function BarChart({ campaigns }: { campaigns: Campaign[] }) {
  const totals = useMemo(() => {
    const map = new Map<string, number>();
    campaigns.forEach((c) => c.recommendations.filter((r) => r.selected).forEach((r) => map.set(r.channel, (map.get(r.channel) || 0) + r.estimatedRegistrations)));
    return [...map.entries()].slice(0, 6);
  }, [campaigns]);
  const max = Math.max(...totals.map((x) => x[1]), 100);
  return <div className="bar-chart">{totals.length ? totals.map(([name, value]) => <div className="bar-row" key={name}><span>{name}</span><div><i style={{ width: `${Math.max(6, value / max * 100)}%` }}/></div><strong>{value}</strong></div>) : <div className="empty-chart"><BarChart3 size={28}/><span>Campaign estimates will appear here</span></div>}</div>;
}

function Planner({ user }: { user: User }) {
  const [step, setStep] = useState(1);
  const [brief, setBrief] = useState<Brief>({
    eventType: "Webinar", program: "Online MBA", title: "Discover Your Future with Connected University",
    date: "2027-01-14", time: "18:00", audience: "Prospective MBA students", goal: 500, budget: 4000
  });
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function createCampaign() {
    setSaving(true); setError("");
    try {
      const created = await api("/api/campaigns", { method: "POST", body: JSON.stringify(brief) });
      const recs = await api(`/api/campaigns/${created.id}/recommendations`, { method: "POST" });
      setCampaign({ ...created, recommendations: recs }); setStep(2);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create campaign"); }
    finally { setSaving(false); }
  }
  async function updateRecommendations(recs: Recommendation[]) {
    if (!campaign) return;
    try {
      const saved = await api(`/api/campaigns/${campaign.id}/recommendations`, { method: "PUT", body: JSON.stringify({ recommendations: recs }) });
      setCampaign({ ...campaign, recommendations: saved });
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save budget"); }
  }
  async function approvePlan() {
    if (!campaign) return;
    setError("");
    try { const updated = await api(`/api/campaigns/${campaign.id}/approve-plan`, { method: "POST" }); setCampaign(updated); setStep(3); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to approve plan"); }
  }
  async function generateAssets() {
    if (!campaign) return;
    setError("");
    try { await api(`/api/campaigns/${campaign.id}/generate-assets`, { method: "POST" }); setStep(4); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to generate assets"); }
  }

  const selected = campaign?.recommendations.filter((r) => r.selected) ?? [];
  const selectedBudget = selected.reduce((sum, r) => sum + r.budget, 0);
  const totalRegistrations = selected.reduce((sum, r) => sum + r.estimatedRegistrations, 0);

  return (
    <Page title="Create campaign" description="Turn an event brief into an approval-ready campaign plan."
      actions={<div className="plan-badge"><ShieldCheck size={15}/>{user.role === "marketing" ? "Marketing workspace" : "Restricted"}</div>}>
      <div className="stepper">
        {["Event brief", "Recommendations", "Plan approval", "Creative assets"].map((label, i) => <div className={step >= i + 1 ? "active" : ""} key={label}><span>{step > i + 1 ? <Check size={14}/> : i + 1}</span><strong>{label}</strong></div>)}
      </div>
      {error && <div className="alert error">{error}</div>}
      {step === 1 && <BriefForm brief={brief} setBrief={setBrief} onContinue={createCampaign} saving={saving}/>}
      {step === 2 && campaign && <Recommendations campaign={campaign} update={updateRecommendations} onBack={() => setStep(1)} onApprove={approvePlan} />}
      {step === 3 && <div className="approval-state"><div className="success-mark"><CheckCircle2 size={28}/></div><h2>Campaign plan approved</h2><p>{selected.length} channels approved · ${selectedBudget.toLocaleString()} allocated · {totalRegistrations} estimated registrations</p><button className="primary" onClick={generateAssets}><WandSparkles size={16}/>Generate creative assets</button></div>}
      {step === 4 && campaign && <AssetsCampaign campaignId={campaign.id} onComplete={() => setStep(4)} />}
    </Page>
  );
}

function BriefForm({ brief, setBrief, onContinue, saving }: { brief: Brief; setBrief: (b: Brief) => void; onContinue: () => void; saving: boolean }) {
  const update = (key: keyof Brief, value: string | number) => setBrief({ ...brief, [key]: value });
  return <div className="form-layout">
    <section className="panel form-panel">
      <div className="panel-heading"><div><h2>Event brief</h2><p>Define the campaign objective and audience.</p></div><span className="status neutral">Draft</span></div>
      <div className="form-grid">
        <Field label="Event type"><select value={brief.eventType} onChange={(e) => update("eventType", e.target.value)}><option>Webinar</option><option>Open House</option><option>Information Session</option><option>Application Workshop</option></select></Field>
        <Field label="Academic program"><select value={brief.program} onChange={(e) => update("program", e.target.value)}><option>Online MBA</option><option>MS Computer Science</option><option>BS Business Administration</option><option>Master of Education</option></select></Field>
        <Field label="Event title" span><input value={brief.title} onChange={(e) => update("title", e.target.value)} placeholder="e.g. Discover Your Future"/></Field>
        <Field label="Event date"><input type="date" value={brief.date} onChange={(e) => update("date", e.target.value)}/></Field>
        <Field label="Event time"><input type="time" value={brief.time} onChange={(e) => update("time", e.target.value)}/></Field>
        <Field label="Target audience" span><input value={brief.audience} onChange={(e) => update("audience", e.target.value)} placeholder="Prospective graduate students"/></Field>
        <Field label="Registration goal"><div className="input-prefix"><span>People</span><input type="number" min="1" value={brief.goal} onChange={(e) => update("goal", Number(e.target.value))}/></div></Field>
        <Field label="Paid marketing budget"><div className="input-prefix"><span>$</span><input type="number" min="0" value={brief.budget} onChange={(e) => update("budget", Number(e.target.value))}/></div></Field>
      </div>
    </section>
    <aside className="brief-summary"><h3>Campaign summary</h3><Summary label="Institution" value="Connected University"/><Summary label="Event" value={brief.title}/><Summary label="Date" value={brief.date ? new Date(`${brief.date}T12:00`).toLocaleDateString() : "Not set"}/><Summary label="Goal" value={`${brief.goal} registrations`}/><Summary label="Budget" value={`$${brief.budget.toLocaleString()}`}/><button className="primary full" onClick={onContinue} disabled={saving || !brief.title || !brief.date}>{saving ? "Generating…" : "Generate recommendations"}<ArrowRight size={16}/></button></aside>
  </div>;
}

function Field({ label, span, children }: { label: string; span?: boolean; children: ReactNode }) {
  return <label className={`field ${span ? "span" : ""}`}><span>{label}</span>{children}</label>;
}
function Summary({ label, value }: { label: string; value: string }) { return <div className="summary-row"><span>{label}</span><strong>{value}</strong></div>; }

function Recommendations({ campaign, update, onBack, onApprove }: { campaign: Campaign; update: (r: Recommendation[]) => void; onBack: () => void; onApprove: () => void }) {
  const selected = campaign.recommendations.filter((r) => r.selected);
  const selectedBudget = selected.reduce((sum, r) => sum + r.budget, 0);
  const registrations = selected.reduce((sum, r) => sum + r.estimatedRegistrations, 0);
  const percent = campaign.brief.goal ? Math.min(100, Math.round(registrations / campaign.brief.goal * 100)) : 0;
  function change(rec: Recommendation, patch: Partial<Recommendation>) { update(campaign.recommendations.map((r) => r.id === rec.id ? { ...r, ...patch, estimatedRegistrations: patch.budget !== undefined ? Math.floor(patch.budget / r.costPerRegistration) : r.estimatedRegistrations } : r)); }
  return <div className="recommendations-layout">
    <div className="recommendation-grid">{campaign.recommendations.map((rec) => <article className={`recommendation-card ${rec.selected ? "selected" : ""}`} key={rec.id}>
      <label className="check"><input type="checkbox" checked={rec.selected} onChange={(e) => change(rec, { selected: e.target.checked })}/><i>{rec.selected && <Check size={12}/>}</i></label>
      <div className="channel-icon">{rec.channel.charAt(0)}</div>
      <div className="recommendation-main"><h3>{rec.channel}</h3><span>{rec.objective}</span><p>{rec.reason}</p></div>
      <div className="rec-metrics"><div><span>Audience</span><strong>{rec.audience}</strong></div><div><span>Est. cost / registration</span><strong>${rec.costPerRegistration}</strong></div></div>
      <div className="allocation"><label>Allocated budget<div className="input-prefix"><span>$</span><input type="number" min="0" value={rec.budget} onChange={(e) => change(rec, { budget: Number(e.target.value) })}/></div></label><div className="estimate"><span>Est. registrations</span><strong>{rec.estimatedRegistrations}</strong></div></div>
    </article>)}</div>
    <aside className="allocation-card"><h3>Plan summary</h3><div className="goal-ring" style={{ "--progress": `${percent * 3.6}deg` } as React.CSSProperties}><div><strong>{percent}%</strong><span>of goal</span></div></div><Summary label="Selected budget" value={`$${selectedBudget.toLocaleString()}`}/><Summary label="Remaining" value={`$${Math.max(0, campaign.brief.budget - selectedBudget).toLocaleString()}`}/><Summary label="Est. registrations" value={registrations.toLocaleString()}/><Summary label="Registration goal" value={campaign.brief.goal.toLocaleString()}/><div className="action-row"><button className="secondary" onClick={onBack}><ArrowLeft size={16}/>Back</button><button className="primary" onClick={onApprove} disabled={selected.length === 0}>Approve plan<ArrowRight size={16}/></button></div></aside>
  </div>;
}

function Assets() {
  return <AssetsPage />;
}

function AssetsCampaign({ campaignId, onComplete }: { campaignId: string; onComplete: () => void }) {
  void onComplete;
  return <AssetsPage campaignId={campaignId}/>;
}

function AssetsPage({ campaignId }: { campaignId?: string } = {}) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedId, setSelectedId] = useState(campaignId);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState("");
  const [launchOpen, setLaunchOpen] = useState(false);
  const [launched, setLaunched] = useState<string[] | null>(null);

  useEffect(() => { api("/api/campaigns").then((data: Campaign[]) => { setCampaigns(data); if (!selectedId) setSelectedId(data.find((c) => c.status !== "Draft")?.id ?? data[0]?.id); }).catch(() => setCampaigns([])); }, []);
  useEffect(() => { if (!selectedId) return; api(`/api/campaigns/${selectedId}/assets`).then(setAssets).catch(() => setAssets([])); }, [selectedId]);

  async function refresh() { if (selectedId) setAssets(await api(`/api/campaigns/${selectedId}/assets`)); }
  async function approve(asset: Asset) { setError(""); try { await api(`/api/assets/${asset.id}/approve`, { method: "POST" }); await refresh(); } catch (err) { setError(err instanceof Error ? err.message : "Approval failed"); } }
  async function regenerate(asset: Asset) { setError(""); try { await api(`/api/assets/${asset.id}/regenerate`, { method: "POST" }); await refresh(); } catch (err) { setError(err instanceof Error ? err.message : "Regeneration failed"); } }
  async function edit(asset: Asset) { const headline = asset.type === "ad" ? window.prompt("Edit asset JSON", JSON.stringify(asset.content, null, 2)) : null; if (!headline) return; try { await api(`/api/assets/${asset.id}`, { method: "PUT", body: JSON.stringify({ content: JSON.parse(headline) }) }); await refresh(); } catch (err) { setError(err instanceof Error ? err.message : "Invalid asset JSON"); } }
  async function launch() { setError(""); try { const result = await api(`/api/campaigns/${selectedId}/launch`, { method: "POST" }); setLaunched(result.launchedChannels); setLaunchOpen(false); } catch (err) { setError(err instanceof Error ? err.message : "Launch blocked"); } }

  const campaign = campaigns.find((c) => c.id === selectedId);
  const allApproved = assets.length > 0 && assets.every((a) => a.approved);
  return <Page title="Creative assets" description="Review, edit and approve channel-ready campaign assets."
    actions={<select className="campaign-select" value={selectedId || ""} onChange={(e) => setSelectedId(e.target.value)}><option value="">Select campaign</option>{campaigns.map((c) => <option value={c.id} key={c.id}>{c.brief.title}</option>)}</select>}>
    {launched ? <div className="launch-success"><div className="success-mark"><Rocket size={26}/></div><h2>Campaigns launched</h2><p>Simulated launch complete. No advertisements were sent to external platforms.</p><div className="launched-channels">{launched.map((channel) => <span key={channel}><CheckCircle2 size={14}/>{channel}</span>)}</div></div> : <>
      {error && <div className="alert error">{error}</div>}
      <div className="assets-toolbar"><div><strong>{assets.length}</strong> required assets</div><div className="approval-count">{assets.filter((a) => a.approved).length}/{assets.length} approved</div><button className="primary" disabled={!allApproved || !campaign?.planApproved} onClick={() => setLaunchOpen(true)}><Rocket size={16}/>Review launch</button></div>
      <div className="asset-grid">{assets.map((asset) => <article className="asset-card" key={asset.id}>
        <div className="asset-heading"><div><span>{asset.type === "ad" ? "Ad copy" : asset.type === "landing" ? "Landing page" : "Registration form"}</span><h3>{asset.channel}</h3></div><span className={`status ${asset.approved ? "approved" : "pending"}`}>{asset.approved ? "Approved" : "Pending review"}</span></div>
        <pre className="asset-preview">{JSON.stringify(asset.content, null, 2)}</pre>
        <div className="asset-actions"><button className="secondary" onClick={() => edit(asset)}>Edit</button><button className="secondary" onClick={() => regenerate(asset)}>Regenerate</button><button className="approve-button" disabled={asset.approved} onClick={() => approve(asset)}><Check size={15}/>{asset.approved ? "Approved" : "Approve"}</button></div>
      </article>)}</div>
      {assets.length === 0 && <div className="empty-state"><WandSparkles size={30}/><h3>No assets to review</h3><p>Create and approve a campaign plan first.</p></div>}
    </>}
    {launchOpen && <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setLaunchOpen(false)}><div className="modal"><button className="modal-close" onClick={() => setLaunchOpen(false)}><X size={18}/></button><div className="modal-icon"><Rocket size={22}/></div><h2>Confirm campaign launch</h2><p>You are about to launch {campaign?.recommendations.filter((r) => r.selected).length || 0} campaigns for {campaign?.brief.title}. This is a simulated launch.</p><div className="modal-channels">{campaign?.recommendations.filter((r) => r.selected).map((r) => <span key={r.id}><CheckCircle2 size={14}/>{r.channel}</span>)}</div><div className="action-row"><button className="secondary" onClick={() => setLaunchOpen(false)}>Cancel</button><button className="primary" onClick={launch}>Confirm launch<Rocket size={16}/></button></div></div></div>}
  </Page>;
}

function Audit() {
  const [logs, setLogs] = useState<Audit[]>([]);
  const [query, setQuery] = useState("");
  useEffect(() => { api("/api/audit-logs").then(setLogs).catch(() => setLogs([])); }, []);
  const filtered = logs.filter((log) => `${log.action} ${log.user} ${log.campaignId}`.toLowerCase().includes(query.toLowerCase()));
  return <Page title="Activity & audit" description="A persistent record of workspace approvals, edits and launches."
    actions={<div className="search-box"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter activity"/></div>}>
    <section className="panel audit-panel"><table><thead><tr><th>User</th><th>Action</th><th>Campaign</th><th>Time</th><th>Details</th></tr></thead><tbody>{filtered.map((log) => <tr key={log.id}><td><div className="table-user"><div className="avatar small">{log.user.split(" ").map((n) => n[0]).join("")}</div><div><strong>{log.user}</strong><span>{log.role}</span></div></div></td><td><span className="action-label">{log.action}</span></td><td className="mono">{log.campaignId}</td><td>{new Date(log.timestamp).toLocaleString()}</td><td className="details-cell">{Object.entries(log.details).map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`).join(" · ")}</td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-state"><Activity size={28}/><h3>No matching activity</h3></div>}</section>
  </Page>;
}

function AccessDenied() { return <div className="access-denied"><div><ShieldCheck size={30}/></div><h1>Planning access restricted</h1><p>Your Admissions Advisor role does not have permission to use the campaign planner.</p></div>; }

export default App;
