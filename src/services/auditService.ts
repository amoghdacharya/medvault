import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";

export interface AuditLogData {
  action: string;
  description: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  patientId?: string;
  patientName?: string;
  recordId?: string | null;
  metadata?: any;
}

export const createAuditLog = async (data: AuditLogData) => {
  try {
    await addDoc(collection(db, "auditLogs"), {
      ...data,
      timestamp: serverTimestamp()
    });
  } catch (error) {
    console.error("Failed to create audit log:", error);
  }
};
