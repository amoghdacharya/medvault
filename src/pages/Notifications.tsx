import { useState, useEffect } from "react";
import { useAuth } from "../store/AuthContext";
import { Card } from "../components/ui/Card";
import {
  Bell,
  CheckCircle2,
  FlaskConical,
  Pill,
  Info,
  Clock,
  Trash2,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { db } from "../services/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  updateDoc,
  doc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../lib/utils";

export const Notifications = () => {
  const { currentUser } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", currentUser.uid),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const notificationsData = snapshot.docs
          .map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }))
          .sort((a: any, b: any) => {
            const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return timeB - timeA;
          });
        setNotifications(notificationsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching notifications:", error);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [currentUser]);

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, "notifications", id), { isRead: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, "notifications", id));
    } catch (error) {
      console.error("Error deleting notification:", error);
    }
  };

  const markAllAsRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;

    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, "notifications", n.id), { isRead: true });
    });
    try {
      await batch.commit();
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "lab":
        return <FlaskConical className="h-5 w-5 text-blue-600" />;
      case "prescription":
        return <Pill className="h-5 w-5 text-emerald-600" />;
      case "system":
        return <Info className="h-5 w-5 text-slate-500" />;
      default:
        return <Bell className="h-5 w-5 text-slate-500" />;
    }
  };

  const getIconBg = (type: string) => {
    switch (type) {
      case "lab":
        return "bg-blue-100";
      case "prescription":
        return "bg-emerald-100";
      case "system":
        return "bg-slate-100";
      default:
        return "bg-slate-100";
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Notifications
          </h1>
          <p className="text-slate-500">
            Stay updated on your health reports and medical updates.
          </p>
        </div>
        {notifications.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            className="text-xs font-bold uppercase tracking-widest"
          >
            Mark all as read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 w-full bg-slate-100 animate-pulse rounded-3xl"
            ></div>
          ))}
        </div>
      ) : notifications.length > 0 ? (
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {notifications.map((notification) => (
              <motion.div
                key={notification.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                layout
              >
                <div
                  onClick={() =>
                    !notification.isRead && markAsRead(notification.id)
                  }
                  className={cn(
                    "group relative flex items-start gap-4 p-5 rounded-3xl border transition-all cursor-pointer",
                    notification.isRead
                      ? "bg-white border-slate-100 opacity-75 cursor-default"
                      : "bg-white border-emerald-100 shadow-md shadow-emerald-600/5 ring-1 ring-emerald-500/10",
                  )}
                >
                  {!notification.isRead && (
                    <div className="absolute top-5 right-5 flex items-center gap-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          markAsRead(notification.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-7 px-3 text-[10px] font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 uppercase tracking-widest rounded-full"
                      >
                        Mark as Read
                      </Button>
                      <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                  )}

                  <div
                    className={cn(
                      "h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
                      getIconBg(notification.type),
                    )}
                  >
                    {getIcon(notification.type)}
                  </div>

                  <div className="flex-1 min-w-0 pr-8">
                    <h3
                      className={cn(
                        "text-sm tracking-tight",
                        notification.isRead
                          ? "font-semibold text-slate-600"
                          : "font-bold text-slate-900",
                      )}
                    >
                      {notification.title}
                    </h3>
                    <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                      {notification.message}
                    </p>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <Clock className="h-3 w-3" />
                      {notification.createdAt
                        ? formatDistanceToNow(notification.createdAt.toDate(), {
                            addSuffix: true,
                          })
                        : "Just now"}
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(notification.id);
                    }}
                    className="absolute bottom-5 right-5 p-2 text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="h-20 w-20 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 mb-6 border border-slate-100">
            <Bell className="h-10 w-10 opacity-20" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">
            You’re all caught up!
          </h2>
          <p className="text-slate-500 max-w-md mt-2">
            No new notifications right now. When a lab report or prescription is
            added, it will appear here.
          </p>
          <Button
            onClick={() => window.history.back()}
            variant="outline"
            className="mt-8 border-slate-200"
          >
            Go Back
          </Button>
        </div>
      )}
    </div>
  );
};
