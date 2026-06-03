import { ethers, BrowserProvider, Contract } from "ethers";
import { getWeb3AuthProvider } from "./web3authService";
import {
  MEDICAL_REGISTRY_ADDRESS,
  isContractConfigured,
} from "./blockchainStatus";

const CONTRACT_ABI = [
  "function CONTRACT_VERSION() external view returns (string)",
  "function registerUser(uint8 role) external",
  "function grantAccess(address user) external",
  "function revokeAccess(address user) external",
  "function addRecord(string memory _recordHash, string memory _cid, address _patientWallet, string memory _recordType) external",
  "function getRecord(string memory _recordHash) external view returns (tuple(uint256 recordId, string recordHash, string cid, address patientWallet, address uploaderWallet, uint256 timestamp, string recordType, string version))",
  "function verifyRecord(string memory _recordHash) external view returns (bool)",
  "function getPatientRecords(address _patientWallet) external view returns (string[] memory)",
  "function hasAccess(address patient, address operator) external view returns (bool)",
  "event RecordAdded(uint256 indexed recordId, string indexed recordHash, string cid, address indexed patientWallet, address indexed uploaderWallet, uint256 timestamp, string recordType)",
  "event AccessGranted(address indexed patientWallet, address indexed user)",
  "event AccessRevoked(address indexed patientWallet, address indexed user)",
  "event UserRegistered(address indexed wallet, uint8 role)",
];

export const getContract = async (): Promise<Contract | null> => {
  try {
    if (!isContractConfigured()) return null;

    const provider = getWeb3AuthProvider();
    if (!provider) return null;

    const ethersProvider = new BrowserProvider(provider as any);
    const signer = await ethersProvider.getSigner();

    return new Contract(MEDICAL_REGISTRY_ADDRESS, CONTRACT_ABI, signer);
  } catch (error) {
    console.error("Failed to initialize contract:", error);
    return null;
  }
};

export const getContractReadOnly = async (): Promise<Contract | null> => {
  try {
    if (!isContractConfigured()) return null;

    const provider = getWeb3AuthProvider();
    if (!provider) return null;

    const ethersProvider = new BrowserProvider(provider as any);
    return new Contract(MEDICAL_REGISTRY_ADDRESS, CONTRACT_ABI, ethersProvider);
  } catch (error) {
    console.error("Failed to initialize read-only contract:", error);
    return null;
  }
};

export const addRecordToBlockchain = async (
  recordHash: string,
  cid: string,
  patientWallet: string,
  recordType: string,
): Promise<{ txHash?: string; success: boolean }> => {
  try {
    const contract = await getContract();
    if (!contract) return { success: false };

    console.log("Preparing blockchain transaction for record:", recordHash);
    const tx = await contract.addRecord(
      recordHash,
      cid,
      patientWallet,
      recordType,
    );

    console.log("Waiting for transaction confirmation...");
    const receipt = await tx.wait();

    console.log("Blockchain transaction successful:", receipt.hash);
    return { txHash: receipt.hash, success: true };
  } catch (error) {
    console.error("Blockchain transaction failed:", error);
    return { success: false };
  }
};

export const checkDoctorAccess = async (
  patientWallet: string,
  doctorWallet: string
): Promise<boolean> => {
  try {
    const contract = await getContractReadOnly();
    if (!contract) return false;

    console.log("Checking doctor access:", { patientWallet, doctorWallet });
    const hasAccess = await contract.hasAccess(patientWallet, doctorWallet);
    return hasAccess;
  } catch (error) {
    console.error("Failed to check doctor access:", error);
    return false;
  }
};

export const grantPatientAccess = async (
  doctorWallet: string
): Promise<{ txHash?: string; success: boolean; error?: string }> => {
  try {
    const contract = await getContract();
    if (!contract) return { success: false, error: "Failed to initialize contract" };

    console.log("Granting access to doctor:", doctorWallet);
    const tx = await contract.grantAccess(doctorWallet);

    console.log("Waiting for transaction confirmation...");
    const receipt = await tx.wait();

    console.log("Access granted successfully:", receipt.hash);
    return { txHash: receipt.hash, success: true };
  } catch (error: any) {
    console.error("Failed to grant access:", error);
    return { success: false, error: error?.message || "Unknown blockchain error" };
  }
};

export const revokePatientAccess = async (
  doctorWallet: string
): Promise<{ txHash?: string; success: boolean; error?: string }> => {
  try {
    const contract = await getContract();
    if (!contract) return { success: false, error: "Failed to initialize contract" };

    console.log("Revoking access from doctor:", doctorWallet);
    const tx = await contract.revokeAccess(doctorWallet);

    console.log("Waiting for transaction confirmation...");
    const receipt = await tx.wait();

    console.log("Access revoked successfully:", receipt.hash);
    return { txHash: receipt.hash, success: true };
  } catch (error: any) {
    console.error("Failed to revoke access:", error);
    return { success: false, error: error?.message || "Unknown blockchain error" };
  }
};
