import React, { useEffect, useMemo, useState } from "react";

/**
 * Family Fantasy Football App — Dark Mode
 * - No passwords; header has "Current user" switcher
 * - Private rankings (only current user's list is shown)
 * - Tyler must approve trades
 * - Customizable draft order
 * - History tab for last 8 seasons
 * - Diagnostics tests in Settings
 */

const PLAYERS = ["Gayle", "CJ", "Guy", "Tyler"];
const TEAMS = [
  "49ers","Bears","Bengals","Bills","Broncos","Browns","Buccaneers","Cardinals",
  "Chargers","Chiefs","Colts","Commanders","Cowboys","Dolphins","Eagles","Falcons",
  "Giants","Jaguars","Jets","Lions","Packers","Panthers","Patriots","Raiders",
  "Rams","Ravens","Saints","Seahawks","Steelers","Texans","Titans","Vikings",
];

const TOTAL_ROUNDS = 8;
const TOTAL_WEEKS = 18;

const TEAM_CODES = {
  "49ers": "SF", Bears: "CHI", Bengals: "CIN", Bills: "BUF", Broncos: "DEN", Browns: "CLE", Buccaneers: "TB",
  Cardinals: "ARI", Chargers: "LAC", Chiefs: "KC", Colts: "IND", Commanders: "WAS", Cowboys: "DAL", Dolphins: "MIA",
  Eagles: "PHI", Falcons: "ATL", Giants: "NYG", Jaguars: "JAX", Jets: "NYJ", Lions: "DET", Packers: "GB",
  Panthers: "CAR", Patriots: "NE", Raiders: "LV", Rams: "LAR", Ravens: "BAL", Saints: "NO", Seahawks: "SEA",
  Steelers: "PIT", Texans: "HOU", Titans: "TEN", Vikings: "MIN",
};
const teamLogoUrl = (team) => `https://static.www.nfl.com/t_person_squared_mobile/f_auto/league/api/clubs/logos/${TEAM_CODES[team]}`;

const safeStorage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};

const defaultPickOrder = (players, rounds) => {
  const order = [];
  for (let r = 0; r < rounds; r++) {
    const round = r % 2 === 0 ? players : [...players].reverse();
    order.push(...round);
  }
  return order;
};
const emptyDrafted = Object.fromEntries(TEAMS.map((t) => [t, null]));

const createInitialState = () => ({
  draft: {
    pickOrder: defaultPickOrder([...PLAYERS], TOTAL_ROUNDS),
    currentPick: 0,
    drafted: { ...emptyDrafted },
    rankings: { Gayle: [], CJ: [], Guy: [], Tyler: [] },
    pickHistory: [],
  },
  weekly: {},
  trades: [],
  history: [],
  currentUser: "Tyler",
});

const STORAGE_KEY = "family-ff-app-v7";

const rankArray = (values) => {
  const idx = values.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
  const ranks = new Array(values.length).fill(0);
  let r = 1;
  for (let k = 0; k < idx.length; k++) {
    if (k > 0 && idx[k].v !== idx[k - 1].v) r = k + 1;
    ranks[idx[k].i] = r;
  }
  return ranks;
};

const scoreFromInputs = (inp) => {
  if (!inp || inp.pointsFor === "" || inp.pointsAgainst === "") return 0;
  const pf = Number(inp.pointsFor);
  const pa = Number(inp.pointsAgainst);
  let pts = 0;
  if (pf > pa) pts += 10; else if (pf === pa) pts += 5;
  if (pf >= 35) pts += 5;
  if (pf > pa && inp.isAway) pts += 2;
  if (pf - pa > 7) pts += 3;
  if (pa < 7) pts += 5;
  return pts;
};

