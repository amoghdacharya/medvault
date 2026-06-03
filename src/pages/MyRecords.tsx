import { useState, useEffect } from "react";
import { useAuth } from "../store/AuthContext";
import { Card } from "../components/ui/Card";
import { FileText, Activity, LayoutGrid } from "lucide-react";
import { db } from "../services/firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { RecordCard } from "../components/RecordCard";
import { PDFViewerModal } from "../components/PDFViewerModal";
import { cn } from "../lib/utils";

export const MyRecords = () => {
  const { currentUser } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [filter, setFilter] = useState<"all" | "report" | "prescription">(
    "all",
  );
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "records"),
      where("patientId", "==", currentUser.uid),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const recordsData = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .sort(
            (a: any, b: any) =>
              (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0),
          );
        setRecords(recordsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching records:", error);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [currentUser]);

  const handleRecordClick = (record: any) => {
    setSelectedRecord(record);
    setIsModalOpen(true);
  };

  const filteredRecords = records.filter((record) => {
    // Apply type filter
    if (filter === "all") return true;
    return record.recordType === filter;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            My <span className="text-emerald-600">Health Records</span>
          </h1>
          <p className="text-slate-500">
            Access all your medical documents, prescriptions, and reports in one
            place.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="text-xl font-bold text-slate-900">
            Medical Repository
          </h3>

          <div className="flex bg-slate-100 p-1 rounded-xl w-fit">
            <button
              onClick={() => setFilter("all")}
              className={cn(
                "px-4 py-1.5 text-xs font-bold rounded-lg transition-all",
                filter === "all"
                  ? "bg-white text-emerald-600 shadow-sm"
                  : "text-slate-400 hover:text-slate-600",
              )}
            >
              All
            </button>
            <button
              onClick={() => setFilter("prescription")}
              className={cn(
                "px-4 py-1.5 text-xs font-bold rounded-lg transition-all",
                filter === "prescription"
                  ? "bg-white text-emerald-600 shadow-sm"
                  : "text-slate-400 hover:text-slate-600",
              )}
            >
              Prescriptions
            </button>
            <button
              onClick={() => setFilter("report")}
              className={cn(
                "px-4 py-1.5 text-xs font-bold rounded-lg transition-all",
                filter === "report"
                  ? "bg-white text-emerald-600 shadow-sm"
                  : "text-slate-400 hover:text-slate-600",
              )}
            >
              Reports
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-48 w-full bg-slate-100 animate-pulse rounded-3xl"
              ></div>
            ))}
          </div>
        ) : filteredRecords.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRecords.map((record) => (
              <RecordCard
                key={record.id}
                record={record}
                onClick={() => handleRecordClick(record)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 text-center">
            <FileText className="h-16 w-16 mb-4 opacity-20" />
            <p className="text-xl font-bold text-slate-600">
              {filter === "all"
                ? "Your health vault is empty"
                : `No ${filter}s found`}
            </p>
            <p className="text-sm mt-1 text-slate-400 max-w-sm">
              {filter === "all"
                ? "When diagnostic centers or labs upload your results, they will appear here instantly."
                : `You don't have any medical ${filter}s matching this filter.`}
            </p>
          </div>
        )}
      </div>

      <PDFViewerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        record={selectedRecord}
      />
    </div>
  );
};
