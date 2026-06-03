import { useState, useEffect } from "react";
import { useAuth } from "../store/AuthContext";
import { Card } from "../components/ui/Card";
import {
  FileText,
  FlaskConical,
  User,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Shield
} from "lucide-react";
import { db } from "../services/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  orderBy,
} from "firebase/firestore";

export const IssuedRecords = () => {
  const { userData, currentUser } = useAuth();
  const [issuedRecords, setIssuedRecords] = useState<any[]>([]);
  const [patients, setPatients] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.uid) return;

    const q = query(
      collection(db, "records"),
      where("uploadedBy", "==", currentUser.uid),
      orderBy("createdAt", "desc"),
    );

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        const recordsData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as any[];

        // Find unique patient IDs that we don't have names for
        const patientIds = Array.from(
          new Set(recordsData.map((r) => r.patientId)),
        );
        const newPatientIds = patientIds.filter((id) => !patients[id]);

        if (newPatientIds.length > 0) {
          // Fetch patient names
          const fetchedPatients = { ...patients };
          for (const pid of newPatientIds) {
            try {
              const userQ = query(
                collection(db, "users"),
                where("__name__", "==", pid),
              );
              const userSnap = await getDocs(userQ);
              if (!userSnap.empty) {
                fetchedPatients[pid] = userSnap.docs[0].data().name;
              } else {
                fetchedPatients[pid] = "Unknown Patient";
              }
            } catch (err) {
              console.error(`Error fetching patient ${pid}:`, err);
            }
          }
          setPatients(fetchedPatients);
        }

        setIssuedRecords(recordsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching issued records:", error);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [currentUser?.uid]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
          Issued <span className="text-emerald-600">Records</span>
        </h1>
        <p className="text-slate-500">
          All medical records and diagnostic reports issued by{" "}
          {userData?.name || "this facility"}.
        </p>
      </div>

      <Card
        title="Repository History"
        description="Complete audit trail of all lab-uploaded immutable records"
      >
        {loading ? (
          <div className="space-y-4 py-10">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 w-full bg-slate-100 animate-pulse rounded-2xl"
              ></div>
            ))}
          </div>
        ) : issuedRecords.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest pl-2">
                    Patient
                  </th>
                  <th className="pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Report Title
                  </th>
                  <th className="pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Integrity
                  </th>
                  <th className="pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                    IPFS CID
                  </th>
                  <th className="pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Date
                  </th>
                  <th className="pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right pr-2">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {issuedRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="group hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="py-4 pl-2">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {patients[record.patientId] || "Loading..."}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono tracking-tighter uppercase">
                            {record.patientId?.substring(0, 8)}...
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-emerald-500" />
                        <p className="text-sm font-medium text-slate-700">
                          {record.title}
                        </p>
                      </div>
                    </td>
                    <td className="py-4">
                      {record.integrityVerified === true && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </span>
                      )}
                      {record.integrityVerified === false && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                          <ShieldAlert className="h-3 w-3" />
                          Tampered
                        </span>
                      )}
                      {record.recordHash && (record.integrityVerified === undefined || record.integrityVerified === null) && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                          <Shield className="h-3 w-3" />
                          Not Verified
                        </span>
                      )}
                    </td>
                    <td className="py-4">
                      <code className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded-md">
                        {record.cid?.substring(0, 12)}...
                      </code>
                    </td>
                    <td className="py-4 text-xs text-slate-500">
                      {record.createdAt?.toDate().toLocaleDateString() ||
                        "Pending"}
                    </td>
                    <td className="py-4 text-right pr-2">
                      <a
                        href={record.fileURL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors text-xs font-bold uppercase tracking-widest"
                      >
                        View IPFS <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 text-center">
            <div className="h-20 w-20 rounded-full bg-white flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-50 mb-6">
              <FlaskConical className="h-10 w-10 opacity-20" />
            </div>
            <h3 className="text-xl font-bold text-slate-700 tracking-tight">
              No records have been issued yet.
            </h3>
            <p className="text-sm mt-1 text-slate-400 max-w-sm">
              When you upload diagnostic reports for patients, they will be
              listed here as permanent blockchain-linked records.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
};