const Button = ({ children, onClick, className = "", disabled = false, title }) => (
  <button title={title} disabled={disabled} onClick={onClick} className={`px-3 py-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-100 hover:bg-gray-700 transition disabled:opacity-50 ${className}`}>{children}</button>
);
const Select = ({ value, onChange, children, className = "" }) => (
  <select value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={`px-2 py-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-100 ${className}`}>{children}</select>
);
const TextInput = ({ value, onChange, placeholder, className = "", type = "text" }) => (
  <input type={type} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`px-3 py-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-100 placeholder-gray-400 ${className}`} />
);
const Section = ({ title, children }) => (
  <div className="mb-6"><h2 className="text-lg font-semibold mb-3 text-gray-100">{title}</h2><div className="bg-gray-900 border border-gray-700 rounded-2xl p-4">{children}</div></div>
);
const Pill = ({ children }) => (
  <span className="px-2 py-1 rounded-full text-xs bg-gray-800 border border-gray-700 text-gray-200">{children}</span>
);
const TeamBadge = ({ team }) => (
  <span className="inline-flex items-center gap-2"><img src={teamLogoUrl(team)} alt={`${team} logo`} className="w-6 h-6 rounded-md border border-gray-700 bg-gray-800" /><span>{team}</span></span>
);

export default function App() {
  const [state, setState] = useState(() => {
    const raw = safeStorage.get(STORAGE_KEY);
    if (!raw) return createInitialState();
    try { const parsed = JSON.parse(raw); return { ...createInitialState(), ...parsed }; } catch { return createInitialState(); }
  });

  useEffect(() => { safeStorage.set(STORAGE_KEY, JSON.stringify(state)); }, [state]);

  const [tab, setTab] = useState("draft");
  const setCurrentUser = (user) => setState((s) => ({ ...s, currentUser: user }));
  const currentUser = state.currentUser;

  // Derived scoring
  const weeklyTotals = useMemo(() => {
    const res = {};
    for (let w = 1; w <= TOTAL_WEEKS; w++) {
      const tmap = state.weekly[w] || {};
      const totals = { Gayle: 0, CJ: 0, Guy: 0, Tyler: 0 };
      TEAMS.forEach((team) => { const owner = state.draft.drafted[team]; if (!owner) return; totals[owner] += scoreFromInputs(tmap[team]); });
      res[w] = totals;
    }
    return res;
  }, [state.weekly, state.draft.drafted]);

  const weeklyRanks = useMemo(() => {
    const res = {};
    for (let w = 1; w <= TOTAL_WEEKS; w++) {
      const arr = PLAYERS.map((p) => (weeklyTotals[w]?.[p] || 0));
      const ranks = rankArray(arr);
      const rmap = { Gayle: 0, CJ: 0, Guy: 0, Tyler: 0 };
      PLAYERS.forEach((p, i) => (rmap[p] = ranks[i]));
      res[w] = rmap;
    }
    return res;
  }, [weeklyTotals]);

  const placementCounts = useMemo(() => {
    const counts = {
      Gayle: { first: 0, second: 0, third: 0, fourth: 0 },
      CJ: { first: 0, second: 0, third: 0, fourth: 0 },
      Guy: { first: 0, second: 0, third: 0, fourth: 0 },
      Tyler: { first: 0, second: 0, third: 0, fourth: 0 },
    };
    for (let w = 1; w <= TOTAL_WEEKS; w++) {
      const r = weeklyRanks[w]; if (!r) continue;
      for (const p of PLAYERS) {
        if (r[p] === 1) counts[p].first++;
        else if (r[p] === 2) counts[p].second++;
        else if (r[p] === 3) counts[p].third++;
        else if (r[p] === 4) counts[p].fourth++;
      }
    }
    return counts;
  }, [weeklyRanks]);

  const cumulativeTotals = useMemo(() => {
    const totals = { Gayle: 0, CJ: 0, Guy: 0, Tyler: 0 };
    for (let w = 1; w <= TOTAL_WEEKS; w++) PLAYERS.forEach((p) => (totals[p] += weeklyTotals[w]?.[p] || 0));
    return totals;
  }, [weeklyTotals]);

  const leagueWinnerByRule = useMemo(() => {
    const firsts = PLAYERS.map((p) => placementCounts[p].first);
    const maxFirsts = Math.max(...firsts);
    return PLAYERS.filter((p) => placementCounts[p].first === maxFirsts);
  }, [placementCounts]);

  // Draft actions
  const makePick = (team) => setState((prev) => {
    if (prev.draft.currentPick >= prev.draft.pickOrder.length) return prev;
    if (prev.draft.drafted[team]) return prev;
    const owner = prev.draft.pickOrder[prev.draft.currentPick];
    const drafted = { ...prev.draft.drafted, [team]: owner };
    const pickHistory = [...prev.draft.pickHistory, { pick: prev.draft.currentPick + 1, team, owner }];
    return { ...prev, draft: { ...prev.draft, drafted, pickHistory, currentPick: prev.draft.currentPick + 1 } };
  });

  const undoPick = () => setState((prev) => {
    const last = prev.draft.pickHistory[prev.draft.pickHistory.length - 1];
    if (!last) return prev;
    const drafted = { ...prev.draft.drafted, [last.team]: null };
    return { ...prev, draft: { ...prev.draft, drafted, pickHistory: prev.draft.pickHistory.slice(0, -1), currentPick: last.pick - 1 } };
  });

  const addToRanking = (p, team) => setState((prev) => {
    const list = prev.draft.rankings[p]; if (prev.currentUser !== p) return prev; if (list.includes(team)) return prev;
    return { ...prev, draft: { ...prev.draft, rankings: { ...prev.draft.rankings, [p]: [...list, team] } } };
  });

  const removeFromRanking = (p, team) => setState((prev) => {
    if (prev.currentUser !== p) return prev;
    return { ...prev, draft: { ...prev.draft, rankings: { ...prev.draft.rankings, [p]: prev.draft.rankings[p].filter((t) => t !== team) } } };
  });

  const moveRank = (p, team, dir) => setState((prev) => {
    if (prev.currentUser !== p) return prev;
    const arr = [...prev.draft.rankings[p]]; const i = arr.indexOf(team); const j = i + Number(dir);
    if (i < 0 || j < 0 || j >= arr.length) return prev; [arr[i], arr[j]] = [arr[j], arr[i]];
    return { ...prev, draft: { ...prev.draft, rankings: { ...prev.draft.rankings, [p]: arr } } };
  });

  const autoPickFromRanking = () => setState((prev) => {
    const owner = prev.draft.pickOrder[prev.draft.currentPick];
    const team = prev.draft.rankings[owner].find((t) => !prev.draft.drafted[t]);
    if (!team) return prev;
    const drafted = { ...prev.draft.drafted, [team]: owner };
    const pickHistory = [...prev.draft.pickHistory, { pick: prev.draft.currentPick + 1, team, owner }];
    return { ...prev, draft: { ...prev.draft, drafted, pickHistory, currentPick: prev.draft.currentPick + 1 } };
  });

  const setTeamWeekInput = (week, team, patch) => setState((prev) => {
    const w = Number(week) || 1;
    const weekMap = { ...(prev.weekly[w] || {}) };
    const cur = weekMap[team] || { opponent: "", isAway: false, pointsFor: "", pointsAgainst: "" };
    weekMap[team] = { ...cur, ...patch };
    return { ...prev, weekly: { ...prev.weekly, [w]: weekMap } };
  });

  const requestTrade = (team, to, note) => setState((prev) => {
    const from = prev.draft.drafted[team]; if (!from || from === to) return prev;
    const req = { id: `${Date.now()}-${team}`, when: new Date().toISOString(), from, to, team, status: "pending", note };
    return { ...prev, trades: [req, ...prev.trades] };
  });
  const approveTrade = (id) => setState((prev) => {
    if (prev.currentUser !== "Tyler") { alert("Only Tyler can approve trades"); return prev; }
    const req = prev.trades.find((t) => t.id === id); if (!req || req.status !== "pending") return prev;
    const drafted = { ...prev.draft.drafted, [req.team]: req.to };
    const trades = prev.trades.map((t) => (t.id === id ? { ...t, status: "approved" } : t));
    return { ...prev, draft: { ...prev.draft, drafted }, trades };
  });
  const rejectTrade = (id) => setState((prev) => {
    if (prev.currentUser !== "Tyler") { alert("Only Tyler can reject trades"); return prev; }
    return { ...prev, trades: prev.trades.map((t) => (t.id === id ? { ...t, status: "rejected" } : t)) };
  });

  const setPickOrderAt = (index, owner) => setState((prev) => {
    const i = Number(index);
    const arr = [...prev.draft.pickOrder]; if (!(i >= 0 && i < arr.length)) return prev; arr[i] = owner;
    return { ...prev, draft: { ...prev.draft, pickOrder: arr } };
  });
  const regenerateSnakeFromFirstRound = (firstRound) => setState((prev) => {
    const rounds = TOTAL_ROUNDS; const order = [];
    for (let r = 0; r < rounds; r++) { const round = r % 2 === 0 ? firstRound : [...firstRound].reverse(); order.push(...round); }
    return { ...prev, draft: { ...prev.draft, pickOrder: order, currentPick: 0, pickHistory: [] } };
  });

  const TabButton = ({ id, label }) => (
    <Button onClick={() => setTab(id)} className={`${tab === id ? "ring-2 ring-indigo-400" : ""} mr-2`}>{label}</Button>
  );

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Family Fantasy Football (Custom League)</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-400">Current user</span>
          <Select value={currentUser} onChange={(v) => setCurrentUser(v)}>
            {PLAYERS.map((p) => (<option key={p} value={p}>{p}</option>))}
          </Select>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center">
        <TabButton id="draft" label="Draft" />
        <TabButton id="weekly" label="Weekly Scoring" />
        <TabButton id="leaderboard" label="Leaderboard" />
        <TabButton id="trades" label="Trades" />
        <TabButton id="history" label="History" />
        <TabButton id="settings" label="Settings" />
      </div>

      {tab === "draft" && (
        <DraftTab
          state={state}
          currentUser={currentUser}
          makePick={makePick}
          undoPick={undoPick}
          addToRanking={addToRanking}
          removeFromRanking={removeFromRanking}
          moveRank={moveRank}
          autoPickFromRanking={autoPickFromRanking}
        />
      )}

      {tab === "weekly" && (
        <WeeklyTab weekly={state.weekly} setTeamWeekInput={setTeamWeekInput} drafted={state.draft.drafted} />
      )}

      {tab === "leaderboard" && (
        <LeaderboardTab
          weeklyTotals={weeklyTotals}
          weeklyRanks={weeklyRanks}
          cumulativeTotals={cumulativeTotals}
          placementCounts={placementCounts}
          leagueWinnerByRule={leagueWinnerByRule}
        />
      )}

      {tab === "trades" && (
        <TradesTab
          drafted={state.draft.drafted}
          trades={state.trades}
          requestTrade={requestTrade}
          approveTrade={approveTrade}
          rejectTrade={rejectTrade}
          currentUser={currentUser}
        />
      )}

      {tab === "history" && (
        <HistoryTab history={state.history} addSeasonWinner={(s, w) => setState((prev)=>({ ...prev, history: [{ season: s, winner: w }, ...prev.history].slice(0,8) }))} />
      )}

      {tab === "settings" && (
        <SettingsTab
          state={state}
          setState={setState}
          regenerateSnakeFromFirstRound={regenerateSnakeFromFirstRound}
          setPickOrderAt={setPickOrderAt}
        />
      )}

      <footer className="text-xs text-gray-400 mt-6">
        Built for: Gayle • CJ • Guy • Tyler — Draft {TOTAL_ROUNDS} rounds • {TOTAL_WEEKS} weeks — Dark mode
      </footer>
    </div>
  );
}

