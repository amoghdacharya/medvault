import { useState, useEffect } from "react";
import { History as HistoryIcon, Search, Filter } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { db } from "../services/firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { Card } from "../components/ui/Card";
import { motion } from "motion/react";

export const History = () => {
  const { currentUser, role, userData } = useAuth();
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterAction, setFilterAction] = useState("all");

  useEffect(() => {
    if (!currentUser || !userData?.uid) return;

    let qLogs;
    if (role === "patient") {
      qLogs = query(
        collection(db, "auditLogs"),
        where("patientId", "==", currentUser.uid)
      );
    } else {
      qLogs = query(
        collection(db, "auditLogs"),
        where("actorId", "==", userData.uid)
      );
    }

    const unsubscribe = onSnapshot(qLogs, (snapshot) => {
      const logsData = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .sort(
          (a: any, b: any) =>
            (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)
        );
      setAuditLogs(logsData);
    });

    return () => unsubscribe();
  }, [currentUser, userData, role]);

  const filteredLogs = auditLogs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.actorName &&
        log.actorName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (log.patientName &&
        log.patientName.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesType =
      filterAction === "all" ||
      (filterAction === "access" && log.action.includes("access")) ||
      (filterAction === "record" && log.action.includes("record")) ||
      (filterAction === "verify" && log.action.includes("verif"));

    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Activity History
          </h1>
          <p className="text-slate-500 mt-2 font-medium">
            Your complete access and activity audit trail for medical data
            tracking.
          </p>
        </div>
        <div className="flex bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl border border-emerald-100 items-center gap-2">
          <HistoryIcon className="h-5 w-5" />
          <span className="font-bold text-sm tracking-wide">
            {auditLogs.length} Total Records
          </span>
        </div>
      </div>

      <Card className="p-4 bg-white/50 border-slate-200">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search history..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-medium"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="pl-10 pr-8 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-bold text-slate-700 appearance-none cursor-pointer"
            >
              <option value="all">All Activities</option>
              <option value="access">Access Control</option>
              <option value="record">Records & Files</option>
              <option value="verify">Integrity Verification</option>
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-1 max-h-[600px] overflow-y-auto custom-scrollbar space-y-2">
          {filteredLogs.length > 0 ? (
            filteredLogs.map((log) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={log.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-100 bg-white hover:bg-slate-50 transition-colors group"
              >
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div className="mt-1 flex-shrink-0 h-10 w-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center group-hover:bg-emerald-50 group-hover:border-emerald-100 group-hover:text-emerald-600 transition-colors text-slate-400">
                    <HistoryIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-base font-bold text-slate-900 truncate">
                      {log.action
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (l: string) => l.toUpperCase())}
                    </h4>
                    <p className="text-sm text-slate-500 mt-1">
                      {log.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full whitespace-nowrap">
                        By {log.actorName} ({log.actorRole})
                      </span>
                      {log.patientName && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full whitespace-nowrap">
                          Patient: {log.patientName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-400 font-bold whitespace-nowrap bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 sm:self-start">
                  {log.timestamp
                    ? new Date(log.timestamp.seconds * 1000).toLocaleString()
                    : "Just now"}
                </div>
              </motion.div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="h-16 w-16 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-4">
                <HistoryIcon className="h-8 w-8 text-slate-300" />
              </div>
              <p className="text-lg font-bold text-slate-900">
                No activity found
              </p>
              <p className="text-slate-500 max-w-sm mt-1">
                We couldn't find any audit logs matching your current filters.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
