import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { Card } from "../components/ui/Card";
import {
  FileText,
  Plus,
  Activity,
  LayoutGrid,
  Search,
  UploadCloud,
  X,
  CheckCircle2,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { FileUpload } from "../components/FileUpload";
import { db } from "../services/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  doc,
  updateDoc,
  serverTimestamp,
  orderBy,
} from "firebase/firestore";
import { createAuditLog } from "../services/auditService";
import { RecordCard } from "../components/RecordCard";
import { PDFViewerModal } from "../components/PDFViewerModal";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../lib/utils";

export const PatientDashboard = () => {
  const { userData, currentUser } = useAuth();
  const navigate = useNavigate();
  const [records, setRecords] = useState<any[]>([]);
  const [filter, setFilter] = useState<"all" | "report" | "prescription">(
    "all"
  );
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [accessRequests, setAccessRequests] = useState<any[]>([]);
  const [isProcessingAccess, setIsProcessingAccess] = useState<string | null>(
    null
  );
  const [requestToReject, setRequestToReject] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  useEffect(() => {
    if (!currentUser) return;

    let unsubscribeReq: any;
    let unsubscribeLogs: any;

    const q = query(
      collection(db, "records"),
      where("patientId", "==", currentUser.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const recordsData = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .sort(
            (a: any, b: any) =>
              (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
          );
        setRecords(recordsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching records:", error);
        setLoading(false);
      }
    );

    const qReq = query(
      collection(db, "accessRequests"),
      where("patientId", "==", currentUser.uid)
    );

    unsubscribeReq = onSnapshot(
      qReq,
      (snapshot) => {
        const reqData = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .sort(
            (a: any, b: any) =>
              (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
          );
        setAccessRequests(reqData);
      },
      (error) => {
        console.error("Error fetching access requests:", error);
      }
    );

    const qLogs = query(
      collection(db, "auditLogs"),
      where("patientId", "==", currentUser.uid)
    );

    unsubscribeLogs = onSnapshot(
      qLogs,
      (snapshot) => {
        const logsData = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .sort(
            (a: any, b: any) =>
              (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)
          );
        setAuditLogs(logsData);
      },
      (error) => {
        console.error("Error fetching audit logs:", error);
      }
    );

    return () => {
      unsubscribe();
      if (unsubscribeReq) unsubscribeReq();
      if (unsubscribeLogs) unsubscribeLogs();
    };
  }, [currentUser]);

  const handleApproveAccess = async (request: any) => {
    console.log("Approve button click for request:", request.id);
    setIsProcessingAccess(request.id);
    try {
      const { grantPatientAccess } = await import(
        "../services/contractService"
      );
      const { isBlockchainEnabled } = await import(
        "../services/blockchainStatus"
      );

      let approvalMode = "fallback";
      let fallbackReason = "Blockchain not enabled";
      let txHash = null;

      if (isBlockchainEnabled()) {
        console.log("Blockchain enabled. Retrieving wallets...");
        console.log(
          "Patient Wallet:",
          currentUser?.uid,
          "from auth. Request Patient Wallet:",
          request.patientWallet
        );
        console.log("Doctor Wallet from request:", request.doctorWallet);

        if (!request.doctorWallet || !request.doctorWallet.startsWith("0x")) {
          alert("Invalid doctor wallet address. Cannot approve access.");
          setIsProcessingAccess(null);
          return;
        }

        console.log("Blockchain approval started");
        const res = await grantPatientAccess(request.doctorWallet);
        console.log("grantPatientAccess response:", res);

        if (res.success) {
          console.log("Blockchain approval successful");
          approvalMode = "blockchain";
          txHash = res.txHash;
          fallbackReason = "";
        } else {
          console.log("Blockchain approval failed");
          console.log("Fallback approval activated");
          approvalMode = "fallback";
          fallbackReason = res.error || "Transaction rejected or failed";
        }
      } else {
        console.log("Fallback approval activated");
      }

      console.log("Updating Firestore request status to approved...");
      const updateData: any = {
        status: "approved",
        updatedAt: serverTimestamp(),
        approvalMode: approvalMode,
      };

      if (txHash) updateData.txHash = txHash;
      if (fallbackReason) updateData.fallbackReason = fallbackReason;

      await updateDoc(doc(db, "accessRequests", request.id), updateData);
      console.log("Firestore update successful.");

      await createAuditLog({
        action: "Patient approved access",
        description: `Approved access for Dr. ${request.doctorName}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Patient",
        actorRole: "patient",
        patientId: currentUser?.uid,
        patientName: userData?.name,
        metadata: {
          doctorId: request.doctorId,
          approvalMode,
          fallbackReason: fallbackReason || null,
          txHash: txHash || null,
        },
      });
      alert(`Access approved successfully (${approvalMode}).`);
    } catch (err) {
      console.error("Error in handleApproveAccess:", err);
      alert("An error occurred while approving access.");
    } finally {
      setIsProcessingAccess(null);
    }
  };

  const handleRejectAccess = async (request: any) => {
    setRequestToReject(request);
  };

  const confirmRejectAccess = async () => {
    if (!requestToReject) return;

    setIsProcessingAccess(requestToReject.id);
    try {
      await updateDoc(doc(db, "accessRequests", requestToReject.id), {
        status: "rejected",
        updatedAt: serverTimestamp(),
      });

      await createAuditLog({
        action: "Patient rejected access",
        description: `Rejected access request from Dr. ${requestToReject.doctorName}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Patient",
        actorRole: "patient",
        patientId: currentUser?.uid,
        patientName: userData?.name,
        metadata: {
          doctorId: requestToReject.doctorId,
        },
      });

      setRequestToReject(null);
    } catch (err) {
      console.error("Error rejecting access:", err);
    } finally {
      setIsProcessingAccess(null);
    }
  };

  const handleRevokeAccess = async (request: any) => {
    setIsProcessingAccess(request.id);
    try {
      const { revokePatientAccess } = await import(
        "../services/contractService"
      );
      const { isBlockchainEnabled } = await import(
        "../services/blockchainStatus"
      );

      let revocationMode = "fallback";
      let fallbackReason = "Blockchain not enabled";
      let txHash = null;

      if (isBlockchainEnabled()) {
        console.log("Blockchain revoke started");

        if (!request.doctorWallet || !request.doctorWallet.startsWith("0x")) {
          alert("Invalid doctor wallet address. Cannot revoke access.");
          setIsProcessingAccess(null);
          return;
        }

        const res = await revokePatientAccess(request.doctorWallet);

        if (res.success) {
          console.log("Blockchain revoke successful");
          revocationMode = "blockchain";
          txHash = res.txHash;
          fallbackReason = "";
        } else {
          console.log("Blockchain revoke failed");
          console.log("Fallback revoke activated");
          revocationMode = "fallback";
          fallbackReason = res.error || "Transaction rejected or failed";
        }
      } else {
        console.log("Fallback revoke activated");
      }

      const updateData: any = {
        status: "revoked",
        updatedAt: serverTimestamp(),
        revocationMode: revocationMode,
      };

      if (txHash) updateData.txHash = txHash;
      if (fallbackReason) updateData.fallbackReason = fallbackReason;

      await updateDoc(doc(db, "accessRequests", request.id), updateData);

      await createAuditLog({
        action: "Patient revoked access",
        description: `Revoked access for Dr. ${request.doctorName}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Patient",
        actorRole: "patient",
        patientId: currentUser?.uid,
        patientName: userData?.name,
        metadata: {
          doctorId: request.doctorId,
          revocationMode,
          fallbackReason: fallbackReason || null,
          txHash: txHash || null,
        },
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessingAccess(null);
    }
  };

  const handleRecordClick = async (record: any) => {
    setSelectedRecord(record);
    setIsModalOpen(true);

    await createAuditLog({
      action: "Patient viewed record",
      description: `Viewed record: ${record.title}`,
      actorId: currentUser?.uid || "",
      actorName: userData?.name || "Patient",
      actorRole: "patient",
      patientId: currentUser?.uid,
      patientName: userData?.name,
      recordId: record.id,
    });
  };

  const handleUpload = async () => {
    if (!file || !title) {
      setError("Please provide a title and select a report to upload.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size exceeds 10MB limit.");
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      // 0. Encrypt File
      console.log("Encrypting file");
      const {
        generateAESKey,
        generateIV,
        exportKey,
        encryptFile,
        bufferToBase64,
      } = await import("../services/encryptionService");
      const aesKey = await generateAESKey();
      const iv = generateIV();
      const encryptedBlob = await encryptFile(file, aesKey, iv);
      const encryptedAESKeyStr = await exportKey(aesKey);
      const ivStr = bufferToBase64(iv);
      const encryptedFile = new File([encryptedBlob], file.name, {
        type: "application/octet-stream",
      });

      // 1. Generate SHA256 Hash BEFORE Upload
      console.log("Generating SHA256 hash");
      console.log("File converted to ArrayBuffer");
      const { generateSHA256 } = await import("../services/hashService");
      const recordHash = await generateSHA256(encryptedFile);
      console.log("SHA256 hash generated:", recordHash);

      // Audit log encryption
      await createAuditLog({
        action: "file_encryption_started",
        description: `Started encryption for patient record: ${title}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Patient",
        actorRole: "patient",
        patientId: currentUser?.uid || "",
        patientName: userData?.name || "",
      });

      await createAuditLog({
        action: "file_encryption_completed",
        description: `Completed encryption for patient record: ${title}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Patient",
        actorRole: "patient",
        patientId: currentUser?.uid || "",
        patientName: userData?.name || "",
      });

      // 2. Upload to Pinata (IPFS)
      console.log("Uploading file to Pinata");
      const apiKey = import.meta.env.VITE_PINATA_API_KEY;
      const secretKey = import.meta.env.VITE_PINATA_SECRET_KEY;

      if (!apiKey || !secretKey) {
        throw new Error("Pinata API keys are not configured.");
      }

      const formData = new FormData();
      formData.append("file", encryptedFile);

      const metadata = JSON.stringify({
        name: `${title} - ${userData?.name}`,
        keyvalues: {
          patientId: currentUser?.uid,
          uploadedBy: currentUser?.uid || "unknown",
          recordTitle: title,
          uploaderRole: "patient",
        },
      });
      formData.append("pinataMetadata", metadata);

      const res = await fetch(
        "https://api.pinata.cloud/pinning/pinFileToIPFS",
        {
          method: "POST",
          headers: {
            pinata_api_key: apiKey,
            pinata_secret_api_key: secretKey,
          },
          body: formData,
        }
      );

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to upload to IPFS.");
      }

      const data = await res.json();
      const cid = data.IpfsHash;
      console.log("CID received:", cid);
      const fileURL = `https://gateway.pinata.cloud/ipfs/${cid}`;

      // 3. Optional: Add to smart contract if enabled
      const { isBlockchainEnabled } = await import(
        "../services/blockchainStatus"
      );
      let txHash = undefined;
      let contractRecordId = undefined;
      let onChainVerified = false;

      if (isBlockchainEnabled()) {
        const { addRecordToBlockchain } = await import(
          "../services/contractService"
        );
        // Users can't access selectedPatient here, it's their own record
        // User's own wallet address must be fetched but we fallback to UID
        const patientWallet = userData?.walletAddress || currentUser?.uid;
        const blockchainResult = await addRecordToBlockchain(
          recordHash,
          cid,
          patientWallet,
          "report"
        );
        if (blockchainResult.success) {
          txHash = blockchainResult.txHash;
          onChainVerified = true;
        }
      }

      // 4. Save to Firestore
      console.log("Saving blockchain metadata");
      await addDoc(collection(db, "records"), {
        patientId: currentUser?.uid,
        uploadedBy: currentUser?.uid,
        uploaderRole: "patient",
        uploaderName: userData?.name || "Patient",
        recordType: "report",
        title,
        description,
        cid: cid,
        fileURL: fileURL,
        fileType: "pdf",
        recordHash,
        hashAlgorithm: "SHA-256",
        integrityVerified: null,
        txHash: txHash || null,
        contractRecordId: contractRecordId || null,
        onChainVerified: onChainVerified,
        encryptionAlgorithm: "AES-256-GCM",
        encryptedAESKey: encryptedAESKeyStr,
        iv: ivStr,
        encrypted: true,
        createdAt: serverTimestamp(),
      });

      // Create Notification for Self
      try {
        await addDoc(collection(db, "notifications"), {
          userId: currentUser?.uid,
          title: "Record Uploaded Successfully",
          message: `Your medical record "${title}" has been securely pinned to IPFS and added to your vault.`,
          type: "system",
          isRead: false,
          createdAt: serverTimestamp(),
        });

        await createAuditLog({
          action: "Patient uploaded record",
          description: `Uploaded new report: ${title}`,
          actorId: currentUser?.uid || "",
          actorName: userData?.name || "Patient",
          actorRole: "patient",
          patientId: currentUser?.uid,
          patientName: userData?.name,
          metadata: {
            cid: cid,
            txHash: txHash || null,
          },
        });
      } catch (notifyErr) {
        console.error("Failed to create notification:", notifyErr);
      }

      setUploadSuccess(true);
      // Reset form
      setFile(null);
      setTitle("");
      setDescription("");

      setTimeout(() => {
        setUploadSuccess(false);
        setIsUploadOpen(false);
      }, 2000);
    } catch (err: any) {
      console.error("Upload error:", err);
      setError(err.message || "Failed to upload record.");
    } finally {
      setIsUploading(false);
    }
  };

  const uniqueDoctorsMap = new Map();

  records
    .filter((record) => record.recordType === "prescription")
    .forEach((record) => {
      // Find the name, default to the one in record if not present, then 'Unknown Doctor'
      // Depending on structure either uploadedByName or uploaderName might be used
      if (!uniqueDoctorsMap.has(record.uploadedBy)) {
        uniqueDoctorsMap.set(record.uploadedBy, record);
      }
    });

  const uniqueConsultations = Array.from(uniqueDoctorsMap.values());

  const filteredRecords = records.filter((record) => {
    if (filter === "all") return true;
    return record.recordType === filter;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Welcome back,{" "}
            <span className="text-emerald-600">
              {userData?.name || "Patient"}
            </span>
          </h1>
          <p className="text-slate-500">
            Your secure digital healthcare vault is active and synchronized.
          </p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <Button
            variant="ghost"
            size="sm"
            className="bg-white shadow-sm text-emerald-600"
            onClick={() => navigate("/my-records")}
          >
            <LayoutGrid className="h-4 w-4 mr-2" /> Records
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-slate-400 hover:text-slate-600"
            onClick={() => navigate("/vitals")}
          >
            <Activity className="h-4 w-4 mr-2" /> Vitals
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card
          className="flex flex-col items-center justify-center p-8 border-dashed border-slate-200 bg-slate-50/50 group hover:border-emerald-300 hover:bg-emerald-50/20 transition-all duration-300 cursor-pointer"
          onClick={() => setIsUploadOpen(true)}
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-400 border border-slate-100 shadow-sm group-hover:scale-110 group-hover:text-emerald-600 transition-all">
            <Plus className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Add Record</h3>
          <p className="mt-1 text-sm text-slate-500 text-center max-w-[200px]">
            Have a physical report? Digitizing it saves lives.
          </p>
          <Button
            variant="outline"
            className="mt-6 w-full font-bold uppercase tracking-widest text-xs pointer-events-none"
          >
            Upload New Record
          </Button>
        </Card>

        <Card title="Quick Stats">
          <div className="grid grid-cols-2 gap-4 h-full">
            <div className="rounded-2xl bg-slate-100/50 p-4 border border-slate-100 flex flex-col justify-center">
              <p className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-1">
                Blood Group
              </p>
              <p className="text-3xl font-black text-slate-900">
                O<span className="text-emerald-600">+</span>
              </p>
            </div>
            <div className="rounded-2xl bg-slate-100/50 p-4 border border-slate-100 flex flex-col justify-center">
              <p className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-1">
                Total Records
              </p>
              <p className="text-3xl font-black text-slate-900">
                {records.length}
              </p>
            </div>
          </div>
        </Card>

        <Card title="Latest Consultation">
          {uniqueConsultations.length > 0 ? (
            <div
              className={cn(
                uniqueConsultations.length > 1
                  ? "max-h-[300px] overflow-y-auto pr-2 space-y-4 custom-scrollbar"
                  : "space-y-4"
              )}
            >
              {uniqueConsultations.map((consultation: any) => (
                <div
                  key={consultation.id}
                  className="group border-b border-slate-100 last:border-0 pb-4 last:pb-0"
                >
                  <div className="flex items-center gap-4 p-4 rounded-2xl border border-blue-50 bg-blue-50/20">
                    <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/20 shrink-0">
                      <Search className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {consultation.title || "Prescription"}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {consultation.uploadedByName ||
                          consultation.uploaderName ||
                          "Unknown Doctor"}
                        {consultation.createdAt &&
                          ` • ${new Date(
                            consultation.createdAt.seconds * 1000
                          ).toLocaleDateString()}`}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    className="w-full mt-2 text-blue-600 text-xs font-bold uppercase tracking-widest"
                  >
                    Connect with Doctor
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-sm font-bold text-slate-600">
                No recent consultations available
              </p>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Pending Access Requests">
          {accessRequests.filter((req) => req.status === "pending").length >
          0 ? (
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {accessRequests
                .filter((req) => req.status === "pending")
                .map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-amber-100 bg-amber-50/30"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {req.doctorName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {req.createdAt
                          ? new Date(
                              req.createdAt.seconds * 1000
                            ).toLocaleDateString()
                          : "Just now"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300"
                        isLoading={isProcessingAccess === req.id}
                        onClick={() => handleRejectAccess(req)}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        className="bg-emerald-500 hover:bg-emerald-600 text-white"
                        isLoading={isProcessingAccess === req.id}
                        onClick={() => handleApproveAccess(req)}
                      >
                        Approve
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-sm font-bold text-slate-600">
                No pending requests
              </p>
            </div>
          )}
        </Card>

        <Card title="Approved Doctors">
          {accessRequests.filter((req) => req.status === "approved").length >
          0 ? (
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {accessRequests
                .filter((req) => req.status === "approved")
                .map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-emerald-100 bg-emerald-50/30"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {req.doctorName}
                      </p>
                      <p className="text-xs text-emerald-600/80 font-medium truncate">
                        {req.doctorWallet.slice(0, 6)}...
                        {req.doctorWallet.slice(-4)}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Approved:{" "}
                        {req.updatedAt
                          ? new Date(
                              req.updatedAt.seconds * 1000
                            ).toLocaleDateString()
                          : ""}
                      </p>
                      {req.approvalMode && (
                        <p className="text-[10px] text-slate-500 mt-1">
                          Approval Method:{" "}
                          <span
                            className={
                              req.approvalMode === "blockchain"
                                ? "text-emerald-500 font-bold capitalize"
                                : "text-amber-500 font-bold capitalize"
                            }
                          >
                            {req.approvalMode}
                          </span>
                          {req.approvalMode === "fallback" &&
                            req.fallbackReason &&
                            ` (${req.fallbackReason})`}
                        </p>
                      )}
                    </div>
                    <div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 whitespace-nowrap"
                        isLoading={isProcessingAccess === req.id}
                        onClick={() => handleRevokeAccess(req)}
                      >
                        Revoke Access
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-sm font-bold text-slate-600">
                No approved doctors
              </p>
            </div>
          )}
        </Card>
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
                  : "text-slate-400 hover:text-slate-600"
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
                  : "text-slate-400 hover:text-slate-600"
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
                  : "text-slate-400 hover:text-slate-600"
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
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRecords.slice(0, 3).map((record) => (
                <RecordCard
                  key={record.id}
                  record={record}
                  onClick={() => handleRecordClick(record)}
                />
              ))}
            </div>
            {filteredRecords.length > 3 && (
              <div className="flex justify-center pt-4">
                <Button
                  variant="outline"
                  onClick={() => navigate("/my-records")}
                  className="rounded-2xl px-8 border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-100 transition-all"
                >
                  View All Records
                </Button>
              </div>
            )}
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

      <AnimatePresence>
        {isUploadOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl p-0 max-w-2xl w-full relative overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    Upload Medical Record
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Add a PDF document to your secure health vault
                  </p>
                </div>
                <button
                  onClick={() => setIsUploadOpen(false)}
                  className="h-10 w-10 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <FileUpload onFileSelect={setFile} selectedFile={file} />

                  <div className="flex items-center gap-3 p-4 rounded-2xl border border-emerald-50 bg-emerald-50/20">
                    <div className="h-10 w-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-600/20">
                      <LayoutGrid className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-0.5">
                        Storage Mode
                      </p>
                      <p className="text-xs font-bold text-emerald-900">
                        IPFS Immutable Pining
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <Input
                    label="Report Title"
                    placeholder="e.g. Health Check 2024"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 ml-1">
                      Description (Optional)
                    </label>
                    <textarea
                      className="flex min-h-[100px] w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/50"
                      placeholder="Summary of the report..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    ></textarea>
                  </div>

                  {error && (
                    <div className="bg-rose-50 border border-rose-100 rounded-lg p-3">
                      <p className="text-xs text-rose-500 font-medium">
                        {error}
                      </p>
                    </div>
                  )}

                  {!uploadSuccess ? (
                    <Button
                      className="w-full h-12 uppercase font-bold tracking-widest"
                      isLoading={isUploading}
                      onClick={handleUpload}
                    >
                      <UploadCloud className="h-5 w-5 mr-2" />
                      Pin to IPFS
                    </Button>
                  ) : (
                    <div className="bg-emerald-500 h-12 w-full rounded-xl flex items-center justify-center gap-2 text-white font-bold animate-in fade-in zoom-in duration-300">
                      <CheckCircle2 className="h-5 w-5" />
                      SUCCESSFULLY UPLOADED
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reject Access Modal */}
      <AnimatePresence>
        {requestToReject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRequestToReject(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 p-6"
            >
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 mb-4">
                  <X className="h-6 w-6 text-rose-600" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">
                  Reject Access Request
                </h3>
                <p className="text-sm text-slate-500 mb-6">
                  Are you sure you want to reject this doctor's access request?
                  <br />
                  <br />
                  The doctor will not be able to view your medical records
                  unless a new request is submitted.
                </p>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setRequestToReject(null)}
                    disabled={isProcessingAccess === requestToReject.id}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 bg-rose-500 hover:bg-rose-600 text-white"
                    isLoading={isProcessingAccess === requestToReject.id}
                    onClick={confirmRejectAccess}
                  >
                    Reject Request
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
