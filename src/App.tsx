import React, { useEffect, useMemo, useState } from "react";

const API_URL =
  "https://script.google.com/macros/s/AKfycbxAQPZFwVa9xoLxZJ-KFkuLTk2gS_37z5gFG35pEQWqiOiF-NfhxUd4lM6PZDD85OtHDQ/exec";

type Task = {
  id: string;
  title: string;
  project: string;
  assignee: string;
  dueDate: string;
  status: string;
  progress: number;
};

type Project = {
  id: string;
  name: string;
  type: string;
  client: string;
  status: string;
  progress: number;
};

type Booking = {
  id: string;
  client: string;
  service: string;
  date: string;
  time: string;
  hours: number;
  amount: number;
  paid: boolean;
};

type Income = {
  id: string;
  date: string;
  source: string;
  description: string;
  amount: number;
};

type Expense = {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
};

type Client = {
  id: string;
  name: string;
  phone: string;
  email: string;
  service: string;
  lastJob: string;
  notes: string;
};

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const todayString = () => new Date().toISOString().slice(0, 10);

const money = (n: number) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));

function formatBookingTime(value: string) {
  if (!value) return "";
  const str = String(value);
  if (/^\d{2}:\d{2}/.test(str)) return str.slice(0, 5);

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
  return str;
}

async function apiGet(action: string) {
  const res = await fetch(`${API_URL}?action=${action}`);
  const text = await res.text();
  if (!res.ok) throw new Error(`GET ${action} failed`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || `GET ${action} returned invalid response`);
  }
}

async function apiPost(action: string, payload: Record<string, unknown>) {
  const res = await fetch(`${API_URL}?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`POST ${action} failed`);

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || `POST ${action} returned invalid response`);
  }
}

function ProgressBar({ value }: { value: number }) {
  const safe = Math.max(0, Math.min(100, Number(value || 0)));
  return (
    <div
      style={{
        width: "100%",
        height: 10,
        background: "rgba(255,255,255,0.08)",
        borderRadius: 999,
        overflow: "hidden",
        marginTop: 8,
        border: "1px solid rgba(212,175,55,0.12)",
      }}
    >
      <div
        style={{
          width: `${safe}%`,
          height: "100%",
          background:
            "linear-gradient(90deg, #7a5a10 0%, #d4af37 45%, #f7dc7a 100%)",
          boxShadow: "0 0 14px rgba(212,175,55,0.38)",
        }}
      />
    </div>
  );
}

function downloadCsv(filename: string, rows: (string | number | boolean)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          return `"${value.replace(/"/g, '""')}"`;
        })
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function printDashboardReport(params: {
  tasks: Task[];
  projects: Project[];
  bookings: Booking[];
  income: Income[];
  expenses: Expense[];
  clients: Client[];
}) {
  const totalIncome = params.income.reduce(
    (s, x) => s + Number(x.amount || 0),
    0
  );
  const totalExpenses = params.expenses.reduce(
    (s, x) => s + Number(x.amount || 0),
    0
  );

  const html = `
    <html>
      <head>
        <title>Odwars Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
          h1, h2 { margin-bottom: 8px; }
          .grid { display:grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 16px 0 24px; }
          .card { border:1px solid #ddd; border-radius:10px; padding:12px; }
          table { width:100%; border-collapse: collapse; margin-top: 8px; }
          th, td { border:1px solid #ddd; padding:8px; font-size: 12px; text-align:left; }
          th { background:#f3f4f6; }
        </style>
      </head>
      <body>
        <h1>Odwars Solutions Report</h1>
        <p>Date: ${todayString()}</p>
        <div class="grid">
          <div class="card"><strong>Total Projects</strong><br/>${params.projects.length}</div>
          <div class="card"><strong>Total Tasks</strong><br/>${params.tasks.length}</div>
          <div class="card"><strong>Total Clients</strong><br/>${params.clients.length}</div>
          <div class="card"><strong>Total Bookings</strong><br/>${params.bookings.length}</div>
          <div class="card"><strong>Total Income</strong><br/>${money(totalIncome)}</div>
          <div class="card"><strong>Total Expenses</strong><br/>${money(totalExpenses)}</div>
        </div>
        <h2>Projects</h2>
        <table>
          <tr><th>Name</th><th>Type</th><th>Client</th><th>Status</th><th>Progress</th></tr>
          ${params.projects
            .map(
              (p) =>
                `<tr><td>${p.name}</td><td>${p.type}</td><td>${p.client}</td><td>${p.status}</td><td>${p.progress}%</td></tr>`
            )
            .join("")}
        </table>
        <h2>Bookings</h2>
        <table>
          <tr><th>Client</th><th>Service</th><th>Date</th><th>Time</th><th>Amount</th><th>Paid</th></tr>
          ${params.bookings
            .map(
              (b) =>
                `<tr><td>${b.client}</td><td>${b.service}</td><td>${b.date}</td><td>${formatBookingTime(
                  b.time
                )}</td><td>${money(b.amount)}</td><td>${b.paid ? "Yes" : "No"}</td></tr>`
            )
            .join("")}
        </table>
      </body>
    </html>
  `;

  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}

