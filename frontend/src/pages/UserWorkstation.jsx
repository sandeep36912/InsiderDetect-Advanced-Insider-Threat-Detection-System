import React, { useState, useEffect, useMemo } from 'react';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import {
  Folder, FileText, FileSearch, Copy, CheckSquare, Square, Filter,
  ClipboardCopy, Files, Clock, LogIn, LogOut
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../api';

const UserWorkstation = ({ user, currentView }) => {
  const [data, setData] = useState({ projects: [], risk: null });
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [activities, setActivities] = useState([]);
  const [status, setStatus] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filterSensitivity, setFilterSensitivity] = useState("All");

  const loadData = async () => {
    try {
      const res = await api.get("/users/dashboard");
      setData(res.data);
      if (res.data.projects.length > 0 && !activeProjectId) {
        setActiveProjectId(res.data.projects[0].id);
      }
      const actRes = await api.get("/activity?limit=200");
      setActivities(actRes.data.activities);
    } catch (error) {
      console.error("Failed to load user dashboard", error);
    }
  };

  useEffect(() => { loadData(); }, []);
  useEffect(() => { setSelectedFiles([]); }, [activeProjectId]);

  const activeProject = data.projects.find(p => p.id === activeProjectId);

  const projectFiles = useMemo(() => {
    if (!activeProject) return [];
    if (filterSensitivity === "All") return activeProject.files || [];
    return (activeProject.files || []).filter(f => (f.sensitivity || 'normal').toLowerCase() === filterSensitivity.toLowerCase());
  }, [activeProject, filterSensitivity]);

  // ── Derived Stats ────────────────────────────────────────────────
  const stats = useMemo(() => {
    const filesCopied = activities.filter(a => a.actionType === 'FILE_COPY').length;
    const filesAccessed = activities.filter(a => a.actionType === 'FILE_ACCESS').length;
    const loginEvents = activities.filter(a => a.actionType === 'LOGIN');
    return { filesCopied, filesAccessed, sessionCount: loginEvents.length };
  }, [activities]);

  // ── Last 7 Days Chart Data ────────────────────────────────────────
  const chartData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
      const dateStr = d.toISOString().slice(0, 10);
      const copies = activities.filter(a => a.actionType === 'FILE_COPY' && (a.createdAt || '').slice(0, 10) === dateStr).length;
      const accesses = activities.filter(a => a.actionType === 'FILE_ACCESS' && (a.createdAt || '').slice(0, 10) === dateStr).length;
      days.push({ day: label, Copied: copies, Accessed: accesses });
    }
    return days;
  }, [activities]);

  // ── Login / Logout History ────────────────────────────────────────
  const sessionHistory = useMemo(() => {
    const logins = activities.filter(a => a.actionType === 'LOGIN').slice(0, 5);
    const logouts = activities.filter(a => a.actionType === 'LOGOUT');
    return logins.map(login => {
      const ts = login.createdAt || login.loginTime;
      const matchLogout = logouts.find(lo => {
        const lt = lo.createdAt || lo.logoutTime;
        return lt && lt > ts;
      });
      return {
        loginAt: ts,
        logoutAt: matchLogout ? (matchLogout.createdAt || matchLogout.logoutTime) : null
      };
    });
  }, [activities]);

  const fmtTime = (ts) => ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

  // ── File Actions ─────────────────────────────────────────────────
  const logFileAction = async (file, actionType) => {
    if (!activeProject) return;
    setStatus(`Logging ${actionType} on ${file.name}...`);
    await api.post("/activity", {
      projectId: activeProject.id,
      fileName: file.name,
      actionType,
      fileSensitivity: file.sensitivity || "normal",
      fileAccessCount: actionType === "FILE_ACCESS" ? 1 : 2,
      filesCopied: actionType === "FILE_COPY" ? 1 : 0,
      sensitiveInteractions: file.sensitivity === "critical" ? 2 : 0,
    });
    setStatus(`Logged ${actionType} for ${file.name}`);
    loadData();
  };

  const handleBulkCopy = async () => {
    if (!activeProject || selectedFiles.length === 0) return;
    setStatus(`Bulk copying ${selectedFiles.length} files...`);
    for (const fileName of selectedFiles) {
      const file = projectFiles.find(f => f.name === fileName);
      if (file) {
        await api.post("/activity", {
          projectId: activeProject.id,
          fileName: file.name,
          actionType: "FILE_COPY",
          fileSensitivity: file.sensitivity || "normal",
          fileAccessCount: 2,
          filesCopied: 1,
          sensitiveInteractions: file.sensitivity === "critical" ? 2 : 0,
        });
      }
    }
    setStatus(`Successfully copied ${selectedFiles.length} files.`);
    setSelectedFiles([]);
    loadData();
  };

  const toggleFileSelection = (fileName) =>
    setSelectedFiles(prev => prev.includes(fileName) ? prev.filter(f => f !== fileName) : [...prev, fileName]);

  const toggleAllSelection = () =>
    setSelectedFiles(selectedFiles.length === projectFiles.length ? [] : projectFiles.map(f => f.name));

  const getSensitivityColor = (s) => s === 'critical' ? 'danger' : s === 'advanced' ? 'warning' : 'primary';

  const AssignedProjectsList = () => (
    <div className="p-4 space-y-2 max-h-[360px] overflow-y-auto">
      {data.projects.length === 0 ? (
        <p className="text-gray-500 text-center py-8">No projects assigned.</p>
      ) : data.projects.map((project) => (
        <button
          key={project.id}
          onClick={() => setActiveProjectId(project.id)}
          className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all text-left
            ${activeProjectId === project.id
              ? 'bg-primary/10 border-primary text-gray-200 shadow-lg shadow-primary/5'
              : 'bg-background border-gray-800 text-gray-400 hover:border-gray-700 hover:bg-gray-800/30'}`}
        >
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${activeProjectId === project.id ? 'bg-primary/20' : 'bg-gray-800'}`}>
            <Folder size={20} className={activeProjectId === project.id ? 'text-primary' : 'text-gray-500'} />
          </div>
          <div>
            <p className="font-medium text-sm">{project.name}</p>
            <p className="text-xs opacity-70 mt-0.5">{project.files?.length || 0} Files</p>
          </div>
        </button>
      ))}
    </div>
  );

  // ── Custom Tooltip for Chart ──────────────────────────────────────
  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-card border border-gray-700 rounded-lg px-4 py-3 shadow-xl text-sm">
        <p className="text-gray-300 font-semibold mb-1">{label}</p>
        {payload.map(p => (
          <p key={p.name} style={{ color: p.fill }} className="font-mono">
            {p.name}: {p.value}
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-100 tracking-tight">Welcome, {user.name}</h1>
        <p className="text-gray-400 mt-1">Here is your workstation overview.</p>
      </div>

      {/* ── ACTIVITY LOG VIEW ─────────────────────────────────── */}
      {currentView === 'activity' && (
        <Card title="My Activity Logs" noPadding>
          <div className="overflow-x-auto max-h-[700px]">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="text-xs text-gray-500 uppercase bg-gray-800/50 border-b border-gray-800 sticky top-0">
                <tr>
                  <th className="px-6 py-4 font-medium">Timestamp</th>
                  <th className="px-6 py-4 font-medium">Action</th>
                  <th className="px-6 py-4 font-medium">File Accessed</th>
                  <th className="px-6 py-4 font-medium">Sensitivity</th>
                  <th className="px-6 py-4 font-medium">Risk Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {(activities || []).map((act, idx) => {
                  const ts = act.createdAt || act.loginTime || act.timestamp;
                  const dateStr = ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
                  return (
                    <tr key={idx} className="hover:bg-gray-800/20 transition-colors">
                      <td className="px-6 py-4 text-gray-400 font-mono text-xs whitespace-nowrap">{dateStr}</td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={act.actionType === 'LOGIN' ? 'success' : act.actionType === 'LOGOUT' ? 'primary' : act.actionType === 'FILE_COPY' ? 'warning' : 'primary'}
                          className="text-xs whitespace-nowrap"
                        >
                          {(act.actionType || '').replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-gray-400 font-mono text-xs">{act.fileName || <span className="text-gray-600 italic">—</span>}</td>
                      <td className="px-6 py-4">
                        {act.fileSensitivity ? (
                          <Badge variant={act.fileSensitivity === 'critical' ? 'danger' : act.fileSensitivity === 'advanced' ? 'warning' : 'primary'} className="text-xs capitalize">
                            {act.fileSensitivity}
                          </Badge>
                        ) : <span className="text-gray-600">—</span>}
                      </td>
                      <td className="px-6 py-4">
                        {act.riskLevel ? (
                          <span className={`text-xs font-semibold ${act.riskLevel === 'High' ? 'text-red-400' : act.riskLevel === 'Medium' ? 'text-yellow-400' : 'text-green-400'}`}>
                            {act.riskLevel}
                          </span>
                        ) : <span className="text-gray-600">—</span>}
                      </td>
                    </tr>
                  );
                })}
                {activities.length === 0 && (
                  <tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">No activity logs found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ── DASHBOARD VIEW ────────────────────────────────────── */}
      {currentView === 'dashboard' && (
        <div className="space-y-6">
          {/* Stats Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-card border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-400">
                <Files size={22} />
              </div>
              <div>
                <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Files Accessed</p>
                <p className="text-3xl font-bold text-gray-100 mt-0.5">{stats.filesAccessed}</p>
              </div>
            </div>
            <div className="bg-card border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-yellow-500/15 flex items-center justify-center text-yellow-400">
                <ClipboardCopy size={22} />
              </div>
              <div>
                <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Files Copied</p>
                <p className="text-3xl font-bold text-gray-100 mt-0.5">{stats.filesCopied}</p>
              </div>
            </div>
            <div className="bg-card border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-green-500/15 flex items-center justify-center text-green-400">
                <Clock size={22} />
              </div>
              <div>
                <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Total Sessions</p>
                <p className="text-3xl font-bold text-gray-100 mt-0.5">{stats.sessionCount}</p>
              </div>
            </div>
          </div>

          {/* Chart + Login History Row */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Bar Chart */}
            <div className="lg:col-span-3">
              <Card title="File Activity — Last 7 Days" noPadding>
                <div className="p-6">
                  {chartData.every(d => d.Copied === 0 && d.Accessed === 0) ? (
                    <div className="flex items-center justify-center h-48 text-gray-500 text-sm">No file activity in the last 7 days.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={chartData} barCategoryGap="30%">
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                        <XAxis dataKey="day" tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                        <Bar dataKey="Accessed" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Copied" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                  <div className="flex items-center gap-6 mt-2 px-1">
                    <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" /><span className="text-xs text-gray-400">Accessed</span></div>
                    <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm bg-yellow-500 inline-block" /><span className="text-xs text-gray-400">Copied</span></div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Login/Logout History */}
            <div className="lg:col-span-2">
              <Card title="Login / Logout History" noPadding>
                <div className="p-4 space-y-3 max-h-[320px] overflow-y-auto">
                  {sessionHistory.length === 0 ? (
                    <p className="text-gray-500 text-sm text-center py-8">No login history found.</p>
                  ) : sessionHistory.map((s, i) => (
                    <div key={i} className="bg-gray-800/40 rounded-xl p-4 border border-gray-800 space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-green-500/15 flex items-center justify-center text-green-400 flex-shrink-0">
                          <LogIn size={14} />
                        </span>
                        <div>
                          <p className="text-xs text-gray-400 font-medium">Login</p>
                          <p className="text-sm font-mono text-gray-200">{fmtTime(s.loginAt)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-red-500/15 flex items-center justify-center text-red-400 flex-shrink-0">
                          <LogOut size={14} />
                        </span>
                        <div>
                          <p className="text-xs text-gray-400 font-medium">Logout</p>
                          <p className="text-sm font-mono text-gray-200">{fmtTime(s.logoutAt)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>

          {/* Projects + Recent Activity Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Assigned Projects" noPadding>
              <AssignedProjectsList />
            </Card>
            <Card title="Recent Activity" noPadding>
              <div className="p-4 space-y-4 max-h-[360px] overflow-y-auto">
                {activities.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No recent activity.</p>
                ) : activities.slice(0, 10).map((entry, idx) => {
                  const ts = entry.createdAt || entry.loginTime;
                  return (
                    <div key={idx} className="flex gap-4">
                      <div className="mt-1 relative">
                        <div className="w-2 h-2 bg-primary rounded-full ring-4 ring-primary/20 z-10 relative" />
                        <div className="absolute top-2 left-1 -ml-px w-px h-full bg-gray-800" />
                      </div>
                      <div className="pb-4 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-gray-300">{(entry.actionType || '').replace(/_/g, ' ')}</p>
                          <p className="text-xs text-gray-600 font-mono">{ts ? new Date(ts).toLocaleTimeString('en-IN', { timeStyle: 'short' }) : ''}</p>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 font-mono">{entry.fileName || "System Activity"}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ── PROJECTS VIEW ─────────────────────────────────────── */}
      {currentView === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <Card title="Assigned Projects" noPadding>
              <AssignedProjectsList />
            </Card>
          </div>

          <div className="lg:col-span-2">
            {activeProject ? (
              <Card title={`${activeProject.name} - File Explorer`} noPadding>
                <div className="p-4 border-b border-gray-800 bg-gray-800/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                      <select
                        className="pl-9 pr-8 py-2 bg-background border border-gray-700 rounded-lg text-sm text-gray-300 focus:outline-none focus:border-primary appearance-none"
                        value={filterSensitivity}
                        onChange={(e) => setFilterSensitivity(e.target.value)}
                      >
                        <option value="All">All Files</option>
                        <option value="Normal">Normal</option>
                        <option value="Advanced">Advanced</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                    {selectedFiles.length > 0 && (
                      <button
                        onClick={handleBulkCopy}
                        className="flex items-center gap-2 bg-primary hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                      >
                        <Copy size={16} />
                        Copy Selected ({selectedFiles.length})
                      </button>
                    )}
                  </div>
                  <div className="text-right">
                    {status
                      ? <p className="text-sm text-primary font-mono">{status}</p>
                      : <p className="text-sm text-gray-500">Select files to copy in bulk or interact individually.</p>
                    }
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-300">
                    <thead className="text-xs text-gray-500 uppercase bg-background border-b border-gray-800">
                      <tr>
                        <th className="px-6 py-4 font-medium w-12">
                          <button onClick={toggleAllSelection} className="text-gray-400 hover:text-gray-200">
                            {selectedFiles.length === projectFiles.length && projectFiles.length > 0
                              ? <CheckSquare size={18} className="text-primary" />
                              : <Square size={18} />}
                          </button>
                        </th>
                        <th className="px-6 py-4 font-medium">File Name</th>
                        <th className="px-6 py-4 font-medium">Sensitivity</th>
                        <th className="px-6 py-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projectFiles.map((file) => {
                        const isSelected = selectedFiles.includes(file.name);
                        return (
                          <tr key={file.id || file.name} className={`border-b border-gray-800 hover:bg-gray-800/30 transition-colors ${isSelected ? 'bg-primary/5' : ''}`}>
                            <td className="px-6 py-4">
                              <button onClick={() => toggleFileSelection(file.name)} className="text-gray-400 hover:text-gray-200 flex items-center">
                                {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} />}
                              </button>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <FileText size={16} className={isSelected ? 'text-primary' : 'text-gray-500'} />
                                <span className="font-mono text-gray-300">{file.name}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <Badge variant={getSensitivityColor(file.sensitivity)} className="capitalize">
                                {file.sensitivity || 'Normal'}
                              </Badge>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <button onClick={() => logFileAction(file, "FILE_ACCESS")} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-colors" title="Open File">
                                  <FileSearch size={16} />
                                </button>
                                <button onClick={() => logFileAction(file, "FILE_COPY")} className="p-1.5 rounded-lg text-gray-400 hover:bg-primary/20 hover:text-primary transition-colors" title="Copy File">
                                  <Copy size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {projectFiles.length === 0 && (
                        <tr>
                          <td colSpan="4" className="px-6 py-8 text-center text-gray-500">
                            {activeProject.files?.length > 0 ? 'No files match the selected filter.' : 'No files in this project.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : (
              <Card className="h-full flex flex-col items-center justify-center text-center py-20">
                <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center text-gray-500 mb-4">
                  <Folder size={32} />
                </div>
                <h3 className="text-lg font-medium text-gray-200">No Project Selected</h3>
                <p className="text-gray-500 max-w-sm mt-2">Select a project from the sidebar to view its files and details.</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserWorkstation;