function DraftTab({ state, currentUser, makePick, undoPick, addToRanking, removeFromRanking, moveRank, autoPickFromRanking }) {
  const { draft } = state;
  const currentOwner = draft.pickOrder[draft.currentPick];
  const available = TEAMS.filter((t) => !draft.drafted[t]);
  const [teamSelect, setTeamSelect] = useState((available[0] || ""));

  useEffect(() => { setTeamSelect((prev) => (prev && !draft.drafted[prev] ? prev : (available[0] || ""))); }, [draft.drafted]);

  return (
    <div>
      <Section title="Make a Pick">
        <div className="flex flex-wrap items-center gap-2">
          <Pill>Pick #{draft.currentPick + 1}</Pill>
          <Pill>On the clock: {currentOwner ?? "—"}</Pill>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 items-center">
          <Select value={teamSelect} onChange={(v) => setTeamSelect(v)} className="min-w-[220px]">
            {available.map((t) => (<option key={t} value={t}>{t}</option>))}
          </Select>
          <Button onClick={() => teamSelect && makePick(teamSelect)} disabled={!teamSelect} className="bg-green-700 border-green-600">Draft Team</Button>
          <Button onClick={autoPickFromRanking} className="bg-indigo-700 border-indigo-600">Auto from Ranking</Button>
          <Button onClick={undoPick}>Undo</Button>
        </div>
      </Section>

      <Section title={`Your Pre-Draft Rankings (${currentUser})`}>
        <div className="rounded-xl border border-gray-700 p-3 bg-gray-900">
          <div className="flex gap-2 mb-2">
            <Select value="" onChange={(v) => v && addToRanking(currentUser, v)}>
              <option value="">Add team…</option>
              {TEAMS.filter((t) => !draft.rankings[currentUser].includes(t)).map((t) => (
                <option key={t} value={t} disabled={!!draft.drafted[t]}>{t} {draft.drafted[t] ? "(taken)" : ""}</option>
              ))}
            </Select>
          </div>
          {draft.rankings[currentUser].length === 0 && (<div className="text-sm text-gray-400">No preferences yet — add teams you want, then reorder.</div>)}
          <ol className="list-decimal ml-5">
            {draft.rankings[currentUser].map((t) => (
              <li key={t} className="flex items-center justify-between py-1">
                <span className={`flex items-center gap-2 ${draft.drafted[t] ? "line-through text-gray-500" : ""}`}>
                  <img src={teamLogoUrl(t)} alt="" className="w-5 h-5 rounded border border-gray-700" />{t}
                </span>
                <div className="flex gap-1">
                  <Button onClick={() => moveRank(currentUser, t, -1)} title="Move up">↑</Button>
                  <Button onClick={() => moveRank(currentUser, t, 1)} title="Move down">↓</Button>
                  <Button onClick={() => removeFromRanking(currentUser, t)} title="Remove">✕</Button>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="text-xs text-gray-500 mt-2">Only the selected user sees their list on this device.</div>
      </Section>

      <Section title="Drafted So Far">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-800"><th className="py-2 pr-4">Pick #</th><th className="py-2 pr-4">Owner</th><th className="py-2 pr-4">Team</th></tr>
            </thead>
            <tbody>
              {draft.pickOrder.map((p, idx) => {
                const entry = draft.pickHistory.find((h) => h.pick === idx + 1);
                return (
                  <tr key={idx} className={`border-b border-gray-800 ${idx === draft.currentPick ? "bg-gray-800/50" : ""}`}>
                    <td className="py-2 pr-4">{idx + 1}</td>
                    <td className="py-2 pr-4">{p}</td>
                    <td className="py-2 pr-4">{entry ? <TeamBadge team={entry.team} /> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

function WeeklyTab({ weekly, setTeamWeekInput, drafted }) {
  const [week, setWeek] = useState(1);
  const entry = (team) => (weekly[week]?.[team]) || { opponent: "", isAway: false, pointsFor: "", pointsAgainst: "" };
  return (
    <div>
      <Section title="Select Week">
        <div className="flex items-center gap-2">
          <Select value={week} onChange={(v) => setWeek(Number(v))}>{Array.from({ length: TOTAL_WEEKS }).map((_, i) => (<option key={i + 1} value={String(i + 1)}>Week {i + 1}</option>))}</Select>
          <div className="text-sm text-gray-400">Enter PF/PA, home/away, and opponent. Points auto-calc.</div>
        </div>
      </Section>
      <Section title={`Week ${week} — Team Results`}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-800"><th className="py-2 pr-3">Team</th><th className="py-2 pr-3">Owner</th><th className="py-2 pr-3">Opp</th><th className="py-2 pr-3">Away?</th><th className="py-2 pr-3">PF</th><th className="py-2 pr-3">PA</th><th className="py-2 pr-3">Pts</th></tr>
            </thead>
            <tbody>
              {TEAMS.map((t) => { const e = entry(t); const pts = scoreFromInputs(e); return (
                <tr key={t} className="border-b border-gray-800">
                  <td className="py-2 pr-3 font-medium"><TeamBadge team={t} /></td>
                  <td className="py-2 pr-3">{drafted[t] || "—"}</td>
                  <td className="py-2 pr-3"><TextInput value={e.opponent} onChange={(v) => setTeamWeekInput(week, t, { opponent: v })} placeholder="e.g. Bills" className="w-28" /></td>
                  <td className="py-2 pr-3"><input type="checkbox" checked={!!e.isAway} onChange={(ev) => setTeamWeekInput(week, t, { isAway: ev.target.checked })} /></td>
                  <td className="py-2 pr-3"><TextInput type="number" value={String(e.pointsFor)} onChange={(v) => setTeamWeekInput(week, t, { pointsFor: v === "" ? "" : Number(v) })} className="w-20" /></td>
                  <td className="py-2 pr-3"><TextInput type="number" value={String(e.pointsAgainst)} onChange={(v) => setTeamWeekInput(week, t, { pointsAgainst: v === "" ? "" : Number(v) })} className="w-20" /></td>
                  <td className="py-2 pr-3 font-semibold">{pts}</td>
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Scoring Rules (reference)">
        <ul className="list-disc ml-6 text-sm text-gray-300"><li>Win = 10, Tie = 5, Loss = 0</li><li>35+ points scored = +5 (even if loss)</li><li>Away win = +2</li><li>Win by &gt; 7 = +3</li><li>Hold opponent &lt; 7 = +5</li></ul>
      </Section>
    </div>
  );
}

function LeaderboardTab({ weeklyTotals, weeklyRanks, cumulativeTotals, placementCounts, leagueWinnerByRule }) {
  return (
    <div>
      <Section title="Weekly Totals & Ranks">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-800"><th className="py-2 pr-4">Week</th>{PLAYERS.map((p) => (<th key={p} className="py-2 pr-4">{p} (Pts / Rank)</th>))}</tr>
            </thead>
            <tbody>
              {Array.from({ length: TOTAL_WEEKS }).map((_, wi) => { const w = wi + 1; const totals = weeklyTotals[w] || {}; const ranks = weeklyRanks[w] || {}; return (
                <tr key={w} className="border-b border-gray-800">
                  <td className="py-2 pr-4">{w}</td>
                  {PLAYERS.map((p) => (<td key={p} className="py-2 pr-4"><span className="font-medium">{totals[p] ?? 0}</span><span className="text-xs text-gray-400"> (#{ranks[p] ?? 0})</span></td>))}
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Cumulative Totals">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{PLAYERS.map((p) => (<div key={p} className="border border-gray-800 rounded-xl p-3 text-center bg-gray-900"><div className="text-sm text-gray-400">{p}</div><div className="text-2xl font-bold">{cumulativeTotals[p] ?? 0}</div></div>))}</div>
      </Section>
      <Section title="Placement Counts (1st/2nd/3rd/4th)">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{PLAYERS.map((p) => (<div key={p} className="border border-gray-800 rounded-xl p-3 text-center bg-gray-900"><div className="text-sm font-medium mb-1">{p}</div><div className="text-sm">1st: <b>{placementCounts[p].first}</b></div><div className="text-sm">2nd: <b>{placementCounts[p].second}</b></div><div className="text-sm">3rd: <b>{placementCounts[p].third}</b></div><div className="text-sm">4th: <b>{placementCounts[p].fourth}</b></div></div>))}</div>
        <div className="mt-3 text-sm">League winner (most 1st-place weeks): {leagueWinnerByRule.length ? (<b>{leagueWinnerByRule.join(", ")}</b>) : (<span className="text-gray-400">—</span>)}</div>
      </Section>
    </div>
  );
}

function TradesTab({ drafted, trades, requestTrade, approveTrade, rejectTrade, currentUser }) {
  const [team, setTeam] = useState(TEAMS[0]);
  const [to, setTo] = useState(PLAYERS[0]);
  const [note, setNote] = useState("");
  const isTyler = currentUser === "Tyler";
  return (
    <div>
      <Section title="Request a Team Trade (requires Tyler approval)">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={team} onChange={setTeam}>{TEAMS.map((t) => (<option key={t} value={t}>{t} {drafted[t] ? `— owned by ${drafted[t]}` : "— undrafted"}</option>))}</Select>
          <Select value={to} onChange={setTo}>{PLAYERS.map((p) => (<option key={p} value={p}>{p}</option>))}</Select>
          <TextInput value={note} onChange={setNote} placeholder="optional note" className="w-64" />
          <Button onClick={() => requestTrade(team, to, note)} disabled={!drafted[team] || drafted[team] === to} className="bg-blue-700 border-blue-600">Submit Trade Request</Button>
        </div>
      </Section>
      <Section title="Pending Approval (Tyler only)">{trades.filter((t) => t.status === "pending").length === 0 ? (<div className="text-sm text-gray-400">No pending trades.</div>) : (
        <ul className="space-y-2">{trades.filter((t) => t.status === "pending").map((t) => (
          <li key={t.id} className="border border-gray-800 rounded-xl p-3 bg-gray-900 flex items-center justify-between">
            <div className="flex items-center gap-3"><TeamBadge team={t.team} /><span className="text-sm">{t.from} → {t.to}</span>{t.note ? <span className="text-xs text-gray-400">“{t.note}”</span> : null}</div>
            <div className="flex gap-2"><Button onClick={() => approveTrade(t.id)} className="bg-green-700 border-green-600" disabled={!isTyler}>Approve</Button><Button onClick={() => rejectTrade(t.id)} className="bg-red-700 border-red-600" disabled={!isTyler}>Reject</Button></div>
          </li>))}</ul>
      )}{!isTyler && <div className="text-xs text-gray-500 mt-2">Only Tyler can approve/reject trades. Switch current user to Tyler.</div>}</Section>
      <Section title="Trade History">{trades.length === 0 ? (<div className="text-sm text-gray-400">No trades yet.</div>) : (<ul className="text-sm space-y-1">{trades.map((t) => (<li key={t.id}><span className="font-mono text-xs mr-2 text-gray-400">{new Date(t.when).toLocaleString()}</span><Pill>{t.status}</Pill> <b>{t.from}</b> → <b>{t.to}</b> — <TeamBadge team={t.team} /> {t.note ? `— ${t.note}` : ""}</li>))}</ul>)}</Section>
    </div>
  );
}

function HistoryTab({ history, addSeasonWinner }) {
  const [season, setSeason] = useState("");
  const [winner, setWinner] = useState(PLAYERS[0]);
  return (
    <div>
      <Section title="Last 8 Seasons — Winners">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <TextInput value={season} onChange={setSeason} placeholder="e.g. 2024" className="w-40" />
          <Select value={winner} onChange={setWinner}>{PLAYERS.map((p) => (<option key={p} value={p}>{p}</option>))}</Select>
          <Button onClick={() => season && addSeasonWinner(season, winner)} className="bg-indigo-700 border-indigo-600">Add Winner</Button>
          <span className="text-xs text-gray-400">(Keeps the most recent 8 entries)</span>
        </div>
        {history.length === 0 ? (<div className="text-sm text-gray-400">No past seasons recorded yet.</div>) : (
          <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead><tr className="text-left border-b border-gray-800"><th className="py-2 pr-4">Season</th><th className="py-2 pr-4">Winner</th></tr></thead><tbody>{history.map((h, i) => (<tr key={`${h.season}-${i}`} className="border-b border-gray-800"><td className="py-2 pr-4">{h.season}</td><td className="py-2 pr-4">{h.winner}</td></tr>))}</tbody></table></div>
        )}
      </Section>
    </div>
  );
}

function SettingsTab({ state, setState, regenerateSnakeFromFirstRound, setPickOrderAt }) {
  const [exportText, setExportText] = useState("");
  const doReset = () => { if (!confirm("Reset everything? This cannot be undone.")) return; setState(createInitialState()); };
  const doExport = () => setExportText(JSON.stringify(state, null, 2));
  const doImport = () => { try { const obj = JSON.parse(exportText); setState(obj); } catch { alert("Invalid JSON"); } };

  const totalPicks = TOTAL_ROUNDS * PLAYERS.length;
  const [firstRound, setFirstRound] = useState(() => state.draft.pickOrder.slice(0, PLAYERS.length));
  const moveFirstRound = (i, dir) => {
    const j = i + dir; if (j < 0 || j >= firstRound.length) return;
    const arr = [...firstRound]; [arr[i], arr[j]] = [arr[j], arr[i]]; setFirstRound(arr);
  };

  const tests = useMemo(() => {
    const rows = [];
    const push = (name, pass, detail = "") => rows.push({ name, pass, detail });

    // scoreFromInputs tests
    push("Win base 10", scoreFromInputs({ opponent: "X", isAway: false, pointsFor: 21, pointsAgainst: 20 }) === 10);
    push("Tie base 5", scoreFromInputs({ opponent: "X", isAway: false, pointsFor: 14, pointsAgainst: 14 }) === 5);
    push("Loss base 0", scoreFromInputs({ opponent: "X", isAway: false, pointsFor: 14, pointsAgainst: 17 }) === 0);
    push("35+ even in loss", scoreFromInputs({ opponent: "X", isAway: false, pointsFor: 35, pointsAgainst: 42 }) === 5);
    push("Away win bonus", scoreFromInputs({ opponent: "X", isAway: true, pointsFor: 10, pointsAgainst: 7 }) === 12);
    push(">7 margin bonus", scoreFromInputs({ opponent: "X", isAway: false, pointsFor: 21, pointsAgainst: 13 }) === 13);
    push("Hold opp <7", scoreFromInputs({ opponent: "X", isAway: false, pointsFor: 10, pointsAgainst: 6 }) === 15);

    // rankArray tests
    const ranks1 = rankArray([10, 5, 1, 0]);
    push("Ranking basic", JSON.stringify(ranks1) === JSON.stringify([1, 2, 3, 4]));
    const ranksTie = rankArray([10, 10, 8, 8]);
    push("Ranking ties share rank", JSON.stringify(ranksTie) === JSON.stringify([1, 1, 3, 3]));

    // snake order tests
    const first = ["A", "B", "C", "D"];
    const order = (() => { const out = []; for (let r = 0; r < 2; r++) { const rd = r % 2 === 0 ? first : [...first].reverse(); out.push(...rd); } return out; })();
    push("Snake first 2 rounds", JSON.stringify(order) === JSON.stringify(["A","B","C","D","D","C","B","A"]));

    return rows;
  }, []);

  return (
    <div>
      <Section title="Backup / Restore">
        <div className="flex gap-2 mb-3">
          <Button onClick={doExport} className="bg-gray-800 border-gray-700">Export to JSON</Button>
          <Button onClick={doImport} className="bg-gray-800 border-gray-700">Import from JSON</Button>
          <Button onClick={doReset} className="bg-red-800 border-red-700">Reset League</Button>
        </div>
        <textarea className="w-full h-64 border border-gray-800 rounded-xl p-3 font-mono text-xs bg-gray-950 text-gray-100" value={exportText} onChange={(e) => setExportText(e.target.value)} placeholder="League JSON will appear here after export. Paste here to import." />
      </Section>

      <Section title="Draft Order Settings">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <div className="font-medium mb-2">First-round order</div>
            <ol className="list-decimal ml-5 space-y-1">
              {firstRound.map((p, i) => (
                <li key={`${p}-${i}`} className="flex items-center justify-between">
                  <span>{p}</span>
                  <div className="flex gap-1">
                    <Button onClick={() => moveFirstRound(i, -1)}>↑</Button>
                    <Button onClick={() => moveFirstRound(i, 1)}>↓</Button>
                  </div>
                </li>
              ))}
            </ol>
            <Button onClick={() => regenerateSnakeFromFirstRound(firstRound)} className="mt-3 bg-indigo-700 border-indigo-600">Regenerate snake order from first round</Button>
          </div>
          <div>
            <div className="font-medium mb-2">Edit full pick order</div>
            <div className="max-h-72 overflow-y-auto border border-gray-800 rounded-xl p-2">
              {Array.from({ length: totalPicks }).map((_, i) => (
                <div key={i} className="flex items-center justify-between py-1">
                  <span className="text-sm w-24">Pick {i + 1}</span>
                  <Select value={state.draft.pickOrder[i]} onChange={(v) => setPickOrderAt(i, v)} className="w-40">
                    {PLAYERS.map((p) => (<option key={p} value={p}>{p}</option>))}
                  </Select>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="text-xs text-gray-500 mt-2">Changing pick order mid-draft will not retroactively change existing picks.</div>
      </Section>

      <Section title="Diagnostics / Test Cases">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="text-left border-b border-gray-800"><th className="py-2 pr-4">Test</th><th className="py-2 pr-4">Result</th><th className="py-2 pr-4">Detail</th></tr></thead>
            <tbody>
              {tests.map((t, i) => (
                <tr key={i} className="border-b border-gray-800">
                  <td className="py-2 pr-4">{t.name}</td>
                  <td className={`py-2 pr-4 ${t.pass ? 'text-green-400' : 'text-red-400'}`}>{t.pass ? 'PASS' : 'FAIL'}</td>
                  <td className="py-2 pr-4 text-gray-400">{t.detail || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="text-xs text-gray-500 mt-2">If any test fails, tell me which and what you expected instead.</div>
      </Section>
    </div>
  );
}
