import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  Search,
  Settings,
  ShieldCheck,
  Activity,
  History,
  UploadCloud,
  Bell,
} from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { cn } from "../lib/utils";

export const Sidebar = () => {
  const { role } = useAuth();

  const getLinks = () => {
    const common = [
      { to: `/${role}`, icon: LayoutDashboard, label: "Dashboard" },
      { to: "/notifications", icon: Bell, label: "Notifications" },
    ];

    if (role === "patient") {
      return [
        ...common,
        { to: "/my-records", icon: FileText, label: "My Records" },
        { to: "/vitals", icon: Activity, label: "Vitals" },
        { to: "/history", icon: History, label: "History" },
      ];
    }

    if (role === "doctor") {
      return [
        ...common,
        { to: "/patients", icon: Search, label: "Search Patients" },
        { to: "/appointments", icon: Activity, label: "Appointments" },
        { to: "/history", icon: History, label: "History" },
      ];
    }

    if (role === "lab") {
      return [
        ...common,
        { to: "/issued-records", icon: FileText, label: "Issued Records" },
        { to: "/history", icon: History, label: "History" },
      ];
    }

    return common;
  };

  const links = getLinks();

  return (
    <aside className="sticky left-0 top-0 hidden h-screen w-64 flex-col border-r border-slate-200 bg-white px-4 py-8 lg:flex">
      <div className="flex items-center gap-3 px-2 mb-10">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 shadow-lg shadow-emerald-600/20">
          <ShieldCheck className="h-6 w-6 text-white" />
        </div>
        <span className="text-xl font-bold tracking-tight text-slate-900">
          MedVault
        </span>
      </div>

      <div className="flex-1 space-y-2">
        <p className="px-2 text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">
          Menu
        </p>
        {links.map((link) => (
          <NavLink
            key={`${link.to}-${link.label}`}
            to={link.to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 hover:bg-slate-50",
                isActive
                  ? "bg-emerald-50 text-emerald-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              )
            }
          >
            <link.icon className="h-5 w-5" />
            {link.label}
          </NavLink>
        ))}
      </div>

      <div className="mt-auto pt-6 border-t border-slate-100">
        <NavLink
          to="/settings"
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-500 transition-all hover:bg-slate-50 hover:text-slate-900"
        >
          <Settings className="h-5 w-5" />
          Settings
        </NavLink>
      </div>
    </aside>
  );
};
