import { Web3AuthNoModal } from "@web3auth/no-modal";
import { AuthAdapter } from "@web3auth/auth-adapter";
import.meta.env.VITE_WEB3AUTH_CLIENT_ID
import {
  CHAIN_NAMESPACES,
  WEB3AUTH_NETWORK,
  IProvider,
  WALLET_ADAPTERS,
} from "@web3auth/base";
import { EthereumPrivateKeyProvider } from "@web3auth/ethereum-provider";
import { ethers } from "ethers";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";

console.log("WEB3AUTH SERVICE LOADED");

let web3authInstance: Web3AuthNoModal | null = null;
let web3authProvider: IProvider | null = null;
let isInitializing = false;

const clientId = import.meta.env.VITE_WEB3AUTH_CLIENT_ID || "";

const chainConfig = {
  chainNamespace: CHAIN_NAMESPACES.EIP155,
  chainId: "0xaa36a7", // Sepolia
  // rpcTarget: "https://rpc.ankr.com/eth_sepolia", //gives error
rpcTarget:"https://eth-sepolia.g.alchemy.com/v2/TvTEoYycHVOsPSKNa7Y7k",
  displayName: "Ethereum Sepolia",
  blockExplorerUrl: "https://sepolia.etherscan.io",
  ticker: "ETH",
  tickerName: "Ethereum",
};

export const initWeb3Auth = async () => {
  if (web3authInstance) return web3authInstance;

  if (!clientId || clientId === "") {
    console.warn(
      "Wallet initialization skipped: VITE_WEB3AUTH_CLIENT_ID is missing.",
    );
    return null;
  }

  if (isInitializing) {
    console.log("Wallet initialization skipped (already in progress)");
    return null;
  }

  isInitializing = true;

  try {
    console.log("Initializing Web3Auth");
    console.log("Client ID:", clientId);
    console.log("Creating EthereumPrivateKeyProvider");
    const privateKeyProvider = new EthereumPrivateKeyProvider({
      config: { chainConfig },
    });

    console.log("Creating Web3Auth instance");
    const web3auth = new Web3AuthNoModal({
      clientId,
      web3AuthNetwork: WEB3AUTH_NETWORK.SAPPHIRE_DEVNET,
      privateKeyProvider,
    });

    const authAdapter = new AuthAdapter({
      adapterSettings: {
        uxMode: "popup", // Use popup to avoid interrupting React flow
        loginConfig: {
          jwt: {
            verifier: "medvault-firebase", // Adjust this if your verifier name is different
            typeOfLogin: "jwt",
            clientId,
          },
        },
      },
      privateKeyProvider,
    });

    web3auth.configureAdapter(authAdapter);

    console.log("Calling init");
    await web3auth.init();
    web3authInstance = web3auth;
    web3authProvider = web3auth.provider;
    console.log("Web3Auth initialized successfully");
  } catch (error) {
    console.log("Wallet initialization failed");
    console.error(error);
  } finally {
    isInitializing = false;
  }

  return web3authInstance;
};

// export const getWalletAddress = async (): Promise<string | null> => {
//   if (!web3authProvider) {
//     console.error(
//       "Web3Auth Provider is unavailable. Cannot fetch wallet address.",
//     );
//     return null;
//   }

//   try {
//     console.log("Fetching signer");
//     console.log("Fetching wallet address");
//     console.log("Creating BrowserProvider");
// const ethersProvider = new ethers.BrowserProvider(
//   web3authProvider as any,
//   {
//     chainId: 11155111,
//     name: "sepolia",
//   }
// );
// // const network = await ethersProvider.getNetwork();
// // console.log("NETWORK:", network);

// console.log("Getting network");
// const network = await ethersProvider.getNetwork();
// console.log("NETWORK:", network);
// console.log("Getting signer");
// const signer = await ethersProvider.getSigner();
//     const address = await signer.getAddress();
//     console.log("Wallet address fetched:", address);
//     return address;
//   } catch (error: any) {
//   console.error("================================");
//   console.error("GET WALLET ADDRESS FAILED");
//   console.error("NAME:", error?.name);
//   console.error("MESSAGE:", error?.message);
//   console.error("STACK:", error?.stack);
//   console.error("FULL ERROR:", error);
//   console.error("================================");
//   return null;
// }
// };


// export const getWalletAddress = async (): Promise<string | null> => {
//   if (!web3authProvider) {
//     console.error(
//       "Web3Auth Provider is unavailable. Cannot fetch wallet address.",
//     );
//     return null;
//   }

//   try {
//     console.log("Fetching signer");
//     console.log("Fetching wallet address");

//     // ADD THESE LINES
//     console.log(
//       "Provider methods:",
//       Object.keys(web3authProvider as any),
//     );

//     try {
//       const accounts = await (web3authProvider as any).request({
//         method: "eth_accounts",
//       });

//       console.log("ETH ACCOUNTS:", accounts);
//     } catch (err) {
//       console.error("ETH_ACCOUNTS FAILED:", err);
//     }

//     console.log("Creating BrowserProvider");

//     const ethersProvider = new ethers.BrowserProvider(
//       web3authProvider as any,
//       {
//         chainId: 11155111,
//         name: "sepolia",
//       }
//     );

//     console.log("Getting network");
//     const network = await ethersProvider.getNetwork();
//     console.log("NETWORK:", network);

//     console.log("Getting signer");
//     const signer = await ethersProvider.getSigner();

//     const address = await signer.getAddress();

//     console.log("Wallet address fetched:", address);

//     return address;
//   } catch (error: any) {
//     console.error("================================");
//     console.error("GET WALLET ADDRESS FAILED");
//     console.error("NAME:", error?.name);
//     console.error("MESSAGE:", error?.message);
//     console.error("STACK:", error?.stack);
//     console.error("FULL ERROR:", error);
//     console.error("================================");

