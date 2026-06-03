import { useState, useEffect } from "react";
import { useAuth } from "../store/AuthContext";
import { Card } from "../components/ui/Card";
import {
  UploadCloud,
  FileText,
  FlaskConical,
  Search,
  ArrowRight,
  CheckCircle2,
  User,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { FileUpload } from "../components/FileUpload";
import { db } from "../services/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { createAuditLog } from "../services/auditService";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../lib/utils";

export const LabDashboard = () => {
  const { userData, currentUser } = useAuth();
  const [patients, setPatients] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPatients = async () => {
      console.log("Fetching patients...");
      try {
        const q = query(
          collection(db, "users"),
          where("role", "==", "patient")
        );
        const querySnapshot = await getDocs(q);
        console.log(`Lab Dashboard: Found ${querySnapshot.size} patients`);
        const patientData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          uid: doc.id,
          ...doc.data(),
        }));
        setPatients(patientData);
      } catch (err) {
        console.error("CRITICAL: Error fetching patients:", err);
        setError("Connection error: Could not load patient registry.");
      }
    };

    fetchPatients();
  }, [currentUser?.uid]);

  const filteredPatients = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleUpload = async () => {
    if (!selectedPatient || !file || !title) {
      setError("Please select a patient and fill in all required fields.");
      return;
    }

    // Optional: Limit file size to 10MB (consistent with UI tooltip)
    if (file.size > 10 * 1024 * 1024) {
      setError("File size exceeds 10MB limit.");
      return;
    }

    setIsUploading(true);
    setError(null);
    console.log("Starting IPFS upload for patient:", selectedPatient.name);
    console.log("File details:", {
      name: file.name,
      size: file.size,
      type: file.type,
    });

    try {
      const patientId = selectedPatient.uid || selectedPatient.id;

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
        description: `Started encryption for lab report: ${title}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Lab Facility",
        actorRole: "lab",
        patientId: patientId,
        patientName: selectedPatient.name,
      });

      await createAuditLog({
        action: "file_encryption_completed",
        description: `Completed encryption for lab report: ${title}`,
        actorId: currentUser?.uid || "",
        actorName: userData?.name || "Lab Facility",
        actorRole: "lab",
        patientId: patientId,
        patientName: selectedPatient.name,
      });

      // 2. Upload to Pinata (IPFS)
      console.log("Uploading file to Pinata");

      const apiKey = import.meta.env.VITE_PINATA_API_KEY;
      const secretKey = import.meta.env.VITE_PINATA_SECRET_KEY;

      if (!apiKey || !secretKey) {
        throw new Error(
          "Pinata API keys are not configured. Please add them to your environment variables."
        );
      }

      const formData = new FormData();
      formData.append("file", encryptedFile);

      // Add metadata to Pinata (optional but good practice)
      const metadata = JSON.stringify({
        name: `${title} - ${selectedPatient.name}`,
        keyvalues: {
          patientId: patientId,
          uploadedBy: currentUser?.uid || "unknown",
          recordTitle: title,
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
        throw new Error(
          errorData.error || "Failed to upload to IPFS via Pinata"
        );
      }

      const data = await res.json();
      const cid = data.IpfsHash;
      console.log("CID received:", cid);
      const fileURL = `https://gateway.pinata.cloud/ipfs/${cid}`;

      console.log("IPFS Upload successful:", { cid, fileURL });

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
        const patientWallet =
          selectedPatient.walletAddress || selectedPatient.id;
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
        patientId: patientId,
        uploadedBy: currentUser?.uid,
        uploaderRole: "lab",
        uploaderName: userData?.name ? `Lab: ${userData.name}` : "Lab Facility",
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
      console.log("Firestore record saved successfully.");

      // 5. Create Notification for Patient
      try {
        await addDoc(collection(db, "notifications"), {
          userId: patientId,
          title: "New Lab Report Issued",
          message: `A new diagnostic report (${title}) has been uploaded by ${
            userData?.name || "Lab Facility"
          }.`,
          type: "lab",
          isRead: false,
          createdAt: serverTimestamp(),
        });

        await createAuditLog({
          action: "Lab uploaded record",
          description: `Uploaded new report: ${title}`,
          actorId: currentUser?.uid || "",
          actorName: userData?.name || "Lab Facility",
          actorRole: "lab",
          patientId: patientId,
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
      // Reset form
      setFile(null);
      setTitle("");
      setDescription("");
      setSelectedPatient(null);

      setTimeout(() => setUploadSuccess(false), 5000);
    } catch (err: any) {
      console.error("CRITICAL Upload error:", err);
      setError(err.message || "Failed to upload record. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
          Lab Services:{" "}
          <span className="text-emerald-600">
            {userData?.name || "Facility"}
          </span>
        </h1>
        <p className="text-slate-500">
          Securely process test results and issue immutable patient records.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Step 1: Select Patient */}
        <div className="xl:col-span-1">
          <Card
            title="1. Select Patient"
            description="Search and select a patient profile"
          >
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all"
              />
            </div>

            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {filteredPatients.length > 0 ? (
                filteredPatients.map((patient) => (
                  <button
                    key={patient.id}
                    onClick={() => setSelectedPatient(patient)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left group",
                      selectedPatient?.id === patient.id
                        ? "border-emerald-500 bg-emerald-50 shadow-sm"
                        : "border-slate-100 hover:border-emerald-200 hover:bg-slate-50"
                    )}
                  >
                    <div
                      className={cn(
                        "h-10 w-10 rounded-full flex items-center justify-center transition-colors",
                        selectedPatient?.id === patient.id
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-400 group-hover:bg-emerald-100 group-hover:text-emerald-600"
                      )}
                    >
                      <User className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {patient.name}
                      </p>
                      <p className="text-xs text-slate-500">{patient.email}</p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-400 italic">
                    No patients found
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Step 2: Upload and Details */}
        <div className="xl:col-span-2">
          <Card
            title="2. Issue Record"
            description="Upload diagnostic report and attach metadata"
            className={cn(
              !selectedPatient &&
                "opacity-50 pointer-events-none transition-opacity"
            )}
          >
            {!selectedPatient && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/40 backdrop-blur-[1px] rounded-2xl">
                <div className="bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                  <ArrowRight className="h-4 w-4" /> Select a patient to begin
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <FileUpload onFileSelect={setFile} selectedFile={file} />

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-white flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-50">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter text-[10px]">
                      Active Recipient
                    </p>
                    <p className="text-sm font-bold text-slate-800 truncate max-w-[200px]">
                      {selectedPatient?.name || "No patient selected"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <Input
                  label="Report Title"
                  placeholder="e.g. Annual Blood Panel Results"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 ml-1">
                    Findings Description
                  </label>
                  <textarea
                    className="flex min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/50"
                    placeholder="Enter key medical findings or summary..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  ></textarea>
                </div>

                {error && (
                  <div className="bg-rose-50 border border-rose-100 rounded-lg p-3">
                    <p className="text-xs text-rose-500 font-medium">{error}</p>
                  </div>
                )}

                <Button
                  className="w-full h-12 uppercase font-bold tracking-widest"
                  isLoading={isUploading}
                  onClick={handleUpload}
                >
                  <UploadCloud className="h-5 w-5 mr-2" />
                  Issue Immutable Record
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <AnimatePresence>
        {uploadSuccess && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl p-8 max-w-sm w-full text-center relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500" />
              <div className="flex justify-center mb-6">
                <div className="h-20 w-20 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 animate-bounce">
                  <CheckCircle2 className="h-10 w-10" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">
                Upload Complete!
              </h3>
              <p className="text-slate-500 mb-8 text-sm leading-relaxed">
                The medical record has been successfully pinned to IPFS and
                linked to the patient profile permanently.
              </p>
              <Button
                variant="outline"
                className="w-full h-12 rounded-xl font-bold uppercase tracking-widest border-slate-200"
                onClick={() => setUploadSuccess(false)}
              >
                Continue Processing
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