function iconWrap(symbol: string) {
  return (
    <span
      style={{
        display: "inline-flex",
        width: 34,
        height: 34,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 10,
        background: "rgba(212,175,55,0.12)",
        border: "1px solid rgba(212,175,55,0.2)",
        color: "#f5d76e",
        fontSize: 16,
        flexShrink: 0,
      }}
    >
      {symbol}
    </span>
  );
}

const goldButton: React.CSSProperties = {
  background: "linear-gradient(180deg, #f5d76e 0%, #d4af37 50%, #8b6914 100%)",
  color: "#0f0f0f",
  border: "none",
  borderRadius: 12,
  padding: "10px 14px",
  fontWeight: 800,
  cursor: "pointer",
  boxShadow: "0 8px 24px rgba(212,175,55,0.22)",
};

const darkButton: React.CSSProperties = {
  background: "rgba(255,255,255,0.03)",
  color: "#f8f4d8",
  border: "1px solid rgba(212,175,55,0.18)",
  borderRadius: 12,
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer",
};

const premiumInput: React.CSSProperties = {
  background: "#101010",
  color: "#f8f4d8",
  border: "1px solid rgba(212,175,55,0.28)",
  borderRadius: 12,
  padding: "11px 12px",
  outline: "none",
  width: "100%",
};

