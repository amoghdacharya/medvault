import { useState, useEffect } from "react";
import {
  X,
  Download,
  FileText,
  Calendar,
  User,
  Pill,
  ShieldCheck,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import { Button } from "./ui/Button";
import { motion, AnimatePresence } from "motion/react";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../store/AuthContext";
import { createAuditLog } from "../services/auditService";

interface PDFViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: {
    id?: string;
    patientId?: string;
    integrityVerified?: boolean;
    lastVerifiedAt?: any;
    title: string;
    description: string;
    fileURL: string;
    createdAt: any;
    uploadedBy: string;
    uploaderName?: string;
    uploaderRole?: string;
    recordHash?: string;
    hashAlgorithm?: string;
    medicines?: Array<{
      name: string;
      dosage: string;
      duration: string;
    }>;
  } | null;
}

export const PDFViewerModal = ({
  isOpen,
  onClose,
  record,
}: PDFViewerModalProps) => {
  const { userData, currentUser } = useAuth();
  const [uploader, setUploader] = useState<{
    name: string;
    role?: string;
  } | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<
    "idle" | "verifying" | "verified" | "tampered"
  >("idle");
  const [decryptedURL, setDecryptedURL] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [decryptionError, setDecryptionError] = useState<string | null>(null);

  useEffect(() => {
    // Reset states
    setVerificationStatus("idle");
    setDecryptedURL(null);
    setDecryptionError(null);

    let objectUrlToRevoke: string | null = null;

    const fetchUploader = async () => {
      if (!record?.uploadedBy) return;
      try {
        const userRef = doc(db, "users", record.uploadedBy);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          setUploader({
            name: userData.name,
            role: userData.role,
          });
        }
      } catch (err) {
        console.error("Error fetching uploader info:", err);
      }
    };

    const preparePDF = async () => {
      if (!record?.fileURL) return;

      // If the record is encrypted, decrypt it for viewing
      if ((record as any).encrypted) {
        setIsDecrypting(true);
        try {
          await createAuditLog({
            action: "file_decryption_started",
            description: `Started decryption for viewing: ${record.title}`,
            actorId: currentUser?.uid || "",
            actorName: userData?.name || "User",
            actorRole: userData?.role || "unknown",
            patientId: record.patientId || null,
            recordId: record.id || null,
          });

          const res = await fetch(record.fileURL);
          if (!res.ok) throw new Error("Failed to fetch encrypted file");
          const encryptedBlob = await res.blob();

          const { importKey, base64ToBuffer, decryptFile } = await import(
            "../services/encryptionService"
          );
          const aesKey = await importKey((record as any).encryptedAESKey);
          const ivBuffer = base64ToBuffer((record as any).iv);

          const decryptedBlob = await decryptFile(
            encryptedBlob,
            aesKey,
            ivBuffer
          );
          const decryptedObjectUrl = URL.createObjectURL(decryptedBlob);
          objectUrlToRevoke = decryptedObjectUrl;
          setDecryptedURL(decryptedObjectUrl);

          await createAuditLog({
            action: "file_decryption_completed",
            description: `Completed decryption for viewing: ${record.title}`,
            actorId: currentUser?.uid || "",
            actorName: userData?.name || "User",
            actorRole: userData?.role || "unknown",
            patientId: record.patientId || null,
            recordId: record.id || null,
          });
        } catch (err: any) {
          console.error("Decryption error:", err);
          setDecryptionError(err.message || "Failed to decrypt record.");
          await createAuditLog({
            action: "file_decryption_failed",
            description: `Failed to decrypt record: ${record.title}`,
            actorId: currentUser?.uid || "",
            actorName: userData?.name || "User",
            actorRole: userData?.role || "unknown",
            patientId: record.patientId || null,
            recordId: record.id || null,
          });
        } finally {
          setIsDecrypting(false);
        }
      } else {
        // Legacy: Not encrypted
        setDecryptedURL(record.fileURL);
      }
    };

    if (isOpen && record) {
      if (record.uploaderName) {
        setUploader({
          name: record.uploaderName,
          role: record.uploaderRole,
        });
      } else {
        fetchUploader();
      }
      preparePDF();
    } else {
      setUploader(null);
    }

    return () => {
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [isOpen, record]);

  if (!record) return null;

  const formattedDate = record.createdAt?.toDate
    ? record.createdAt.toDate().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Unknown Date";

  const uploaderDisplayName =
    uploader?.name ||
    record.uploaderName ||
    (record.uploaderRole === "patient"
      ? "Patient"
      : record.uploaderRole === "doctor"
      ? "Dr. Specialist"
      : record.uploaderRole === "lab"
      ? "Lab Diagnostics"
      : "Medical Professional");

  const uploaderRoleSuffix = uploader?.role
    ? ` (${uploader.role.charAt(0).toUpperCase() + uploader.role.slice(1)})`
    : "";

  const verifyRecordIntegrity = async () => {
    if (!record || !record.recordHash || !record.fileURL) return;

    setVerificationStatus("verifying");
    console.log("Fetching file for verification");

    try {
      await createAuditLog({
        action: "record_verification_started",
        description: `Started integrity verification for record: ${record.title}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "User",
        actorRole: userData?.role || "unknown",
        patientId: record.patientId || null,
        recordId: record.id || null,
      });

      const res = await fetch(record.fileURL);
      if (!res.ok) throw new Error("Failed to fetch file for verification");
      const blob = await res.blob();

      console.log("Regenerating SHA256 hash");
      const { generateSHA256 } = await import("../services/hashService");
      const generatedHash = await generateSHA256(blob);

      console.log("Stored hash:", record.recordHash);
      console.log("Generated hash:", generatedHash);

      const isMatch = generatedHash === record.recordHash;

      if (isMatch) {
        console.log("Integrity verification successful");
        setVerificationStatus("verified");
      } else {
        console.error("Integrity verification failed - Tamper detected!");
        setVerificationStatus("tampered");
      }

      if (record.id) {
        await updateDoc(doc(db, "records", record.id), {
          integrityVerified: isMatch,
          lastVerifiedAt: serverTimestamp(),
        });

        // Update local record object so UI reflects instantly (if needed)
        record.integrityVerified = isMatch;
      }

      await createAuditLog({
        action: isMatch ? "record_verified" : "record_tampered",
        description: isMatch
          ? `Successfully verified record integrity: ${record.title}`
          : `Tampering detected on record: ${record.title}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "User",
        actorRole: userData?.role || "unknown",
        patientId: record.patientId || null,
        recordId: record.id || null,
      });
    } catch (err: any) {
      console.error("Verification Error:", err);
      setVerificationStatus("idle");

      await createAuditLog({
        action: "record_verification_failed",
        description: `Failed to verify record integrity: ${record.title} - ${err.message}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "User",
        actorRole: userData?.role || "unknown",
        patientId: record.patientId || null,
        recordId: record.id || null,
      });
      alert(`Verification failed: ${err.message}`);
    }
  };

  const handleDownload = async () => {
    if (!record || !currentUser) return;
    try {
      await createAuditLog({
        action: "User downloaded record",
        description: `Downloaded record: ${record.title}`,
        actorId: currentUser.uid,
        actorName: userData?.name || "User",
        actorRole: userData?.role || "unknown",
        // We log patientId if we know who the owner is, although we might not if we are a doctor and the record doesn't have it directly. Wait, the record might have patientId!
        // But record props doesn't define patientId. We can skip patientId or add it if it's there.
        patientId: (record as any).patientId || null,
        recordId: (record as any).id || null,
      });
    } catch (e) {
      console.error("Failed to log download:", e);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-5xl h-[90vh] flex flex-col rounded-3xl bg-white shadow-2xl shadow-slate-950/20 overflow-hidden border border-slate-200"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    {record.title}
                  </h3>
                  <div className="flex items-center gap-4 mt-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      {formattedDate}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {decryptedURL && (
                  <a
                    href={decryptedURL}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    onClick={handleDownload}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="hidden sm:flex"
                      type="button"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </a>
                )}
                <button
                  onClick={onClose}
                  className="h-10 w-10 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Content Container */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              {/* PDF Viewer */}
              <div className="flex-1 bg-slate-50 p-4 relative">
                {isDecrypting ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm z-10 rounded-xl">
                    <Loader2 className="h-8 w-8 text-emerald-500 animate-spin mb-4" />
                    <p className="text-sm font-bold text-slate-700">
                      Decrypting Secure Record...
                    </p>
                    <p className="text-xs text-slate-500 mt-2 text-center max-w-xs">
                      Using AES-256-GCM to securely unlock your medical data
                      locally on your device.
                    </p>
                  </div>
                ) : decryptionError ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-white rounded-xl border border-red-100 p-6 text-center">
                    <ShieldAlert className="h-10 w-10 text-red-500 mb-4" />
                    <p className="text-sm font-bold text-slate-900">
                      Decryption Failed
                    </p>
                    <p className="text-xs text-slate-500 mt-2 max-w-sm">
                      {decryptionError}
                    </p>
                  </div>
                ) : decryptedURL ? (
                  <iframe
                    src={`${decryptedURL}#toolbar=0`}
                    className="w-full h-full rounded-xl border border-slate-200 shadow-sm"
                    title="PDF Viewer"
                  ></iframe>
                ) : (
                  <div className="flex items-center justify-center w-full h-full text-slate-400">
                    Preparing document...
                  </div>
                )}
              </div>

              {/* Sidebar Info */}
              <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-slate-100 p-6 overflow-y-auto bg-slate-50/30">
                <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">
                  Metadata
                </h4>
                <div className="space-y-6">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 mb-1">
                      Description
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {record.description ||
                        "No description provided for this record."}
                    </p>
                  </div>

                  {record.medicines && record.medicines.length > 0 && (
                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <Pill className="h-3 w-3 text-emerald-500" /> Prescribed
                        Medications
                      </p>
                      <div className="space-y-3">
                        {record.medicines.map((med, index) => (
                          <div
                            key={index}
                            className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100/50"
                          >
                            <p className="text-sm font-bold text-slate-900">
                              {med.name}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-medium text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                                {med.dosage}
                              </span>
                              <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                {med.duration}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
                        <User className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">
                          Uploaded By
                        </p>
                        <p className="text-sm font-medium text-slate-700">
                          {uploaderDisplayName}
                          {uploaderRoleSuffix}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Integrity Verification Section */}
                  <div className="pt-6 border-t border-slate-100">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">
                      Security & Integrity
                    </p>

                    {!record.recordHash ? (
                      <div className="p-4 rounded-xl bg-slate-100/50 border border-slate-200">
                        <p className="text-xs font-medium text-slate-500">
                          Legacy Record — Hash Not Available
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Uploaded before cryptographic hashing was enforced.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {verificationStatus === "idle" && (
                          <Button
                            variant="outline"
                            className="w-full h-10 border-slate-200 text-slate-600 hover:bg-slate-100 transition-all text-xs font-bold tracking-wider"
                            onClick={verifyRecordIntegrity}
                          >
                            <ShieldCheck className="h-4 w-4 mr-2" /> Verify
                            Record Integrity
                          </Button>
                        )}

                        {verificationStatus === "verifying" && (
                          <div className="p-4 rounded-xl bg-slate-100 flex items-center justify-center gap-2">
                            <Loader2 className="h-4 w-4 text-slate-500 animate-spin" />
                            <p className="text-xs font-bold text-slate-500">
                              Verifying SHA-256...
                            </p>
                          </div>
                        )}

                        {verificationStatus === "verified" && (
                          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col gap-2 relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4 text-emerald-600" />
                              <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                                Verified Secure
                              </p>
                            </div>
                            <p className="text-[10px] text-emerald-600/80 break-all font-mono leading-tight">
                              {record.recordHash}
                            </p>
                          </div>
                        )}

                        {verificationStatus === "tampered" && (
                          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col gap-2 relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-1 h-full bg-rose-500" />
                            <div className="flex items-center gap-2">
                              <ShieldAlert className="h-4 w-4 text-rose-600" />
                              <p className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                                Tamper Detected
                              </p>
                            </div>
                            <p className="text-[10px] text-rose-600/80 leading-tight">
                              The file contents do not match the original
                              blockchain signature.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-8 flex lg:hidden">
                  {decryptedURL && (
                    <a
                      href={decryptedURL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full"
                      download
                      onClick={handleDownload}
                    >
                      <Button className="w-full" type="button">
                        <Download className="h-4 w-4 mr-2" />
                        Download Report
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
