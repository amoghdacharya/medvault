import { useAuth } from '../store/AuthContext';
import { LogOut, User, Bell, Wallet, Loader2 } from 'lucide-react';
import { auth, db } from '../services/firebase';
import { signOut } from 'firebase/auth';
import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

import { createAuditLog } from '../services/auditService';

export const Navbar = () => {
  const { currentUser, role, userData } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [walletStatus, setWalletStatus] = useState<'checking' | 'connected' | 'disconnected'>('disconnected');
  const [walletAddress, setWalletAddress] = useState<string | null>(null);

  useEffect(() => {
    if (userData?.walletAddress) {
      setWalletAddress(userData.walletAddress);
      setWalletStatus('connected');
    }
  }, [userData]);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', currentUser.uid),
      where('isRead', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUnreadCount(snapshot.size);
    }, (error) => {
      console.error("Error fetching unread notifications count:", error);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const handleCheckWallet = async () => {
    try {
      console.log('Wallet status checked');
      setWalletStatus('checking');
      
      const web3authService = await import('../services/web3authService');
      
      const web3auth = await web3authService.initWeb3Auth();
      if (web3auth) {
        console.log('Web3Auth Status:', web3auth.status);
        console.log('Web3Auth Provider State:', web3auth.provider ? 'Available' : 'Unavailable');
      } else {
        console.log('Web3Auth Status: Not initialized');
      }
      
      const address = await web3authService.getWalletAddress();
      
      if (address) {
        console.log('Wallet connected');
        console.log('wallet address fetched:', address);
        setWalletAddress(address);
        setWalletStatus('connected');
      } else {
        console.log('Wallet unavailable');
        setWalletStatus('disconnected');
      }
    } catch (err) {
      console.error('Wallet check failed:', err);
      console.log('Wallet unavailable');
      setWalletStatus('disconnected');
    }
  };

  const handleLogout = async () => {
    try {
      console.log('Starting logout process');
      
      // STEP 1: Safely logout Web3Auth wallet
      try {
        const { logoutWallet } = await import('../services/web3authService');
        await logoutWallet();
        console.log('Web3Auth logout successful');
      } catch (walletError) {
        console.error('Wallet logout failed:', walletError);
      }

      // STEP 2: Logout Firebase Authentication
      if (userData) {
        await createAuditLog({
          action: "User logout",
          description: "User logged out of the system.",
          actorId: userData.uid,
          actorName: userData.name,
          actorRole: userData.role,
        });
      }
      
      await signOut(auth);
      console.log('Firebase logout successful');
      console.log('Logout completed');
      
      // STEP 4: Navigate user to login page
      navigate('/login');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  return (
    <nav className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white/80 px-6 backdrop-blur-md">
      <div className="flex flex-1 items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border bg-slate-50 text-sm">
            <Wallet className="h-4 w-4 text-slate-500" />
            {walletStatus === 'checking' && (
              <span className="flex items-center gap-2 text-slate-500">
                <Loader2 className="h-3 w-3 animate-spin" /> Checking...
              </span>
            )}
            {walletStatus === 'connected' && walletAddress && (
              <span className="text-emerald-600 font-medium text-xs">
                Wallet Connected ({walletAddress.slice(0, 6)}...{walletAddress.slice(-4)})
              </span>
            )}
            {walletStatus === 'disconnected' && (
              <span className="text-slate-500 text-xs">Wallet Not Connected</span>
            )}
          </div>
          <button
            onClick={handleCheckWallet}
            disabled={walletStatus === 'checking'}
            className="text-xs font-medium text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-full transition-colors disabled:opacity-50"
          >
            Check Wallet Status
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button 
          onClick={() => navigate('/notifications')}
          className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 hover:text-slate-900 transition-colors group"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white animate-in zoom-in duration-300">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
          {unreadCount === 0 && (
             <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-slate-200"></span>
          )}
        </button>
        
        <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-slate-900">{userData?.name || currentUser?.email}</p>
            <p className="text-xs uppercase tracking-tighter text-emerald-600 font-bold">{role || 'User'}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
            <User className="h-5 w-5" />
          </div>
          <button
            onClick={handleLogout}
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:text-rose-500 transition-colors"
            title="Logout"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </nav>
  );
};