const premiumLabel: React.CSSProperties = {
  color: "#d6c27a",
  fontWeight: 600,
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [taskFilter, setTaskFilter] = useState("All");
  const [calendarDate, setCalendarDate] = useState(todayString());
  const [activeSection, setActiveSection] = useState("dashboard");

  const [taskForm, setTaskForm] = useState({
    title: "",
    project: "",
    assignee: "",
    due: "",
    status: "Pending",
  });

  const [projectForm, setProjectForm] = useState({
    name: "",
    type: "Film",
    client: "",
    status: "Development",
    progress: "0",
    startDate: "",
    endDate: "",
    notes: "",
  });

  const [clientForm, setClientForm] = useState({
    name: "",
    phone: "",
    email: "",
    service: "",
    lastJob: "",
    notes: "",
  });

  const [bookingForm, setBookingForm] = useState({
    client: "",
    service: "Studio Photography",
    date: todayString(),
    time: "09:00",
    hours: "1",
    amount: "",
  });

  const [moneyForm, setMoneyForm] = useState({
    type: "income",
    source: "",
    category: "",
    description: "",
    amount: "",
    date: todayString(),
  });

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler as EventListener);
    return () =>
      window.removeEventListener("beforeinstallprompt", handler as EventListener);
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      setError("");

      const [
        tasksRes,
        projectsRes,
        bookingsRes,
        incomeRes,
        expensesRes,
        clientsRes,
      ] = await Promise.all([
        apiGet("tasks"),
        apiGet("projects"),
        apiGet("bookings"),
        apiGet("income"),
        apiGet("expenses"),
        apiGet("clients"),
      ]);

      setTasks(tasksRes.data || []);
      setProjects(projectsRes.data || []);
      setBookings(bookingsRes.data || []);
      setIncome(incomeRes.data || []);
      setExpenses(expensesRes.data || []);
      setClients(clientsRes.data || []);
    } catch (err: any) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const totals = useMemo(() => {
    const today = todayString();

    const incomeToday = income
      .filter((i) => i.date === today)
      .reduce((sum, i) => sum + Number(i.amount || 0), 0);

    const expensesToday = expenses
      .filter((e) => e.date === today)
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);

    const totalIncome = income.reduce((sum, i) => sum + Number(i.amount || 0), 0);
    const totalExpenses = expenses.reduce(
      (sum, e) => sum + Number(e.amount || 0),
      0
    );

    const studioBookings = bookings.filter((b) => {
      const s = String(b.service || "").toLowerCase();
      return (
        s.includes("studio") ||
        s.includes("photography") ||
        s.includes("music") ||
        s.includes("video") ||
        s.includes("podcast")
      );
    }).length;

    const photographyIncome = income
      .filter((i) => {
        const s = String(i.source || "").toLowerCase();
        return s.includes("photo") || s.includes("photography");
      })
      .reduce((sum, i) => sum + Number(i.amount || 0), 0);

    return {
      incomeToday,
      expensesToday,
      profitToday: incomeToday - expensesToday,
      totalIncome,
      totalExpenses,
      totalProfit: totalIncome - totalExpenses,
      activeProjects: projects.length,
      totalClients: clients.length,
      bookingsToday: bookings.filter((b) => b.date === today).length,
      studioBookings,
      pendingTasks: tasks.filter((t) => t.status !== "Completed").length,
      completedTasks: tasks.filter((t) => t.status === "Completed").length,
      photographyIncome,
    };
  }, [income, expenses, projects, clients, bookings, tasks]);

  const filteredTasks =
    taskFilter === "All"
      ? tasks
      : tasks.filter((t) => t.status === taskFilter);

  const calendarBookings = bookings
    .filter((b) => b.date === calendarDate)
    .sort((a, b) =>
      formatBookingTime(a.time).localeCompare(formatBookingTime(b.time))
    );

  const totalBookingRevenueForDay = calendarBookings.reduce(
    (sum, b) => sum + Number(b.amount || 0),
    0
  );

  const addTask = async () => {
    if (!taskForm.title || !taskForm.project || !taskForm.assignee || !taskForm.due) {
      setError("Please fill all task fields");
      return;
    }

    try {
      setError("");
      await apiPost("addTask", {
        title: taskForm.title,
        project: taskForm.project,
        assignee: taskForm.assignee,
        dueDate: taskForm.due,
        status: taskForm.status,
        progress:
          taskForm.status === "Completed"
            ? 100
            : taskForm.status === "In Progress"
            ? 50
            : 0,
      });

      setTaskForm({
        title: "",
        project: "",
        assignee: "",
        due: "",
        status: "Pending",
      });

      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to add task");
    }
  };

  const updateTaskStatus = async (task: Task, nextStatus: string) => {
    try {
      setError("");
      await apiPost("updateTask", {
        id: task.id,
        title: task.title,
        project: task.project,
        assignee: task.assignee,
        dueDate: task.dueDate,
        status: nextStatus,
        progress: nextStatus === "Completed" ? 100 : 50,
      });
      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to update task");
    }
  };

  const addProject = async () => {
    if (!projectForm.name || !projectForm.type) {
      setError("Please fill project name and type");
      return;
    }

    try {
      setError("");
      await apiPost("addProject", {
        name: projectForm.name,
        type: projectForm.type,
        client: projectForm.client,
        status: projectForm.status,
        progress: Number(projectForm.progress || 0),
        startDate: projectForm.startDate,
        endDate: projectForm.endDate,
        notes: projectForm.notes,
      });

      setProjectForm({
        name: "",
        type: "Film",
        client: "",
        status: "Development",
        progress: "0",
        startDate: "",
        endDate: "",
        notes: "",
      });

      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to add project");
    }
  };

  const addBooking = async () => {
    if (
      !bookingForm.client ||
      !bookingForm.service ||
      !bookingForm.date ||
      !bookingForm.time ||
      !bookingForm.hours ||
      !bookingForm.amount
    ) {
      setError("Please fill all booking fields");
      return;
    }

    try {
      setError("");
      await apiPost("addBooking", {
        client: bookingForm.client,
        service: bookingForm.service,
        date: bookingForm.date,
        time: bookingForm.time,
        hours: Number(bookingForm.hours),
        amount: Number(bookingForm.amount),
        paid: false,
        notes: "",
      });

      setBookingForm({
        client: "",
        service: "Studio Photography",
        date: todayString(),
        time: "09:00",
        hours: "1",
        amount: "",
      });

      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to add booking");
    }
  };

  const togglePaid = async (id: string) => {
    try {
      setError("");
      await apiPost("toggleBookingPaid", { id });
      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to update payment");
    }
  };

  const addMoneyRecord = async () => {
    if (!moneyForm.description || !moneyForm.amount || !moneyForm.date) {
      setError("Please fill all money record fields");
      return;
    }

    try {
      setError("");
      if (moneyForm.type === "income") {
        await apiPost("addIncome", {
          date: moneyForm.date,
          source: moneyForm.source || "Other",
          description: moneyForm.description,
          amount: Number(moneyForm.amount),
          project: "",
          client: "",
        });
      } else {
        await apiPost("addExpense", {
          date: moneyForm.date,
          category: moneyForm.category || "General",
          description: moneyForm.description,
          amount: Number(moneyForm.amount),
          project: "",
          vendor: "",
        });
      }

      setMoneyForm({
        type: "income",
        source: "",
        category: "",
        description: "",
        amount: "",
        date: todayString(),
      });

      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to save record");
    }
  };

  const addClient = async () => {
    if (!clientForm.name || !clientForm.phone) {
      setError("Please fill client name and phone");
      return;
    }

    try {
      setError("");
      await apiPost("addClient", {
        name: clientForm.name,
        phone: clientForm.phone,
        email: clientForm.email,
        service: clientForm.service,
        lastJob: clientForm.lastJob,
        notes: clientForm.notes,
      });

      setClientForm({
        name: "",
        phone: "",
        email: "",
        service: "",
        lastJob: "",
        notes: "",
      });

      await loadAllData();
    } catch (err: any) {
      setError(err.message || "Failed to add client");
    }
  };

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const SideButton = ({
    id,
    label,
    icon,
  }: {
    id: string;
    label: string;
    icon: string;
  }) => (
    <button
      onClick={() => setActiveSection(id)}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "12px 14px",
        borderRadius: 14,
        border:
          activeSection === id
            ? "1px solid rgba(245,215,110,0.45)"
            : "1px solid rgba(212,175,55,0.12)",
        background:
          activeSection === id
            ? "linear-gradient(180deg, rgba(212,175,55,0.18), rgba(212,175,55,0.08))"
            : "rgba(255,255,255,0.02)",
        color: activeSection === id ? "#f5d76e" : "#f5f5f5",
        fontWeight: 700,
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      {iconWrap(icon)}
      <span>{label}</span>
    </button>
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top, rgba(212,175,55,0.08) 0%, rgba(0,0,0,0) 30%), linear-gradient(180deg, #050505 0%, #0b0b0b 100%)",
        color: "#f8f4d8",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          height: 72,
          position: "sticky",
          top: 0,
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 22px",
          borderBottom: "1px solid rgba(212,175,55,0.18)",
          background:
            "linear-gradient(180deg, rgba(24,20,10,0.95), rgba(10,10,10,0.95))",
          backdropFilter: "blur(10px)",
        }}
      >
        <div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: "#f5d76e",
              letterSpacing: 0.4,
            }}
          >
            Odwars Studio Dashboard
          </div>
          <div style={{ color: "#cdbd7b", fontSize: 12 }}>
            Premium Operations System
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={darkButton} onClick={() => loadAllData()}>
            Refresh
          </button>
          <button
            style={goldButton}
            onClick={() =>
              downloadCsv("odwars-bookings.csv", [
                ["ID", "Client", "Service", "Date", "Time", "Hours", "Amount", "Paid"],
                ...bookings.map((b) => [
                  b.id,
                  b.client,
                  b.service,
                  b.date,
                  formatBookingTime(b.time),
                  b.hours,
                  b.amount,
                  b.paid,
                ]),
              ])
            }
          >
            Export Bookings
          </button>
          <button
            style={goldButton}
            onClick={() =>
              downloadCsv("odwars-finance.csv", [
                ["Type", "Date", "Category/Source", "Description", "Amount"],
                ...income.map((i) => ["Income", i.date, i.source, i.description, i.amount]),
                ...expenses.map((e) => ["Expense", e.date, e.category, e.description, e.amount]),
              ])
            }
          >
            Export Finance
          </button>
          <button
            style={goldButton}
            onClick={() =>
              printDashboardReport({
                tasks,
                projects,
                bookings,
                income,
                expenses,
                clients,
              })
            }
          >
            Print Report
          </button>
          {installPrompt && (
            <button style={goldButton} onClick={installApp}>
              Install App
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "280px 1fr",
          gap: 20,
          padding: 20,
        }}
      >
        <aside
          style={{
            border: "1px solid rgba(212,175,55,0.18)",
            borderRadius: 22,
            background:
              "linear-gradient(180deg, rgba(18,18,18,0.98) 0%, rgba(8,8,8,0.98) 100%)",
            padding: 18,
            height: "fit-content",
            position: "sticky",
            top: 94,
            boxShadow: "0 12px 38px rgba(0,0,0,0.35)",
          }}
        >
          <div
            style={{
              padding: 16,
              borderRadius: 18,
              marginBottom: 16,
              background:
                "linear-gradient(180deg, rgba(212,175,55,0.14), rgba(212,175,55,0.04))",
              border: "1px solid rgba(212,175,55,0.18)",
            }}
          >
            <div style={{ color: "#f5d76e", fontWeight: 800, fontSize: 18 }}>
              ODWARS
            </div>
            <div style={{ color: "#d4c38a", fontSize: 13, marginTop: 6 }}>
              Film • Studio • Photography • Finance
            </div>
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            <SideButton id="dashboard" label="Dashboard" icon="◆" />
            <SideButton id="projects" label="Projects" icon="◈" />
            <SideButton id="tasks" label="Tasks" icon="▣" />
            <SideButton id="bookings" label="Bookings" icon="◉" />
            <SideButton id="finance" label="Finance" icon="◍" />
            <SideButton id="clients" label="Clients" icon="◎" />
          </div>

          <div
            style={{
              marginTop: 18,
              borderTop: "1px solid rgba(212,175,55,0.12)",
              paddingTop: 16,
              display: "grid",
              gap: 10,
            }}
          >
            <MiniSideStat label="Profit Today" value={money(totals.profitToday)} />
            <MiniSideStat label="Bookings Today" value={String(totals.bookingsToday)} />
            <MiniSideStat label="Pending Tasks" value={String(totals.pendingTasks)} />
          </div>
        </aside>

        <main>
          {loading && <p>Loading live data...</p>}
          {error && <p style={{ color: "#ff8a8a", fontWeight: 700 }}>{error}</p>}

          <div style={dashboardGrid}>
            <StatCard title="Income Today" value={money(totals.incomeToday)} icon="◌" />
            <StatCard title="Expenses Today" value={money(totals.expensesToday)} icon="◍" />
            <StatCard title="Profit Today" value={money(totals.profitToday)} icon="◈" />
            <StatCard title="Total Income" value={money(totals.totalIncome)} icon="◎" />
            <StatCard title="Total Expenses" value={money(totals.totalExpenses)} icon="◐" />
            <StatCard title="Total Profit" value={money(totals.totalProfit)} icon="◆" />
            <StatCard title="Bookings Today" value={String(totals.bookingsToday)} icon="◉" />
            <StatCard title="Studio Bookings" value={String(totals.studioBookings)} icon="⬢" />
            <StatCard title="Active Projects" value={String(totals.activeProjects)} icon="▣" />
            <StatCard title="Total Clients" value={String(totals.totalClients)} icon="◎" />
            <StatCard title="Pending Tasks" value={String(totals.pendingTasks)} icon="◬" />
            <StatCard title="Photography Income" value={money(totals.photographyIncome)} icon="◍" />
          </div>

          {(activeSection === "dashboard" || activeSection === "projects") && (
            <div style={twoCol}>
              <section style={sectionStyle}>
                <SectionTitle title="Create Project" icon="◈" />
                <div style={grid2}>
                  <input style={premiumInput} placeholder="Project name" value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} />
                  <select style={premiumInput} value={projectForm.type} onChange={(e) => setProjectForm({ ...projectForm, type: e.target.value })}>
                    <option>Film</option>
                    <option>Music Video</option>
                    <option>Studio Photography</option>
                    <option>Street Photography</option>
                    <option>Commercial</option>
                  </select>
                  <input style={premiumInput} placeholder="Client" value={projectForm.client} onChange={(e) => setProjectForm({ ...projectForm, client: e.target.value })} />
                  <select style={premiumInput} value={projectForm.status} onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}>
                    <option>Development</option>
                    <option>Pre-Production</option>
                    <option>Production</option>
                    <option>Post-Production</option>
                    <option>Delivery</option>
                  </select>
                  <input style={premiumInput} type="number" placeholder="Progress %" value={projectForm.progress} onChange={(e) => setProjectForm({ ...projectForm, progress: e.target.value })} />
                  <input style={premiumInput} type="date" value={projectForm.startDate} onChange={(e) => setProjectForm({ ...projectForm, startDate: e.target.value })} />
                  <input style={premiumInput} type="date" value={projectForm.endDate} onChange={(e) => setProjectForm({ ...projectForm, endDate: e.target.value })} />
                  <input style={premiumInput} placeholder="Notes" value={projectForm.notes} onChange={(e) =>  setProjectForm({ ...projectForm, notes: e.target.value })} />
                </div>
                <button style={goldButton} onClick={addProject}>Save Project</button>
              </section>

              <section style={sectionStyle}>
                <SectionTitle title="Projects" icon="▣" />
                {projects.length === 0 ? (
                  <p>No projects yet.</p>
                ) : (
                  projects.map((project) => (
                    <div key={project.id} style={itemStyle}>
                      <div style={{ flex: 1 }}>
                        <strong style={{ color: "#f5d76e" }}>{project.name}</strong>
                        <br />
                        <small>{project.type} • {project.client}</small>
                        <br />
                        <small>Status: {project.status} • Progress: {project.progress}%</small>
                        <ProgressBar value={project.progress} />
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {(activeSection === "dashboard" || activeSection === "clients") && (
            <div style={twoCol}>
              <section style={sectionStyle}>
                <SectionTitle title="Create Client" icon="◎" />
                <div style={grid2}>
                  <input style={premiumInput} placeholder="Client name" value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} />
                  <input style={premiumInput} placeholder="Phone" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} />
                  <input style={premiumInput} placeholder="Email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} />
                  <input style={premiumInput} placeholder="Service" value={clientForm.service} onChange={(e) => setClientForm({ ...clientForm, service: e.target.value })} />
                  <input style={premiumInput} placeholder="Last job" value={clientForm.lastJob} onChange={(e) => setClientForm({ ...clientForm, lastJob: e.target.value })} />
                  <input style={premiumInput} placeholder="Notes" value={clientForm.notes} onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })} />
                </div>
                <button style={goldButton} onClick={addClient}>Save Client</button>
              </section>

              <section style={sectionStyle}>
                <SectionTitle title="Client Database" icon="◉" />
                {clients.length === 0 ? (
                  <p>No clients yet.</p>
                ) : (
                  clients.map((client) => (
                    <div key={client.id} style={itemStyle}>
                      <div>
                        <strong style={{ color: "#f5d76e" }}>{client.name}</strong>
                        <br />
                        <small>{client.phone} • {client.email || "No email"}</small>
                        <br />
                        <small>{client.service} • {client.lastJob}</small>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {(activeSection === "dashboard" || activeSection === "tasks") && (
            <div style={twoCol}>
              <section style={sectionStyle}>
                <SectionTitle title="Add Task" icon="◬" />
                <div style={grid2}>
                  <input style={premiumInput} placeholder="Task title" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} />
                  <input style={premiumInput} placeholder="Project" value={taskForm.project} onChange={(e) => setTaskForm({ ...taskForm, project: e.target.value })} />
                  <input style={premiumInput} placeholder="Assigned to" value={taskForm.assignee} onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })} />
                  <input style={premiumInput} type="date" value={taskForm.due} onChange={(e) => setTaskForm({ ...taskForm, due: e.target.value })} />
                </div>
                <button style={goldButton} onClick={addTask}>Save Task</button>

                <div style={{ marginTop: 16 }}>
                  <label style={premiumLabel}>Filter: </label>
                  <select style={premiumInput} value={taskFilter} onChange={(e) => setTaskFilter(e.target.value)}>
                    <option>All</option>
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>
                </div>
              </section>

              <section style={sectionStyle}>
                <SectionTitle title="Tasks" icon="▣" />
                {filteredTasks.length === 0 ? (
                  <p>No tasks yet.</p>
                ) : (
                  filteredTasks.map((task) => (
                    <div key={task.id} style={itemStyle}>
                      <div style={{ flex: 1 }}>
                        <strong style={{ color: "#f5d76e" }}>{task.title}</strong>
                        <br />
                        <small>{task.project} • {task.assignee} • Due {task.dueDate}</small>
                        <br />
                        <small>Status: {task.status} • Progress: {task.progress}%</small>
                        <ProgressBar value={task.progress} />
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button style={goldButton} onClick={() => updateTaskStatus(task, "In Progress")}>Start</button>
                        <button style={goldButton} onClick={() => updateTaskStatus(task, "Completed")}>Complete</button>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {(activeSection === "dashboard" || activeSection === "bookings") && (
            <div style={twoCol}>
              <section style={sectionStyle}>
                <SectionTitle title="Studio Booking" icon="◉" />
                <div style={grid2}>
                  <input style={premiumInput} placeholder="Client" value={bookingForm.client} onChange={(e) => setBookingForm({ ...bookingForm, client: e.target.value })} />
                  <select style={premiumInput} value={bookingForm.service} onChange={(e) => setBookingForm({ ...bookingForm, service: e.target.value })}>
                    <option>Studio Photography</option>
                    <option>Street Photography</option>
                    <option>Music Session</option>
                    <option>Video Shoot</option>
                    <option>Podcast Recording</option>
                  </select>
                  <input style={premiumInput} type="date" value={bookingForm.date} onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })} />
                  <input style={premiumInput} type="time" value={bookingForm.time} onChange={(e) => setBookingForm({ ...bookingForm, time: e.target.value })} />
                  <input style={premiumInput} type="number" placeholder="Hours" value={bookingForm.hours} onChange={(e) => setBookingForm({ ...bookingForm, hours: e.target.value })} />
                  <input style={premiumInput} type="number" placeholder="Amount" value={bookingForm.amount} onChange={(e) => setBookingForm({ ...bookingForm, amount: e.target.value })} />
                </div>
                <button style={goldButton} onClick={addBooking}>Save Booking</button>
              </section>

              <section style={sectionStyle}>
                <SectionTitle title="Studio Booking Calendar" icon="◆" />
                <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
                  <label style={premiumLabel}>Select date:</label>
                  <input style={premiumInput} type="date" value={calendarDate} onChange={(e) => setCalendarDate(e.target.value)} />
                  <strong style={{ color: "#f5d76e" }}>{calendarBookings.length} bookings</strong>
                  <strong style={{ color: "#f5d76e" }}>Revenue: {money(totalBookingRevenueForDay)}</strong>
                </div>

                {calendarBookings.length === 0 ? (
                  <p>No bookings for this date.</p>
                ) : (
                  calendarBookings.map((booking) => (
                    <div key={booking.id} style={calendarItemStyle(booking.service)}>
                      <div>
                        <strong>{formatBookingTime(booking.time)}</strong> — {booking.client}
                        <br />
                        <small>{booking.service} • {booking.hours} hr(s)</small>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <strong>{money(booking.amount)}</strong>
                        <br />
                        <button style={goldButton} onClick={() => togglePaid(booking.id)}>
                          {booking.paid ? "Paid" : "Mark Paid"}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {(activeSection === "dashboard" || activeSection === "finance") && (
            <div style={twoCol}>
              <section style={sectionStyle}>
                <SectionTitle title="Add Income / Expense" icon="◍" />
                <div style={grid2}>
                  <select style={premiumInput} value={moneyForm.type} onChange={(e) => setMoneyForm({ ...moneyForm, type: e.target.value })}>
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                  </select>
                  <input style={premiumInput} type="date" value={moneyForm.date} onChange={(e) => setMoneyForm({ ...moneyForm, date: e.target.value })} />
                  {moneyForm.type === "income" ? (
                    <input style={premiumInput} placeholder="Source" value={moneyForm.source} onChange={(e) => setMoneyForm({ ...moneyForm, source: e.target.value })} />
                  ) : (
                    <input style={premiumInput} placeholder="Category" value={moneyForm.category} onChange={(e) => setMoneyForm({ ...moneyForm, category: e.target.value })} />
                  )}
                  <input style={premiumInput} placeholder="Description" value={moneyForm.description} onChange={(e) => setMoneyForm({ ...moneyForm, description: e.target.value })} />
                  <input style={premiumInput} type="number" placeholder="Amount" value={moneyForm.amount} onChange={(e) => setMoneyForm({ ...moneyForm, amount: e.target.value })} />
                </div>
                <button style={goldButton} onClick={addMoneyRecord}>Save Record</button>
              </section>

              <section style={sectionStyle}>
                <SectionTitle title="Finance Activity" icon="◎" />
                <div style={twoColInner}>
                  <div>
                    <div style={subTitle}>Recent Income</div>
                    {income.length === 0 ? (
                      <p>No income yet.</p>
                    ) : (
                      [...income]
                        .sort((a, b) => `${b.date}${b.id}`.localeCompare(`${a.date}${a.id}`))
                        .slice(0, 5)
                        .map((row) => (
                          <div key={row.id} style={itemStyle}>
                            <div>
                              <strong style={{ color: "#f5d76e" }}>{row.source}</strong>
                              <br />
                              <small>{row.description}</small>
                              <br />
                              <small>{row.date}</small>
                            </div>
                            <strong>{money(row.amount)}</strong>
                          </div>
                        ))
                    )}
                  </div>

                  <div>
                    <div style={subTitle}>Recent Expenses</div>
                    {expenses.length === 0 ? (
                      <p>No expenses yet.</p>
                    ) : (
                      [...expenses]
                        .sort((a, b) => `${b.date}${b.id}`.localeCompare(`${a.date}${a.id}`))
                        .slice(0, 5)
                        .map((row) => (
                          <div key={row.id} style={itemStyle}>
                            <div>
                              <strong style={{ color: "#f5d76e" }}>{row.category}</strong>
                              <br />
                              <small>{row.description}</small>
                              <br />
                              <small>{row.date}</small>
                            </div>
                            <strong>{money(row.amount)}</strong>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {(activeSection === "dashboard" || activeSection === "bookings") && (
            <section style={sectionStyle}>
              <SectionTitle title="Bookings List" icon="⬢" />
              {bookings.length === 0 ? (
                <p>No bookings yet.</p>
              ) : (
                bookings.map((booking) => (
                  <div key={booking.id} style={itemStyle}>
                    <div>
                      <strong style={{ color: "#f5d76e" }}>{booking.client}</strong>
                      <br />
                      <small>
                        {booking.service} • {booking.date} {formatBookingTime(booking.time)}
                      </small>
                      <br />
                      <small>
                        {booking.hours} hrs • {money(booking.amount)} • {booking.paid ? "Paid" : "Unpaid"}
                      </small>
                    </div>
                    <button style={goldButton} onClick={() => togglePaid(booking.id)}>
                      {booking.paid ? "Mark Unpaid" : "Mark Paid"}
                    </button>
                  </div>
                ))
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

function SectionTitle({ title, icon }: { title: string; icon: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        marginBottom: 14,
      }}
    >
      {iconWrap(icon)}
      <h2 style={{ margin: 0, color: "#f5d76e" }}>{title}</h2>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string;
  icon: string;
}) {
  return (
    <div style={cardStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 8,
        }}
      >
        {iconWrap(icon)}
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 999,
            background:
              "linear-gradient(90deg, rgba(212,175,55,0.0), rgba(212,175,55,0.85))",
          }}
        />
      </div>
      <div style={{ color: "#d6c27a", fontSize: 13 }}>{title}</div>
      <div
        style={{
          color: "#f8f4d8",
          fontWeight: 800,
          fontSize: 24,
          marginTop: 8,
          letterSpacing: 0.2,
        }}
      >
        {value}
      </div>
    </div>
  );
}

function MiniSideStat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: 12,
        borderRadius: 14,
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(212,175,55,0.12)",
      }}
    >
      <div style={{ color: "#d6c27a", fontSize: 12 }}>{label}</div>
      <div style={{ color: "#f5d76e", fontWeight: 800, marginTop: 5 }}>
        {value}
      </div>
    </div>
  );
}

const dashboardGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
  gap: 14,
  marginBottom: 24,
};

const twoCol: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 18,
  marginBottom: 18,
};

const twoColInner: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 16,
};

const cardStyle: React.CSSProperties = {
  border: "1px solid rgba(212, 175, 55, 0.28)",
  borderRadius: 18,
  padding: 18,
  background:
    "linear-gradient(180deg, rgba(24,24,24,0.98) 0%, rgba(10,10,10,0.98) 100%)",
  color: "#f5e7a1",
  boxShadow: "0 8px 30px rgba(0,0,0,0.35)",
};

const sectionStyle: React.CSSProperties = {
  marginBottom: 24,
  padding: 18,
  border: "1px solid rgba(212, 175, 55, 0.2)",
  borderRadius: 22,
  background:
    "linear-gradient(180deg, rgba(18,18,18,0.98) 0%, rgba(8,8,8,0.98) 100%)",
  color: "#f8f4d8",
  boxShadow: "0 10px 35px rgba(0,0,0,0.35)",
};

const itemStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  border: "1px solid rgba(212, 175, 55, 0.16)",
  borderRadius: 14,
  padding: 14,
  marginBottom: 10,
  background: "rgba(255,255,255,0.02)",
  color: "#f5f5f5",
};

const grid2: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
  gap: 12,
  marginBottom: 14,
};

const subTitle: React.CSSProperties = {
  color: "#f5d76e",
  fontWeight: 800,
  marginBottom: 10,
  fontSize: 16,
};

function calendarItemStyle(service: string): React.CSSProperties {
  const lower = String(service || "").toLowerCase();
  let glow = "rgba(212, 175, 55, 0.18)";
  if (lower.includes("music")) glow = "rgba(255, 215, 80, 0.16)";
  else if (lower.includes("video")) glow = "rgba(212, 175, 55, 0.22)";
  else if (lower.includes("street")) glow = "rgba(196, 160, 40, 0.18)";
  else if (lower.includes("studio")) glow = "rgba(255, 215, 120, 0.18)";

  return {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    border: "1px solid rgba(212, 175, 55, 0.22)",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    background: `linear-gradient(180deg, rgba(22,22,22,0.98), rgba(10,10,10,0.98)), ${glow}`,
    color: "#fff8dc",
    boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
  };
}