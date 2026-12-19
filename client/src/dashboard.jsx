
import React from "react";
import "./Dashboard.css";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/";
  };

  const stats = [
    { title: "Total Employees", value: "0", icon: "👥", color: "blue" },
    { title: "Total Tasks", value: "0", icon: "📋", color: "purple" },
    { title: "In Progress", value: "0", icon: "⏳", color: "orange" },
    { title: "Completed Tasks", value: "0", icon: "✅", color: "green" },
  ];

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span>O</span>
          <div>
            <h2>OTM</h2>
            <small>OFFICE MANAGEMENT</small>
          </div>
        </div>

        <p className="menu-label">MAIN MENU</p>

        <nav>
          <a className="menu-item active" href="/dashboard">▦ Dashboard</a>
          <a className="menu-item" href="#employees">♙ Employees</a>
          <a className="menu-item" href="#departments">▤ Departments</a>
          <a className="menu-item" href="#tasks">☑ Tasks</a>
          <a className="menu-item" href="#reports">▥ Reports</a>
        </nav>

        <div className="sidebar-bottom">
          <p className="menu-label">SYSTEM</p>
          <a className="menu-item" href="#settings">⚙ Settings</a>
          <button className="logout-button" onClick={handleLogout}>
            ↪ Logout
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>Dashboard</h1>
            <p>Welcome to Office Task Management System.</p>
          </div>

          <div className="profile">
            <div className="avatar">A</div>
            <div>
              <strong>{user.name || user.fullName || user.email || "Admin"}</strong>
              <small>Administrator</small>
            </div>
          </div>
        </header>

        <section className="welcome-banner">
          <div>
            <h2>Welcome Back, {user.name || "Admin"}! 👋</h2>
            <p>Here is what's happening in your office today.</p>
          </div>
          <span className="banner-icon">📊</span>
        </section>

        <section className="stats-grid">
          {stats.map((stat) => (
            <div className="stat-card" key={stat.title}>
              <div className={`stat-icon ${stat.color}`}>{stat.icon}</div>
              <div>
                <p>{stat.title}</p>
                <h2>{stat.value}</h2>
              </div>
            </div>
          ))}
        </section>

        <section className="dashboard-content">
          <div className="content-card">
            <h3>Recent Tasks</h3>
            <p className="empty-message">No tasks available yet.</p>
          </div>

          <div className="content-card">
            <h3>Quick Overview</h3>
            <div className="overview-item">
              <span>Employees</span><strong>0</strong>
            </div>
            <div className="overview-item">
              <span>Pending Tasks</span><strong>0</strong>
            </div>
            <div className="overview-item">
              <span>Completed Tasks</span><strong>0</strong>
            </div>
          </div>
        </section>

        <footer className="dashboard-footer">
          © 2026 Office Task Management System
        </footer>
      </main>
    </div>
  );
}

export default Dashboard;
