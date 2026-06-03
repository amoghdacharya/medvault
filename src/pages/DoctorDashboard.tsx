import { useState, useEffect, ChangeEvent } from "react";
import { useAuth } from "../store/AuthContext";
import { Card } from "../components/ui/Card";
import {
  Users,
  Calendar,
  Search,
  ClipboardList,
  Filter,
  User,
  ArrowLeft,
  FileText,
  Pill,
  X,
  Clock,
  CheckCircle2,
  Download,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { db } from "../services/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { RecordCard } from "../components/RecordCard";
import { PDFViewerModal } from "../components/PDFViewerModal";
import { createAuditLog } from "../services/auditService";
import { cn } from "../lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { jsPDF } from "jspdf";

interface Medicine {
  name: string;
  dosage: string;
  duration: string;
}

export const DoctorDashboard = () => {
  const { userData } = useAuth();
  const [patients, setPatients] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [patientRecords, setPatientRecords] = useState<any[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hasAccess, setHasAccess] = useState(false);
  const [accessRequestStatus, setAccessRequestStatus] = useState<string | null>(
    null
  );
  const [isRequestingAccess, setIsRequestingAccess] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Prescription Form State
  const [prescriptionForm, setPrescriptionForm] = useState({
    title: "",
    symptoms: "",
    diagnosis: "",
    notes: "",
  });

  const [medicines, setMedicines] = useState<Medicine[]>([
    { name: "", dosage: "Once daily", duration: "5 days" },
  ]);

  const handlePrescriptionChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setPrescriptionForm((prev) => ({ ...prev, [name]: value }));
  };

  const addMedicine = () => {
    setMedicines([
      ...medicines,
      { name: "", dosage: "Once daily", duration: "5 days" },
    ]);
  };

  const removeMedicine = (index: number) => {
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const updateMedicine = (
    index: number,
    field: keyof Medicine,
    value: string
  ) => {
    const updated = [...medicines];
    updated[index][field] = value;
    setMedicines(updated);
  };

  const generatePrescriptionPDF = () => {
    const doc = new jsPDF();
    const date = new Date().toLocaleDateString();

    // UI Constants
    const primaryBlue = [37, 99, 235]; // #2563EB
    const textDark = [17, 24, 39]; // #111827
    const textMedium = [55, 65, 81]; // #374151
    const textMuted = [107, 114, 128]; // #6B7280
    const lightBg = [243, 244, 246]; // #F3F4F6

    // 1. Header Section
    doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.rect(0, 0, 210, 45, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(26);
    doc.setFont("helvetica", "bold");
    doc.text("MedVault", 20, 25);
    doc.setFontSize(14);
    doc.setFont("helvetica", "normal");
    doc.text("PRESCRIPTION", 20, 34);

    doc.setFontSize(10);
    doc.text(`DATE: ${date}`, 190, 25, { align: "right" });
    doc.text(`DOC: Dr. ${userData?.name || "Medical Professional"}`, 190, 32, {
      align: "right",
    });

    // 2. Patient Information Card
    doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
    doc.roundedRect(20, 55, 170, 30, 4, 4, "F");

    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("PATIENT DETAILS", 30, 64);

    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(selectedPatient?.name || "Unknown Patient", 30, 73);

    doc.setTextColor(textMedium[0], textMedium[1], textMedium[2]);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Patient ID: ${selectedPatient?.id?.slice(0, 16) || "N/A"}`,
      30,
      79
    );

    // Helper for sections
    let currentY = 100;
    const renderSection = (title: string, content: string) => {
      if (!content) return;

      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(title.toUpperCase(), 20, currentY);

      // Accent line
      doc.setDrawColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.setLineWidth(0.5);
      doc.line(20, currentY + 2, 40, currentY + 2);

      doc.setTextColor(textMedium[0], textMedium[1], textMedium[2]);
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(content, 170);
      doc.text(lines, 20, currentY + 10);

      currentY += lines.length * 6 + 20;
    };

    // 3. Symptoms & Diagnosis
    renderSection("Key Symptoms", prescriptionForm.symptoms || "None reported");
    renderSection(
      "Clinical Diagnosis",
      prescriptionForm.diagnosis || "Pending active evaluation"
    );

    // 4. Medicines Section (Custom styling)
    doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("PRESCRIBED MEDICINES", 20, currentY);
    doc.line(20, currentY + 2, 40, currentY + 2);
    currentY += 10;

    // Border box for all medicines
    doc.setDrawColor(229, 231, 235); // border gray-200
    doc.setLineWidth(0.3);
    const boxStartY = currentY - 5;

    medicines.forEach((med, index) => {
      doc.setTextColor(textDark[0], textDark[1], textDark[2]);
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");

      const medText = `${med.name} - ${med.dosage} - ${med.duration}`;
      const medLines = doc.splitTextToSize(`${index + 1}. ${medText}`, 160);
      doc.text(medLines, 25, currentY + 2);

      currentY += medLines.length * 6 + 4;
    });

    const boxHeight = Math.max(10, currentY - boxStartY - 2);
    doc.roundedRect(20, boxStartY, 170, boxHeight, 2, 2, "S"); // 'S' for stroke
    currentY += 10;

    // 5. Notes
    if (prescriptionForm.notes) {
      currentY += 10;
      renderSection("Doctor Notes", prescriptionForm.notes);
    }

    // 6. Footer
    doc.setFontSize(9);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    const footerText =
      "This is an electronically generated document secured by IPFS on MedVault.";
    doc.text(footerText, 105, 280, { align: "center" });
    doc.setFontSize(8);
    doc.text(
      "MedVault Integrated Health Ledger - Immutable Clinical Record",
      105,
      286,
      { align: "center" }
    );

    return doc.output("blob");
  };

  const handlePrescriptionSubmit = async () => {
    if (
      !prescriptionForm.title ||
      (!prescriptionForm.diagnosis && medicines.length === 0)
    ) {
      setError(
        "Prescription title and either diagnosis or medicines are required."
      );
      return;
    }

    if (medicines.some((m) => !m.name || !m.dosage || !m.duration)) {
      setError(
        "Please complete all medicine details (name, dosage, duration)."
      );
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const pdfBlob = generatePrescriptionPDF();
      const file = new File([pdfBlob], `prescription_${Date.now()}.pdf`, {
        type: "application/pdf",
      });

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
      const { uid } = JSON.parse(localStorage.getItem("user") || "{}"); // Fallback to UID
      await createAuditLog({
        action: "file_encryption_started",
        description: `Started encryption for prescription: ${prescriptionForm.title}`,
        actorId: userData?.uid || uid,
        actorName: userData?.name || "Medical Professional",
        actorRole: "doctor",
        patientId: selectedPatient.id,
        patientName: selectedPatient.name,
      });

      await createAuditLog({
        action: "file_encryption_completed",
        description: `Completed encryption for prescription: ${prescriptionForm.title}`,
        actorId: userData?.uid || uid,
        actorName: userData?.name || "Medical Professional",
        actorRole: "doctor",
        patientId: selectedPatient.id,
        patientName: selectedPatient.name,
      });

      // 2. Upload to Pinata (IPFS)
      console.log("Uploading file to Pinata");
      const apiKey = import.meta.env.VITE_PINATA_API_KEY;
      const secretKey = import.meta.env.VITE_PINATA_SECRET_KEY;

      if (!apiKey || !secretKey) {
        throw new Error("Pinata API keys are active but not configured.");
      }

      const formData = new FormData();
      formData.append("file", encryptedFile);

      const metadata = JSON.stringify({
        name: `Prescription: ${prescriptionForm.title} - ${selectedPatient.name}`,
        keyvalues: {
          patientId: selectedPatient.id,
          uploadedBy: userData?.uid || "unknown",
          recordType: "prescription",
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
        throw new Error("Failed to pin prescription to IPFS.");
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
        // Prefer explicit wallet address if available
        const patientWallet =
          selectedPatient.walletAddress || selectedPatient.id;
        const blockchainResult = await addRecordToBlockchain(
          recordHash,
          cid,
          patientWallet,
          "prescription"
        );
        if (blockchainResult.success) {
          txHash = blockchainResult.txHash;
          onChainVerified = true;
        }
      }

      // 4. Save to Firestore
      console.log("Saving blockchain metadata");

      await addDoc(collection(db, "records"), {
        patientId: selectedPatient.id,
        uploadedBy: userData?.uid || uid,
        uploaderRole: "doctor",
        uploaderName: userData?.name
          ? userData.name.startsWith("Dr.")
            ? userData.name
            : `Dr. ${userData.name}`
          : "Dr. Medical Professional",
        recordType: "prescription",
        title: prescriptionForm.title,
        description: prescriptionForm.diagnosis,
        medicines: medicines,
        cid: cid,
        fileURL: fileURL,
        fileType: "pdf",
        recordHash: recordHash,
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

      // 5. Create Notification for Patient
      try {
        await addDoc(collection(db, "notifications"), {
          userId: selectedPatient.id,
          title: "New Digital Prescription",
          message: `Dr. ${
            userData?.name || "Medical Professional"
          } has added a new prescription: ${prescriptionForm.title}.`,
          type: "prescription",
          isRead: false,
          createdAt: serverTimestamp(),
        });

        await createAuditLog({
          action: "Doctor created prescription",
          description: `Created prescription: ${prescriptionForm.title}`,
          actorId: userData?.uid || uid,
          actorName: userData?.name || "Medical Professional",
          actorRole: "doctor",
          patientId: selectedPatient.id,
          patientName: selectedPatient.name,
          metadata: {
            cid: cid,
            txHash: txHash || null,
          },
        });
      } catch (notifyErr) {
        console.error("Failed to create notification:", notifyErr);
      }

      setUploadSuccess(true);
      setTimeout(() => {
        setUploadSuccess(false);
        setIsPrescriptionModalOpen(false);
        setPrescriptionForm({
          title: "",
          symptoms: "",
          diagnosis: "",
          notes: "",
        });
        setMedicines([{ name: "", dosage: "Once daily", duration: "5 days" }]);
      }, 2000);
    } catch (err: any) {
      console.error("Prescription error:", err);
      setError(err.message || "Failed to create prescription.");
    } finally {
      setIsUploading(false);
    }
  };

  useEffect(() => {
    let unsubscribeLogs: any;

    const fetchPatients = async () => {
      try {
        const q = query(
          collection(db, "users"),
          where("role", "==", "patient")
        );
        const querySnapshot = await getDocs(q);
        const patientData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setPatients(patientData);
      } catch (err) {
        console.error("Error fetching patients:", err);
      }
    };
    fetchPatients();

    if (userData?.uid) {
      const qLogs = query(
        collection(db, "auditLogs"),
        where("actorId", "==", userData.uid)
      );

      unsubscribeLogs = onSnapshot(qLogs, (snapshot) => {
        const logsData = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .sort(
            (a: any, b: any) =>
              (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)
          );
        setAuditLogs(logsData);
      });
    }

    return () => {
      if (unsubscribeLogs) unsubscribeLogs();
    };
  }, [userData]);

  const handleRequestAccess = async () => {
    if (!selectedPatient || !userData) return;

    const patientWallet = selectedPatient.walletAddress;
    const doctorWallet = userData.walletAddress;

    if (!patientWallet || !patientWallet.startsWith("0x")) {
      alert(
        "This patient has an invalid or missing wallet address. Cannot request access."
      );
      return;
    }

    if (!doctorWallet || !doctorWallet.startsWith("0x")) {
      alert(
        "Your account has an invalid or missing wallet address. Cannot request access."
      );
      return;
    }

    setIsRequestingAccess(true);
    try {
      await addDoc(collection(db, "accessRequests"), {
        doctorId: userData.uid,
        doctorName: userData.name || "Medical Professional",
        doctorWallet: doctorWallet,
        patientId: selectedPatient.id,
        patientName: selectedPatient.name,
        patientWallet: patientWallet,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await createAuditLog({
        action: "Doctor requested access",
        description: `Requested access to patient ${selectedPatient.name}`,
        actorId: userData.uid,
        actorName: userData.name || "Medical Professional",
        actorRole: "doctor",
        patientId: selectedPatient.id,
        patientName: selectedPatient.name,
      });
    } catch (err) {
      console.error("Error requesting access:", err);
    } finally {
      setIsRequestingAccess(false);
    }
  };

  useEffect(() => {
    if (!selectedPatient) return;

    let unsubscribeRecords: any;
    let unsubscribeReq: any;

    const checkAccess = async () => {
      setLoadingRecords(true);

      const patientWallet = selectedPatient.walletAddress || selectedPatient.id;
      const doctorWallet = userData?.walletAddress || userData?.uid;

      let blockchainAccess = false;
      const { isBlockchainEnabled } = await import(
        "../services/blockchainStatus"
      );
      if (isBlockchainEnabled() && doctorWallet && patientWallet) {
        const { checkDoctorAccess } = await import(
          "../services/contractService"
        );
        blockchainAccess = await checkDoctorAccess(patientWallet, doctorWallet);
      }

      const qReq = query(
        collection(db, "accessRequests"),
        where("patientId", "==", selectedPatient.id),
        where("doctorId", "==", userData?.uid)
      );

      unsubscribeReq = onSnapshot(qReq, (snapshot) => {
        let reqStatus = null;
        if (!snapshot.empty) {
          const req = snapshot.docs
            .sort((a, b) => {
              const aTime = a.data().updatedAt?.seconds || 0;
              const bTime = b.data().updatedAt?.seconds || 0;
              return bTime - aTime;
            })[0]
            .data();
          reqStatus = req.status;
          setAccessRequestStatus(reqStatus);
        } else {
          setAccessRequestStatus(null);
        }

        const isApproved = reqStatus === "approved" || blockchainAccess;
        setHasAccess(isApproved);

        if (isApproved) {
          const q = query(
            collection(db, "records"),
            where("patientId", "==", selectedPatient.id)
          );

          if (unsubscribeRecords) unsubscribeRecords();
          unsubscribeRecords = onSnapshot(
            q,
            (snap) => {
              const recordsData = snap.docs
                .map((doc) => ({ id: doc.id, ...doc.data() }))
                .sort(
                  (a: any, b: any) =>
                    (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
                );
              setPatientRecords(recordsData);
              setLoadingRecords(false);
            },
            (err) => {
              console.error("Error fetching patient records:", err);
              setLoadingRecords(false);
            }
          );
        } else {
          setPatientRecords([]);
          setLoadingRecords(false);
        }
      });
    };
    checkAccess();

    return () => {
      if (unsubscribeRecords) unsubscribeRecords();
      if (unsubscribeReq) unsubscribeReq();
    };
  }, [selectedPatient, userData]);

  const filteredPatients = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleRecordClick = async (record: any) => {
    setSelectedRecord(record);
    setIsModalOpen(true);

    await createAuditLog({
      action: "Doctor viewed record",
      description: `Viewed record: ${record.title}`,
      actorId: userData?.uid || "",
      actorName: userData?.name || "Medical Professional",
      actorRole: "doctor",
      patientId: selectedPatient?.id,
      patientName: selectedPatient?.name,
      recordId: record.id,
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
          Doctor's Portal:{" "}
          <span className="text-emerald-600">
            {userData?.name || "Medical Professional"}
          </span>
        </h1>
        <p className="text-slate-500">
          Securely browse patient clinical histories and diagnostic reports.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {!selectedPatient ? (
          <motion.div
            key="list"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="bg-emerald-50/30 border-emerald-100">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm shadow-emerald-600/5">
                    <Users className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                    {patients.length} Total
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Total Patients
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Individuals registered in the network.
                </p>
              </Card>

              <Card className="bg-blue-50/30 border-blue-100">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 shadow-sm shadow-blue-600/5">
                    <Calendar className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
                    Active
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Clinical Reviews
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Pending diagnostic evaluations.
                </p>
              </Card>

              <Card className="bg-purple-50/30 border-purple-100">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600 shadow-sm shadow-purple-600/5">
                    <ClipboardList className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest text-purple-600">
                    MedVault
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Verified Records
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Blockchain secured medical data.
                </p>
              </Card>
            </div>

            <Card title="Patient Registry">
              <div className="mb-6 flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by name, email or medical ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-600 focus:border-emerald-500/50 focus:outline-none shadow-sm transition-all"
                  />
                </div>
                <Button variant="outline" className="h-12 px-6">
                  <Filter className="h-4 w-4 mr-2" /> Filter
                </Button>
              </div>

              {filteredPatients.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPatients.map((patient) => (
                    <button
                      key={patient.id}
                      onClick={() => setSelectedPatient(patient)}
                      className="flex items-center gap-4 p-4 rounded-2xl border border-slate-100 bg-white hover:border-emerald-200 hover:shadow-md hover:shadow-emerald-600/5 transition-all text-left group"
                    >
                      <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-emerald-100 group-hover:text-emerald-600 transition-colors">
                        <User className="h-6 w-6" />
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {patient.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {patient.email}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 text-center">
                  <Search className="h-12 w-12 mb-4 opacity-40" />
                  <p className="text-lg font-medium text-slate-600">
                    No patients matching your search
                  </p>
                  <p className="text-sm mt-1 text-slate-400 max-w-sm">
                    Try searching for a different name or medical
                    identification.
                  </p>
                </div>
              )}
            </Card>
          </motion.div>
        ) : (
          <motion.div
            key="details"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedPatient(null)}
                className="bg-white border border-slate-100 shadow-sm text-slate-600"
              >
                <ArrowLeft className="h-4 w-4 mr-2" /> Back to Registry
              </Button>
            </div>

            <Card className="bg-slate-900 text-white overflow-hidden relative">
              <div className="absolute top-0 right-0 p-8 opacity-10">
                <User className="h-32 w-32" />
              </div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="flex items-center gap-6">
                  <div className="h-20 w-20 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <User className="h-10 w-10" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black">
                      {selectedPatient.name}
                    </h2>
                    <div className="flex items-center gap-4 mt-2">
                      <span className="text-xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                        Patient ID: {selectedPatient.id.slice(0, 8)}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        {selectedPatient.email}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="px-6 py-4 rounded-2xl bg-white/5 border border-white/10 text-center">
                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-1">
                      Records
                    </p>
                    <p className="text-2xl font-black">
                      {patientRecords.length}
                    </p>
                  </div>
                  <div className="px-6 py-4 rounded-2xl bg-white/5 border border-white/10 text-center">
                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-1">
                      Blood
                    </p>
                    <p className="text-2xl font-black">O+</p>
                  </div>
                </div>
                <div className="flex flex-col gap-3 justify-center">
                  {hasAccess && (
                    <Button
                      className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-12 uppercase tracking-widest text-xs"
                      onClick={() => setIsPrescriptionModalOpen(true)}
                    >
                      <Pill className="h-4 w-4 mr-2" /> Create Prescription
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="bg-white/5 border-white/20 text-white hover:bg-white/10 font-bold h-12 uppercase tracking-widest text-xs"
                  >
                    <Download className="h-4 w-4 mr-2" /> Export History
                  </Button>
                </div>
              </div>
            </Card>

            <div className="space-y-4">
              <h3 className="text-xl font-bold text-slate-900 border-l-4 border-emerald-500 pl-4 py-1">
                Clinical Documentation Dashboard
              </h3>

              {!hasAccess ? (
                <div className="flex flex-col items-center justify-center py-24 text-slate-400 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 text-center">
                  <div className="h-16 w-16 mb-4 rounded-full bg-slate-100 flex items-center justify-center text-slate-300">
                    <FileText className="h-8 w-8" />
                  </div>
                  <p className="text-xl font-bold text-slate-600 mb-2">
                    Access not granted by patient.
                  </p>
                  <p className="text-sm text-slate-400 max-w-sm mb-6">
                    You must request access from this patient to view their
                    clinical history and diagnostic reports.
                  </p>

                  {accessRequestStatus === "pending" ? (
                    <Button
                      disabled
                      className="h-12 px-8 bg-amber-500/10 text-amber-600 border-none font-bold uppercase tracking-wider"
                    >
                      Request Pending
                    </Button>
                  ) : accessRequestStatus === "rejected" ? (
                    <div className="flex flex-col items-center gap-4">
                      <span className="text-rose-500 text-sm font-bold uppercase tracking-wider">
                        Access Rejected
                      </span>
                      <Button
                        onClick={handleRequestAccess}
                        isLoading={isRequestingAccess}
                        className="h-12 px-8"
                      >
                        Request Access Again
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={handleRequestAccess}
                      isLoading={isRequestingAccess}
                      className="h-12 px-8"
                    >
                      Request Access
                    </Button>
                  )}
                </div>
              ) : loadingRecords ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-48 w-full bg-slate-100 animate-pulse rounded-3xl"
                    ></div>
                  ))}
                </div>
              ) : patientRecords.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {patientRecords.map((record) => (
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
                    No medical history available
                  </p>
                  <p className="text-sm mt-1 text-slate-400 max-w-sm">
                    This patient does not have any synchronized records in the
                    MedVault network yet.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <PDFViewerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        record={selectedRecord}
      />

      <AnimatePresence>
        {isPrescriptionModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl p-0 max-w-2xl w-full relative overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <Pill className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">
                      Issue Medication
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      Digital Prescription for {selectedPatient?.name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsPrescriptionModalOpen(false)}
                  className="h-10 w-10 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-400 transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8 max-h-[70vh] overflow-y-auto">
                <div className="space-y-6">
                  <Input
                    label="Internal Title"
                    name="title"
                    placeholder="e.g. Weekly Assessment"
                    value={prescriptionForm.title}
                    onChange={handlePrescriptionChange}
                    required
                  />

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 ml-1">
                      Reported Symptoms
                    </label>
                    <textarea
                      name="symptoms"
                      className="flex min-h-[100px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/50"
                      placeholder="Enter patient complaints..."
                      value={prescriptionForm.symptoms}
                      onChange={handlePrescriptionChange}
                    ></textarea>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 ml-1">
                      Clinical Diagnosis
                    </label>
                    <textarea
                      name="diagnosis"
                      className="flex min-h-[100px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/50"
                      placeholder="Enter medical findings..."
                      value={prescriptionForm.diagnosis}
                      onChange={handlePrescriptionChange}
                    ></textarea>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between ml-1">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-1">
                        Prescribed Medicines
                      </label>
                      <button
                        onClick={addMedicine}
                        className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 hover:text-emerald-700 transition-colors"
                      >
                        <Plus className="h-3 w-3" /> Add Medicine
                      </button>
                    </div>

                    <div className="space-y-3">
                      {medicines.map((med, index) => (
                        <div
                          key={index}
                          className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-3 relative group"
                        >
                          <button
                            onClick={() => removeMedicine(index)}
                            className="absolute top-2 right-2 p-1 text-slate-300 hover:text-rose-500 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>

                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                              Medicine Name
                            </label>
                            <input
                              type="text"
                              value={med.name}
                              placeholder="e.g. Paracetamol"
                              onChange={(e) =>
                                updateMedicine(index, "name", e.target.value)
                              }
                              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 transition-all"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                                Dosage
                              </label>
                              <select
                                value={med.dosage}
                                onChange={(e) =>
                                  updateMedicine(
                                    index,
                                    "dosage",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 transition-all appearance-none cursor-pointer"
                              >
                                <option value="Once daily">Once daily</option>
                                <option value="Twice daily">Twice daily</option>
                                <option value="Thrice daily">
                                  Thrice daily
                                </option>
                                <option value="As needed">As needed</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                                Duration
                              </label>
                              <select
                                value={med.duration}
                                onChange={(e) =>
                                  updateMedicine(
                                    index,
                                    "duration",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 transition-all appearance-none cursor-pointer"
                              >
                                <option value="3 days">3 days</option>
                                <option value="5 days">5 days</option>
                                <option value="7 days">7 days</option>
                                <option value="10 days">10 days</option>
                                <option value="14 days">14 days</option>
                                <option value="30 days">30 days</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      ))}

                      {medicines.length === 0 && (
                        <div className="py-8 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl">
                          <p className="text-xs text-slate-400">
                            No medicines added yet.
                          </p>
                          <button
                            onClick={addMedicine}
                            className="mt-2 text-xs font-bold text-emerald-600 hover:underline"
                          >
                            Add your first medicine
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 ml-1">
                      Additional Notes
                    </label>
                    <textarea
                      name="notes"
                      className="flex min-h-[80px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/50"
                      placeholder="Advice or follow-up instructions..."
                      value={prescriptionForm.notes}
                      onChange={handlePrescriptionChange}
                    ></textarea>
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-500">
                  <Clock className="h-4 w-4" />
                  <span className="text-xs font-medium">
                    Auto-dating: {new Date().toLocaleDateString()}
                  </span>
                </div>

                <div className="flex gap-3">
                  {error && (
                    <div className="flex items-center mr-4">
                      <p className="text-[10px] text-rose-500 font-bold uppercase tracking-tight">
                        {error}
                      </p>
                    </div>
                  )}

                  {!uploadSuccess ? (
                    <Button
                      className="h-12 px-8 uppercase font-bold tracking-widest text-xs"
                      isLoading={isUploading}
                      onClick={handlePrescriptionSubmit}
                    >
                      Issue & Sign IPFS Record
                    </Button>
                  ) : (
                    <div className="bg-emerald-500 h-12 px-8 rounded-xl flex items-center justify-center gap-2 text-white font-bold animate-in fade-in zoom-in duration-300">
                      <CheckCircle2 className="h-5 w-5" />
                      RECORD ISSUED
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