//     return null;
//   }
// };//temp added

// export const getWalletAddress = async (): Promise<string | null> => {
//   if (!web3authProvider) {
//     console.error("No Web3Auth provider");
//     return null;
//   }

//   try {
//     console.log("Trying eth_accounts");

//     const accounts = await (web3authProvider as any).request({
//       method: "eth_accounts",
//     });

//     console.log("ETH ACCOUNTS:", accounts);

//     if (accounts && accounts.length > 0) {
//       return accounts[0];
//     }

//     console.log("Trying eth_requestAccounts");

//     const requestAccounts = await (web3authProvider as any).request({
//       method: "eth_requestAccounts",
//     });

//     console.log("REQUEST ACCOUNTS:", requestAccounts);

//     if (requestAccounts && requestAccounts.length > 0) {
//       return requestAccounts[0];
//     }

//     return null;
//   } catch (error) {
//     console.error("DIRECT PROVIDER WALLET FETCH FAILED:", error);
//     return null;
//   }
// };

//temp added

export const getWalletAddress = async (): Promise<string | null> => {
  if (!web3authProvider) {
    console.error("No provider");
    return null;
  }

  try {
    const accounts = await (web3authProvider as any).request({
      method: "eth_accounts",
    });

    console.log("ETH ACCOUNTS:", accounts);

    if (accounts && accounts.length > 0) {
      return accounts[0];
    }

    return null;
  } catch (err) {
    console.error("ETH_ACCOUNTS ERROR:", err);
    return null;
  }
};//end of temp added


export const connectWallet = async (firebaseUser: any) => {
  console.log("connectWallet called");
  console.log("Firebase user:", firebaseUser);

  if (!firebaseUser || !firebaseUser.uid) {
    console.log("Wallet initialization failed");
    console.error("Web3Auth error: User is not authenticated.");
    return null;
  }

  try {
    console.log("Checking existing wallet session");
    const web3auth = await initWeb3Auth();
    if (!web3auth) {
      console.log("Wallet initialization failed");
      return null; // App continues to function normally
    }

    if (web3auth.status !== "connected") {
      console.log("Connecting wallet");
      const idToken = await firebaseUser.getIdToken(true);
      console.log("Firebase JWT fetched");
      console.log("Authenticating with Web3Auth silently");

    
      try {
  const provider = await web3auth.connectTo(
    WALLET_ADAPTERS.AUTH,
    {
      loginProvider: "jwt",
      extraLoginOptions: {
        id_token: idToken,
        verifierIdField: "sub",
      },
    }
  );


  

  console.log("CONNECT RESULT:", provider);
  console.log("================================");
console.log("PROVIDER TYPE:", typeof provider);
console.log("PROVIDER VALUE:", provider);
console.log("================================");

web3authProvider = provider || web3auth.provider;
console.log("FINAL PROVIDER:", web3authProvider);
} 


catch (err) {
  console.error("WEB3AUTH LOGIN FAILED:", err);
}

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Wallet connection timeout")), 15000),
      );

      
      console.log("Web3Auth connected successfully");
      console.log("Wallet connected successfully");
    } else {
      // Already connected
      web3authProvider = web3auth.provider;
      console.log("Wallet connected successfully");
    }
    console.log("WEB3AUTH STATUS:", web3auth.status);
    console.log("WEB3AUTH FULL OBJECT:", web3auth);
console.log("WEB3AUTH CONNECTED:", web3auth.connected);
console.log("WEB3AUTH PROVIDER:", web3auth.provider);

if (web3auth.status === "errored") {
  console.error("ERROR STATE DETECTED");
  console.error(web3auth);
}
    console.log("WEB3AUTH OBJECT:", web3auth);
console.log("WEB3AUTH CONNECTED:", web3auth.connected);
console.log("WEB3AUTH CURRENT PROVIDER:", web3auth.provider);
if (web3auth.status === "errored") {
  console.error("WEB3AUTH ERROR STATE DETECTED");
}
console.log("WEB3AUTH PROVIDER:", web3auth.provider);
    console.log("Provider:", web3authProvider);

    if (!web3authProvider) {
      console.log("Wallet initialization failed: provider is undefined");
      return null;
    }

const address = await getWalletAddress();

console.log("================================");
console.log("WALLET ADDRESS RESULT:", address);
console.log("USER UID:", firebaseUser.uid);
console.log("================================");
    

    if (address) {
  console.log("Updating Firestore wallet data");

  try {
    const userRef = doc(db, "users", firebaseUser.uid);

    console.log("USER UID:", firebaseUser.uid);
    console.log("WALLET ADDRESS:", address);

    await updateDoc(userRef, {
      walletAddress: address,
      web3Connected: true,
      walletUpdatedAt: serverTimestamp(),
    });

    console.log("Wallet details saved to Firestore");
  } catch (firestoreError) {
    console.error("FIRESTORE UPDATE ERROR:");
    console.error(firestoreError);
  }
}

    return address;
  } catch (error) {
    console.log("Wallet initialization failed");
    console.error(error);
    return null; // Ensure failure here doesn't impact everything else
  }
};

export const getWeb3AuthProvider = (): IProvider | null => {
  return web3authProvider;
};

export const logoutWallet = async () => {
  try {
    if (!web3authInstance) {
      console.log("Wallet logout skipped (not initialized)");
      return;
    }

    if (web3authInstance.status === "connected") {
      await web3authInstance.logout();
      console.log("Web3Auth wallet disconnected.");
    } else {
      console.log("Wallet logout skipped (already disconnected)");
    }
  } catch (error) {
    console.error("Failed to logout Web3Auth wallet:", error);
    console.error(error);
  } finally {
    web3authProvider = null;
  }
};
