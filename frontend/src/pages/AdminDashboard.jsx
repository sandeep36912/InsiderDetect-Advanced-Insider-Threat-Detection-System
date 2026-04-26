import React, { useState, useEffect, useMemo } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { Users, FolderOpen, Activity, ShieldAlert, Plus, UserPlus, Link, AlertTriangle, Search, Download, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import api from '../api';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const AdminDashboard = ({ user, onLogout, socket, currentView, setAlertCount }) => {
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [dashboard, setDashboard] = useState({ totals: {}, activities: [], highRiskUsers: [] });

  // Form states
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "" });
  const [newProject, setNewProject] = useState({ name: "", deadline: "", fileNames: "" });
  const [assignment, setAssignment] = useState({ userId: "", projectId: "" });
  const [adminNotice, setAdminNotice] = useState("");

  // Filter & search states
  const [userSearch, setUserSearch] = useState("");
  const [userRiskFilter, setUserRiskFilter] = useState("All");
  const [expandedUserId, setExpandedUserId] = useState(null);
  const [activityFilterType, setActivityFilterType] = useState("All");
  const [activityFilterUser, setActivityFilterUser] = useState("All");
  const [reviewedAlerts, setReviewedAlerts] = useState([]);

  const loadAll = async () => {
    try {
      const [u, p, d] = await Promise.all([
        api.get("/users"),
        api.get("/projects"),
        api.get("/admin/dashboard")
      ]);
      setUsers(u.data.users.filter((item) => item.role === "user"));
      setProjects(p.data.projects);
      setDashboard(d.data);
    } catch (error) {
      console.error("Failed to load admin dashboard", error);
    }
  };

  useEffect(() => {
    loadAll();
    const handleUpdate = () => loadAll();
    if(socket) socket.on("dashboard_update", handleUpdate);
    return () => {
      if(socket) socket.off("dashboard_update", handleUpdate);
    };
  }, [socket]);

  const createUser = async () => {
    if (!newUser.name || !newUser.email || !newUser.password) return;
    try {
      await api.post("/users", newUser);
      setNewUser({ name: "", email: "", password: "" });
      setAdminNotice("User created successfully");
      loadAll();
    } catch (error) {
      setAdminNotice(error.response?.data?.message || "Failed to create user");
    }
  };

  const createProject = async () => {
    if (!newProject.name) return;
    try {
      await api.post("/projects", {
        name: newProject.name,
        deadline: newProject.deadline,
        fileNames: newProject.fileNames.split(",").map((name) => name.trim()).filter(Boolean)
      });
      setNewProject({ name: "", deadline: "", fileNames: "" });
      setAdminNotice("Project created successfully");
      loadAll();
    } catch (error) {
      setAdminNotice(error.response?.data?.message || "Failed to create project");
    }
  };

  const assignUser = async () => {
    if (!assignment.userId || !assignment.projectId) return;
    try {
      await api.post(`/projects/${assignment.projectId}/assign`, { userId: assignment.userId });
      setAssignment({ userId: "", projectId: "" });
      setAdminNotice("User assigned successfully");
      loadAll();
    } catch (error) {
      setAdminNotice(error.response?.data?.message || "Failed to assign user");
    }
  };

  const suspendUser = async (userId) => {
    try {
      const response = await api.post(`/admin/users/${userId}/suspend`);
      setAdminNotice(response.data.message);
      loadAll();
    } catch (error) {
      setAdminNotice(error.response?.data?.message || "Failed to suspend user");
    }
  };

  const loginTrendData = useMemo(() => {
    const grouped = {};
    (dashboard.activities || []).forEach((activity) => {
      const day = (activity.createdAt || activity.loginTime || "").slice(0, 10);
      if (day) grouped[day] = (grouped[day] || 0) + 1;
    });
    return Object.keys(grouped).map((day) => ({ day, logins: grouped[day] }));
  }, [dashboard.activities]);

  const fileAccessData = useMemo(() => {
    const grouped = {};
    (dashboard.activities || []).forEach((activity) => {
      if (activity.actionType !== 'LOGIN' && activity.actionType !== 'LOGOUT') {
        const file = activity.fileName || "Unknown File";
        grouped[file] = (grouped[file] || 0) + 1;
      }
    });
    return Object.keys(grouped).slice(0, 8).map((file) => ({ file, count: grouped[file] }));
  }, [dashboard.activities]);

  const getUserActivityTimes = (userId) => {
    const userActivities = (dashboard.activities || []).filter(a => a.userId === userId);
    const logins = userActivities.filter(a => a.actionType === 'LOGIN').map(a => new Date(a.createdAt || a.loginTime).getTime()).filter(Boolean);
    const logouts = userActivities.filter(a => a.actionType === 'LOGOUT').map(a => new Date(a.createdAt || a.logoutTime).getTime()).filter(Boolean);
    
    return {
      lastLogin: logins.length ? new Date(Math.max(...logins)).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never',
      lastLogout: logouts.length ? new Date(Math.max(...logouts)).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never'
    };
  };

  // Sync alert count to sidebar badge
  const highRiskActivities = useMemo(() =>
    (dashboard.activities || []).filter(a => a.riskLevel === 'High' || a.finalRiskScore >= 70),
    [dashboard.activities]
  );
  useEffect(() => {
    const unreviewedCount = highRiskActivities.filter(a => !reviewedAlerts.includes(a.id)).length;
    if (setAlertCount) setAlertCount(unreviewedCount);
  }, [highRiskActivities, reviewedAlerts, setAlertCount]);

  // Risk leaderboard - top 5 riskiest users (computed from ALL activity data)
  const riskLeaderboard = useMemo(() => {
    const acts = dashboard.activities || [];
    const userMap = {};
    acts.forEach(a => {
      if (!userMap[a.userId]) userMap[a.userId] = { userId: a.userId, userEmail: a.userEmail, maxScore: 0 };
      if ((a.finalRiskScore || 0) > userMap[a.userId].maxScore) userMap[a.userId].maxScore = a.finalRiskScore;
    });
    // Also merge highRiskUsers data
    (dashboard.highRiskUsers || []).forEach(hr => {
      if (!userMap[hr.userId]) userMap[hr.userId] = { userId: hr.userId, userEmail: hr.userEmail, maxScore: 0 };
      if ((hr.latestRiskScore || 0) > userMap[hr.userId].maxScore) userMap[hr.userId].maxScore = hr.latestRiskScore;
    });
    return Object.values(userMap)
      .filter(u => u.maxScore > 0)
      .sort((a, b) => b.maxScore - a.maxScore)
      .slice(0, 5);
  }, [dashboard.activities, dashboard.highRiskUsers]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    let result = users;
    if (userSearch) result = result.filter(u => u.name.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase()));
    if (userRiskFilter !== 'All') {
      const hrIds = (dashboard.highRiskUsers || []).map(h => h.userId);
      result = userRiskFilter === 'High' ? result.filter(u => hrIds.includes(u.id)) : result.filter(u => !hrIds.includes(u.id));
    }
    return result;
  }, [users, userSearch, userRiskFilter, dashboard.highRiskUsers]);

  // Filtered activity logs
  const filteredActivities = useMemo(() => {
    let acts = dashboard.activities || [];
    if (activityFilterType !== 'All') acts = acts.filter(a => a.actionType === activityFilterType);
    if (activityFilterUser !== 'All') acts = acts.filter(a => a.userId === activityFilterUser);
    return acts;
  }, [dashboard.activities, activityFilterType, activityFilterUser]);

  // User activity breakdown for expanded row
  const getUserBreakdown = (userId) => {
    const ua = (dashboard.activities || []).filter(a => a.userId === userId);
    const hrEntry = (dashboard.highRiskUsers || []).find(h => h.userId === userId);
    // Take the highest score from: highRiskUsers record OR max finalRiskScore from activities
    const activityMax = ua.length > 0 ? Math.max(...ua.map(a => a.finalRiskScore || 0)) : 0;
    const riskScore = Math.max(hrEntry?.latestRiskScore || 0, activityMax);
    return {
      copies: ua.filter(a => a.actionType === 'FILE_COPY').length,
      accesses: ua.filter(a => a.actionType === 'FILE_ACCESS').length,
      sessions: ua.filter(a => a.actionType === 'LOGIN').length,
      riskScore
    };
  };

  // CSV Export
  const exportCSV = () => {
    const rows = [['Timestamp', 'User', 'Action', 'File', 'Sensitivity', 'Risk Score', 'Risk Level']];
    filteredActivities.forEach(a => {
      const ts = a.createdAt || a.loginTime || '';
      rows.push([ts, a.userEmail || a.userId, a.actionType, a.fileName || '', a.fileSensitivity || '', a.finalRiskScore || 0, a.riskLevel || '']);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'activity_logs.csv'; link.click();
    URL.revokeObjectURL(url);
  };

  // PDF Report Export
  const exportPDF = () => {
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = pdf.internal.pageSize.getWidth();
    const now = new Date().toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' });
    const acts = dashboard.activities || [];

    // ── Cover Page ──────────────────────────────────────────────
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageW, 297, 'F');

    pdf.setTextColor(59, 130, 246);
    pdf.setFontSize(28);
    pdf.setFont('helvetica', 'bold');
    pdf.text('InsiderDetect', pageW / 2, 60, { align: 'center' });

    pdf.setTextColor(200, 200, 200);
    pdf.setFontSize(16);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Insider Threat Detection Report', pageW / 2, 75, { align: 'center' });

    pdf.setFontSize(11);
    pdf.setTextColor(150, 150, 150);
    pdf.text(`Generated: ${now}`, pageW / 2, 90, { align: 'center' });
    pdf.text(`Report by: ${user.name} (Admin)`, pageW / 2, 98, { align: 'center' });

    pdf.setDrawColor(59, 130, 246);
    pdf.setLineWidth(0.5);
    pdf.line(40, 108, pageW - 40, 108);

    pdf.setTextColor(180, 180, 180);
    pdf.setFontSize(10);
    pdf.text('CONFIDENTIAL — For authorized personnel only', pageW / 2, 120, { align: 'center' });

    // ── Page 2: Executive Summary ────────────────────────────────
    pdf.addPage();
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageW, 297, 'F');
    let y = 20;

    pdf.setTextColor(30, 30, 30);
    pdf.setFontSize(18);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Executive Summary', 14, y);
    y += 12;

    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(80, 80, 80);

    const totalUsers = dashboard.totals?.users || 0;
    const totalProjects = dashboard.totals?.projects || 0;
    const totalActivities = acts.length;
    const highRiskCount = riskLeaderboard.filter(u => u.maxScore >= 70).length;
    const totalCopies = acts.filter(a => a.actionType === 'FILE_COPY').length;
    const totalAccesses = acts.filter(a => a.actionType === 'FILE_ACCESS').length;
    const criticalCopies = acts.filter(a => a.actionType === 'FILE_COPY' && a.fileSensitivity === 'critical').length;

    const summaryData = [
      ['Metric', 'Value'],
      ['Total Users', totalUsers],
      ['Total Projects', totalProjects],
      ['Total Activity Events', totalActivities],
      ['High Risk Users', highRiskCount],
      ['Total Files Copied', totalCopies],
      ['Total Files Accessed', totalAccesses],
      ['Critical Files Copied', criticalCopies],
    ];

    autoTable(pdf, {
      startY: y,
      head: [summaryData[0]],
      body: summaryData.slice(1),
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 4 },
      margin: { left: 14, right: 14 },
    });

    // ── Page 3: Risk Leaderboard ──────────────────────────────────
    y = pdf.lastAutoTable.finalY + 20;
    if (y > 240) { pdf.addPage(); y = 20; }

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(30, 30, 30);
    pdf.text('User Risk Leaderboard', 14, y);
    y += 8;

    const leaderRows = riskLeaderboard.map((u, i) => [
      i + 1,
      u.userEmail || u.userId,
      u.maxScore,
      u.maxScore >= 70 ? 'HIGH' : u.maxScore >= 40 ? 'MEDIUM' : 'LOW'
    ]);

    autoTable(pdf, {
      startY: y,
      head: [['#', 'User', 'Peak Risk Score', 'Risk Level']],
      body: leaderRows,
      theme: 'striped',
      headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 4 },
      margin: { left: 14, right: 14 },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 3) {
          const val = data.cell.raw;
          if (val === 'HIGH') data.cell.styles.textColor = [220, 38, 38];
          else if (val === 'MEDIUM') data.cell.styles.textColor = [234, 179, 8];
          else data.cell.styles.textColor = [34, 197, 94];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });

    // ── Per-User Breakdown ───────────────────────────────────────
    y = pdf.lastAutoTable.finalY + 20;
    if (y > 220) { pdf.addPage(); y = 20; }

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Per-User Activity Breakdown', 14, y);
    y += 8;

    const userBreakdownRows = users.map(u => {
      const bd = getUserBreakdown(u.id);
      const times = getUserActivityTimes(u.id);
      return [u.name, u.email, bd.sessions, bd.accesses, bd.copies, bd.riskScore, times.lastLogin];
    });

    autoTable(pdf, {
      startY: y,
      head: [['Name', 'Email', 'Sessions', 'Accessed', 'Copied', 'Risk Score', 'Last Login']],
      body: userBreakdownRows,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 3 },
      margin: { left: 14, right: 14 },
    });

    // ── Full Activity Log Table ──────────────────────────────────
    pdf.addPage();
    y = 20;

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Activity Log (Most Recent)', 14, y);
    y += 8;

    const actRows = acts.slice(0, 100).map(a => {
      const ts = a.createdAt || a.loginTime || '';
      const fmtTs = ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
      return [fmtTs, a.userEmail || a.userId, (a.actionType || '').replace(/_/g, ' '), a.fileName || '-', a.fileSensitivity || '-', a.finalRiskScore || 0, a.riskLevel || '-'];
    });

    autoTable(pdf, {
      startY: y,
      head: [['Timestamp', 'User', 'Action', 'File', 'Sensitivity', 'Score', 'Level']],
      body: actRows,
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 7, cellPadding: 2.5 },
      margin: { left: 10, right: 10 },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          const val = data.cell.raw;
          if (val === 'High') data.cell.styles.textColor = [220, 38, 38];
          else if (val === 'Medium') data.cell.styles.textColor = [234, 179, 8];
        }
      }
    });

    // ── Footer on all pages ──────────────────────────────────────
    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.text(`InsiderDetect Report — Page ${i} of ${totalPages}`, pageW / 2, 290, { align: 'center' });
    }

    pdf.save(`InsiderDetect_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  // Per-User PDF Report
  const exportUserPDF = (targetUser) => {
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = pdf.internal.pageSize.getWidth();
    const now = new Date().toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' });
    const userActs = (dashboard.activities || []).filter(a => a.userId === targetUser.id);
    const bd = getUserBreakdown(targetUser.id);
    const times = getUserActivityTimes(targetUser.id);

    // ── Cover ────────────────────────────────────────────────────
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageW, 297, 'F');

    pdf.setTextColor(59, 130, 246);
    pdf.setFontSize(24);
    pdf.setFont('helvetica', 'bold');
    pdf.text('InsiderDetect', pageW / 2, 50, { align: 'center' });

    pdf.setTextColor(200, 200, 200);
    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'normal');
    pdf.text('User Investigation Report', pageW / 2, 65, { align: 'center' });

    pdf.setFontSize(18);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(255, 255, 255);
    pdf.text(targetUser.name, pageW / 2, 90, { align: 'center' });

    pdf.setFontSize(11);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(150, 150, 150);
    pdf.text(targetUser.email, pageW / 2, 100, { align: 'center' });

    pdf.setDrawColor(59, 130, 246);
    pdf.setLineWidth(0.5);
    pdf.line(40, 110, pageW - 40, 110);

    pdf.setFontSize(10);
    pdf.setTextColor(150, 150, 150);
    pdf.text(`Generated: ${now}`, pageW / 2, 125, { align: 'center' });
    pdf.text('CONFIDENTIAL — For authorized personnel only', pageW / 2, 133, { align: 'center' });

    // Risk badge text
    const riskLabel = bd.riskScore >= 70 ? 'HIGH RISK' : bd.riskScore >= 40 ? 'MEDIUM RISK' : 'LOW RISK';
    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    if (bd.riskScore >= 70) pdf.setTextColor(220, 38, 38);
    else if (bd.riskScore >= 40) pdf.setTextColor(234, 179, 8);
    else pdf.setTextColor(34, 197, 94);
    pdf.text(`Status: ${riskLabel} (Score: ${bd.riskScore})`, pageW / 2, 150, { align: 'center' });

    // ── Page 2: User Profile & Summary ────────────────────────────
    pdf.addPage();
    let y = 20;

    pdf.setTextColor(30, 30, 30);
    pdf.setFontSize(16);
    pdf.setFont('helvetica', 'bold');
    pdf.text('User Profile & Activity Summary', 14, y);
    y += 10;

    autoTable(pdf, {
      startY: y,
      body: [
        ['Name', targetUser.name],
        ['Email', targetUser.email],
        ['Role', targetUser.role || 'user'],
        ['Account Created', targetUser.createdAt ? new Date(targetUser.createdAt).toLocaleDateString() : 'N/A'],
        ['Last Login', times.lastLogin],
        ['Last Logout', times.lastLogout],
        ['Total Sessions', bd.sessions],
        ['Files Accessed', bd.accesses],
        ['Files Copied', bd.copies],
        ['Peak Risk Score', bd.riskScore],
        ['Risk Level', riskLabel],
      ],
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246] },
      styles: { fontSize: 10, cellPadding: 4 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } },
      margin: { left: 14, right: 14 },
    });

    // ── Copied Files Breakdown ────────────────────────────────────
    y = pdf.lastAutoTable.finalY + 15;
    const copiedFiles = userActs.filter(a => a.actionType === 'FILE_COPY');

    if (copiedFiles.length > 0) {
      if (y > 230) { pdf.addPage(); y = 20; }
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(30, 30, 30);
      pdf.text('Files Copied by User', 14, y);
      y += 8;

      const copyRows = copiedFiles.map(a => {
        const ts = a.createdAt || a.loginTime || '';
        return [
          ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-',
          a.fileName || '-',
          a.fileSensitivity || 'normal',
          a.finalRiskScore || 0
        ];
      });

      autoTable(pdf, {
        startY: y,
        head: [['Timestamp', 'File Name', 'Sensitivity', 'Risk Score']],
        body: copyRows,
        theme: 'striped',
        headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 3 },
        margin: { left: 14, right: 14 },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 2) {
            const val = data.cell.raw;
            if (val === 'critical') { data.cell.styles.textColor = [220, 38, 38]; data.cell.styles.fontStyle = 'bold'; }
            else if (val === 'advanced') { data.cell.styles.textColor = [234, 179, 8]; data.cell.styles.fontStyle = 'bold'; }
          }
        }
      });
    }

    // ── Login/Logout Timeline ─────────────────────────────────────
    const sessions = userActs.filter(a => a.actionType === 'LOGIN' || a.actionType === 'LOGOUT');
    if (sessions.length > 0) {
      y = pdf.lastAutoTable ? pdf.lastAutoTable.finalY + 15 : y + 15;
      if (y > 230) { pdf.addPage(); y = 20; }

      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(30, 30, 30);
      pdf.text('Login / Logout Timeline', 14, y);
      y += 8;

      const sessionRows = sessions.map(a => {
        const ts = a.createdAt || a.loginTime || '';
        return [
          ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-',
          a.actionType === 'LOGIN' ? '🟢 Login' : '🔴 Logout',
          a.finalRiskScore || 0
        ];
      });

      autoTable(pdf, {
        startY: y,
        head: [['Timestamp', 'Event', 'Risk Score']],
        body: sessionRows,
        theme: 'striped',
        headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 3 },
        margin: { left: 14, right: 14 },
      });
    }

    // ── Full Activity Log ─────────────────────────────────────────
    pdf.addPage();
    y = 20;
    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(30, 30, 30);
    pdf.text('Complete Activity Log', 14, y);
    y += 8;

    const allRows = userActs.map(a => {
      const ts = a.createdAt || a.loginTime || '';
      return [
        ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-',
        (a.actionType || '').replace(/_/g, ' '),
        a.fileName || '-',
        a.fileSensitivity || '-',
        a.finalRiskScore || 0,
        a.riskLevel || '-'
      ];
    });

    autoTable(pdf, {
      startY: y,
      head: [['Timestamp', 'Action', 'File', 'Sensitivity', 'Score', 'Level']],
      body: allRows,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 2.5 },
      margin: { left: 10, right: 10 },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = data.cell.raw;
          if (val === 'High') data.cell.styles.textColor = [220, 38, 38];
          else if (val === 'Medium') data.cell.styles.textColor = [234, 179, 8];
        }
      }
    });

    // Footer
    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.text(`InsiderDetect — ${targetUser.name} Report — Page ${i} of ${totalPages}`, pageW / 2, 290, { align: 'center' });
    }

    pdf.save(`InsiderDetect_${targetUser.name.replace(/\s/g, '_')}_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  // Sensitivity breakdown for projects
  const getProjectSensitivity = (proj) => {
    const files = proj.files || [];
    return {
      normal: files.filter(f => (f.sensitivity || 'normal') === 'normal').length,
      advanced: files.filter(f => f.sensitivity === 'advanced').length,
      critical: files.filter(f => f.sensitivity === 'critical').length,
    };
  };

  if (currentView !== 'dashboard' && currentView !== 'users' && currentView !== 'projects' && currentView !== 'activity' && currentView !== 'alerts') {
    return <div className="p-8 text-gray-400">Select a valid view from the sidebar.</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      
      {adminNotice && (
        <div className="bg-primary/20 border border-primary text-gray-200 px-4 py-3 rounded-lg flex items-center justify-between">
          <p>{adminNotice}</p>
          <button onClick={() => setAdminNotice("")} className="text-gray-400 hover:text-white">&times;</button>
        </div>
      )}

      {currentView === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-l-4 border-l-primary" noPadding>
              <div className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-400">Total Users</p>
                  <p className="text-3xl font-bold text-gray-100 mt-2">{dashboard.totals?.users || 0}</p>
                </div>
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                  <Users size={24} />
                </div>
              </div>
            </Card>

            <Card className="border-l-4 border-l-success" noPadding>
              <div className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-400">Total Projects</p>
                  <p className="text-3xl font-bold text-gray-100 mt-2">{dashboard.totals?.projects || 0}</p>
                </div>
                <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center text-success">
                  <FolderOpen size={24} />
                </div>
              </div>
            </Card>

            <Card className="border-l-4 border-l-danger" noPadding>
              <div className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-400">High Risk Users</p>
                  <p className="text-3xl font-bold text-gray-100 mt-2">{(dashboard.highRiskUsers || []).length}</p>
                </div>
                <div className="w-12 h-12 bg-danger/10 rounded-full flex items-center justify-center text-danger">
                  <ShieldAlert size={24} />
                </div>
              </div>
            </Card>

            <Card className="border-l-4 border-l-warning" noPadding>
              <div className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-400">Recent Activities</p>
                  <p className="text-3xl font-bold text-gray-100 mt-2">{dashboard.totals?.activities || 0}</p>
                </div>
                <div className="w-12 h-12 bg-warning/10 rounded-full flex items-center justify-center text-warning">
                  <Activity size={24} />
                </div>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card title="Login Activity Trend">
              <div className="h-72 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={loginTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                    <XAxis dataKey="day" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '0.5rem', color: '#f3f4f6' }}
                      itemStyle={{ color: '#60a5fa' }}
                    />
                    <Line type="monotone" dataKey="logins" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#111827' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Top Accessed Files">
              <div className="h-72 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fileAccessData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                    <XAxis dataKey="file" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => val.length > 10 ? val.substring(0,10)+'...' : val} />
                    <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                    <RechartsTooltip 
                      cursor={{ fill: '#1f2937' }}
                      contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '0.5rem', color: '#f3f4f6' }}
                    />
                    <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {riskLeaderboard.length > 0 && (
            <Card title="⚠️ User Risk Leaderboard — Top 5" noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-300">
                  <thead className="text-xs text-gray-500 uppercase bg-gray-800/50 border-b border-gray-800">
                    <tr>
                      <th className="px-6 py-3 font-medium">#</th>
                      <th className="px-6 py-3 font-medium">User</th>
                      <th className="px-6 py-3 font-medium">Peak Risk Score</th>
                      <th className="px-6 py-3 font-medium">Level</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {riskLeaderboard.map((hr, i) => {
                      const level = hr.maxScore >= 70 ? 'High' : hr.maxScore >= 40 ? 'Medium' : 'Low';
                      const variant = level === 'High' ? 'danger' : level === 'Medium' ? 'warning' : 'success';
                      return (
                        <tr key={hr.userId} className="hover:bg-gray-800/20">
                          <td className="px-6 py-3 font-bold text-gray-400">{i + 1}</td>
                          <td className="px-6 py-3 text-gray-200">{hr.userEmail || hr.userId}</td>
                          <td className="px-6 py-3 font-mono font-bold"><span className={hr.maxScore >= 70 ? 'text-red-400' : hr.maxScore >= 40 ? 'text-yellow-400' : 'text-green-400'}>{hr.maxScore}</span></td>
                          <td className="px-6 py-3"><Badge variant={variant}>{level} Risk</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {currentView === 'users' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Create New User">
              <div className="space-y-4 mt-4">
                <input
                  type="text"
                  placeholder="Full Name"
                  className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                />
                <input
                  type="password"
                  placeholder="Password"
                  className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                />
                <button
                  onClick={createUser}
                  className="w-full bg-primary hover:bg-blue-600 text-white font-medium py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
                >
                  <UserPlus size={18} />
                  Create User
                </button>
              </div>
            </Card>

            <Card title="Assign User to Project">
              <div className="space-y-4 mt-4">
                <select
                  className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary appearance-none"
                  value={assignment.userId}
                  onChange={(e) => setAssignment({ ...assignment, userId: e.target.value })}
                >
                  <option value="">Select User...</option>
                  {users.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
                <select
                  className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary appearance-none"
                  value={assignment.projectId}
                  onChange={(e) => setAssignment({ ...assignment, projectId: e.target.value })}
                >
                  <option value="">Select Project...</option>
                  {projects.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
                <button
                  onClick={assignUser}
                  className="w-full bg-success hover:bg-emerald-600 text-white font-medium py-2 rounded-lg flex items-center justify-center gap-2 transition-colors mt-auto"
                >
                  <Link size={18} />
                  Assign User
                </button>
              </div>
            </Card>
          </div>

          <Card title="User Management" noPadding>
            <div className="p-4 border-b border-gray-800 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input type="text" placeholder="Search users..." className="w-full pl-9 pr-4 py-2 bg-background border border-gray-700 rounded-lg text-sm text-gray-300 focus:outline-none focus:border-primary" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
              </div>
              <select className="bg-background border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-primary" value={userRiskFilter} onChange={(e) => setUserRiskFilter(e.target.value)}>
                <option value="All">All Risk Levels</option>
                <option value="High">High Risk Only</option>
                <option value="Normal">Normal Only</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="text-xs text-gray-500 uppercase bg-gray-800/50 border-b border-gray-800">
                  <tr>
                    <th className="px-6 py-4 font-medium w-8"></th>
                    <th className="px-6 py-4 font-medium">Name</th>
                    <th className="px-6 py-4 font-medium">Email</th>
                    <th className="px-6 py-4 font-medium">Last Login</th>
                    <th className="px-6 py-4 font-medium">Last Logout</th>
                    <th className="px-6 py-4 font-medium">Risk Score</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                    <th className="px-6 py-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const isHighRisk = dashboard.highRiskUsers?.some(h => h.userId === u.id);
                    const times = getUserActivityTimes(u.id);
                    const breakdown = getUserBreakdown(u.id);
                    const isExpanded = expandedUserId === u.id;
                    return (
                      <React.Fragment key={u.id}>
                        <tr className={`border-b border-gray-800 hover:bg-gray-800/20 transition-colors cursor-pointer ${isExpanded ? 'bg-gray-800/10' : ''}`} onClick={() => setExpandedUserId(isExpanded ? null : u.id)}>
                          <td className="px-6 py-4 text-gray-500">{isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</td>
                          <td className="px-6 py-4 font-medium text-gray-200">{u.name}</td>
                          <td className="px-6 py-4 text-gray-400">{u.email}</td>
                          <td className="px-6 py-4 text-gray-400 font-mono text-xs">{times.lastLogin}</td>
                          <td className="px-6 py-4 text-gray-400 font-mono text-xs">{times.lastLogout}</td>
                          <td className="px-6 py-4 font-mono font-bold"><span className={breakdown.riskScore >= 70 ? 'text-red-400' : breakdown.riskScore >= 40 ? 'text-yellow-400' : 'text-green-400'}>{breakdown.riskScore}</span></td>
                          <td className="px-6 py-4">
                            {breakdown.riskScore >= 70 ? <Badge variant="danger">High Risk</Badge> : breakdown.riskScore >= 40 ? <Badge variant="warning">Medium</Badge> : <Badge variant="success">Normal</Badge>}
                          </td>
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex gap-2">
                              <button onClick={() => exportUserPDF(u)} className="bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 px-3 py-1 rounded-md text-xs font-medium transition-colors"><FileText size={12} className="inline mr-1" />Report</button>
                              <button onClick={() => suspendUser(u.id)} className="bg-danger/10 hover:bg-danger/20 text-danger border border-danger/20 px-3 py-1 rounded-md text-xs font-medium transition-colors">Suspend</button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="border-b border-gray-800 bg-gray-800/20">
                            <td colSpan="8" className="px-8 py-4">
                              <div className="grid grid-cols-3 gap-4">
                                <div className="bg-background rounded-lg p-3 border border-gray-700 text-center">
                                  <p className="text-xs text-gray-500 uppercase">Files Copied</p>
                                  <p className="text-xl font-bold text-yellow-400 mt-1">{breakdown.copies}</p>
                                </div>
                                <div className="bg-background rounded-lg p-3 border border-gray-700 text-center">
                                  <p className="text-xs text-gray-500 uppercase">Files Accessed</p>
                                  <p className="text-xl font-bold text-blue-400 mt-1">{breakdown.accesses}</p>
                                </div>
                                <div className="bg-background rounded-lg p-3 border border-gray-700 text-center">
                                  <p className="text-xs text-gray-500 uppercase">Sessions</p>
                                  <p className="text-xl font-bold text-green-400 mt-1">{breakdown.sessions}</p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr><td colSpan="8" className="px-6 py-8 text-center text-gray-500">No users match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {currentView === 'projects' && (
        <div className="space-y-6">
          <Card title="Create New Project">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <input
                placeholder="Project Name"
                className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary"
                value={newProject.name}
                onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
              />
              <input
                type="date"
                className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-400 focus:outline-none focus:border-primary"
                value={newProject.deadline}
                onChange={(e) => setNewProject({ ...newProject, deadline: e.target.value })}
              />
              <input
                placeholder="Files (comma separated)"
                className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2 text-gray-200 focus:outline-none focus:border-primary"
                value={newProject.fileNames}
                onChange={(e) => setNewProject({ ...newProject, fileNames: e.target.value })}
              />
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={createProject}
                className="bg-primary hover:bg-blue-600 text-white font-medium py-2 px-6 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Plus size={18} />
                Create Project
              </button>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((proj) => {
              const sens = getProjectSensitivity(proj);
              const lastAct = (dashboard.activities || []).find(a => a.projectId === proj.id);
              return (
                <Card key={proj.id} className="border-gray-800 hover:border-gray-700 transition-colors">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                      <FolderOpen size={20} />
                    </div>
                    <Badge variant="primary">{proj.files?.length || 0} Files</Badge>
                  </div>
                  <h3 className="text-lg font-bold text-gray-200">{proj.name}</h3>
                  <p className="text-sm text-gray-500 mt-1">Deadline: {proj.deadline ? new Date(proj.deadline).toLocaleDateString() : 'N/A'}</p>

                  <div className="mt-3 flex gap-2">
                    {sens.normal > 0 && <span className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full">{sens.normal} Normal</span>}
                    {sens.advanced > 0 && <span className="text-[10px] bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 px-2 py-0.5 rounded-full">{sens.advanced} Advanced</span>}
                    {sens.critical > 0 && <span className="text-[10px] bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full">{sens.critical} Critical</span>}
                  </div>

                  {lastAct && (
                    <p className="text-xs text-gray-500 mt-2">Last activity: <span className="text-gray-400">{lastAct.userEmail} — {(lastAct.actionType || '').replace(/_/g, ' ')}</span></p>
                  )}

                  <div className="mt-4 pt-4 border-t border-gray-800">
                    <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-2">Assigned Users</p>
                    <div className="flex flex-wrap gap-2">
                      {(proj.assignedUsers || []).map(userId => {
                        const u = users.find(user => user.id === userId);
                        return u ? <span key={userId} className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded">{u.name}</span> : null;
                      })}
                      {(!proj.assignedUsers || proj.assignedUsers.length === 0) && (
                        <span className="text-xs text-gray-600">No users assigned</span>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {currentView === 'activity' && (
        <Card title="System Activity Logs" noPadding>
          <div className="p-4 border-b border-gray-800 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="flex items-center gap-3 flex-wrap">
              <select className="bg-background border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-primary" value={activityFilterType} onChange={(e) => setActivityFilterType(e.target.value)}>
                <option value="All">All Actions</option>
                <option value="FILE_COPY">File Copy</option>
                <option value="FILE_ACCESS">File Access</option>
                <option value="LOGIN">Login</option>
                <option value="LOGOUT">Logout</option>
              </select>
              <select className="bg-background border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-primary" value={activityFilterUser} onChange={(e) => setActivityFilterUser(e.target.value)}>
                <option value="All">All Users</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              <span className="text-xs text-gray-500">Showing {filteredActivities.length} records</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={exportCSV} className="flex items-center gap-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                <Download size={16} /> Export CSV
              </button>
              <button onClick={exportPDF} className="flex items-center gap-2 bg-primary hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-lg shadow-primary/20">
                <FileText size={16} /> PDF Report
              </button>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[700px]">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="text-xs text-gray-500 uppercase bg-gray-800/50 border-b border-gray-800 sticky top-0">
                <tr>
                  <th className="px-6 py-4 font-medium">Timestamp</th>
                  <th className="px-6 py-4 font-medium">User</th>
                  <th className="px-6 py-4 font-medium">Action</th>
                  <th className="px-6 py-4 font-medium">File Name</th>
                  <th className="px-6 py-4 font-medium">Risk Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {filteredActivities.map((act, idx) => {
                  const ts = act.createdAt || act.loginTime;
                  return (
                    <tr key={idx} className="hover:bg-gray-800/20 transition-colors">
                      <td className="px-6 py-4 text-gray-400 font-mono text-xs whitespace-nowrap">{ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
                      <td className="px-6 py-4 font-medium text-gray-200">{act.userEmail || act.userId}</td>
                      <td className="px-6 py-4"><Badge variant={act.actionType === 'FILE_COPY' ? 'warning' : act.actionType === 'LOGIN' ? 'success' : 'primary'} className="text-xs">{(act.actionType || '').replace(/_/g, ' ')}</Badge></td>
                      <td className="px-6 py-4 text-gray-400 font-mono text-xs">{act.fileName || '—'}</td>
                      <td className="px-6 py-4"><span className={act.finalRiskScore > 70 ? 'text-danger font-bold' : 'text-gray-400'}>{act.finalRiskScore || 0}</span></td>
                    </tr>
                  );
                })}
                {filteredActivities.length === 0 && (<tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">No activity logs match your filters.</td></tr>)}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {currentView === 'alerts' && (
        <Card title="High Risk Alerts" noPadding>
          <div className="p-4 border-b border-gray-800 bg-danger/5 flex items-center justify-between">
            <p className="text-sm text-danger flex items-center gap-2">
              <AlertTriangle size={16} />
              Review the following high-risk activities immediately.
            </p>
            <span className="text-xs text-gray-500">{highRiskActivities.filter(a => !reviewedAlerts.includes(a.id)).length} unreviewed</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="text-xs text-gray-500 uppercase bg-gray-800/50 border-b border-gray-800">
                <tr>
                  <th className="px-6 py-4 font-medium">Timestamp</th>
                  <th className="px-6 py-4 font-medium">User</th>
                  <th className="px-6 py-4 font-medium">Action</th>
                  <th className="px-6 py-4 font-medium">Risk Level</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {highRiskActivities.map((act, idx) => {
                  const ts = act.createdAt || act.loginTime;
                  const isReviewed = reviewedAlerts.includes(act.id);
                  return (
                    <tr key={idx} className={`hover:bg-gray-800/20 transition-colors ${isReviewed ? 'opacity-50' : 'bg-danger/5'}`}>
                      <td className="px-6 py-4 text-gray-400 font-mono text-xs whitespace-nowrap">{ts ? new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
                      <td className="px-6 py-4 font-medium text-gray-200">{act.userEmail || act.userId}</td>
                      <td className="px-6 py-4 font-medium text-gray-300">{(act.actionType || '').replace(/_/g, ' ')} {act.fileName ? `→ ${act.fileName}` : ''}</td>
                      <td className="px-6 py-4"><Badge variant="danger">High Risk ({act.finalRiskScore})</Badge></td>
                      <td className="px-6 py-4">
                        {isReviewed ? (
                          <Badge variant="success">Reviewed</Badge>
                        ) : (
                          <button onClick={() => setReviewedAlerts(prev => [...prev, act.id])} className="bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 px-3 py-1 rounded-md text-xs font-medium transition-colors">Mark Reviewed</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {highRiskActivities.length === 0 && (
                  <tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">No high risk alerts found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

    </div>
  );
};

export default AdminDashboard;
