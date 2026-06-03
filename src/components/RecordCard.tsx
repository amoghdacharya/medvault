import { FileText, ChevronRight, Calendar, User, ShieldCheck, ShieldAlert, Shield } from 'lucide-react';
import { Card } from './ui/Card';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

interface RecordCardProps {
  key?: string;
  record: {
    id: string;
    title: string;
    description: string;
    createdAt: any;
    uploadedBy: string;
    uploaderName?: string;
    uploaderRole?: string;
    recordType?: string;
    fileType: string;
    integrityVerified?: boolean;
    recordHash?: string;
  };
  onClick: () => void;
}

export const RecordCard = ({ record, onClick }: RecordCardProps) => {
  const isPersonal = record.uploaderRole === 'patient';
  const isPrescription = record.recordType === 'prescription';
  const uploaderDisplayName = record.uploaderName || (
    isPersonal ? "Personal Record" : 
    record.uploaderRole === 'doctor' ? "Dr. Specialist" : 
    record.uploaderRole === 'lab' ? "Lab Diagnostics" : "Verified Professional"
  );
  
  const formattedDate = record.createdAt?.toDate 
    ? record.createdAt.toDate().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : 'Pending';

  return (
    <motion.div
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
    >
      <Card 
        className="cursor-pointer group hover:border-emerald-200 transition-all duration-300"
        onClick={onClick}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-300">
              <FileText className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">{record.title}</h4>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                  {record.fileType}
                </span>
                {isPrescription && (
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                    Prescription
                  </span>
                )}
                {record.integrityVerified === true && (
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                    <ShieldCheck className="h-3 w-3" />
                    Verified
                  </span>
                )}
                {record.integrityVerified === false && (
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                    <ShieldAlert className="h-3 w-3" />
                    Tampered
                  </span>
                )}
                {record.recordHash && (record.integrityVerified === undefined || record.integrityVerified === null) && (
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                    <Shield className="h-3 w-3" />
                    Not Verified
                  </span>
                )}
                <span className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap">
                  <Calendar className="h-3 w-3" />
                  {formattedDate}
                </span>
              </div>
            </div>
          </div>
          <button className="h-8 w-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-all flex-shrink-0">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        
        <div className="mt-4 pt-4 border-t border-slate-50 overflow-hidden">
          <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed">
            {record.description || 'Medical diagnostic report and findings summaries.'}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className={cn(
              "h-6 w-6 rounded-full flex items-center justify-center flex-shrink-0",
              isPersonal ? "bg-amber-100" : "bg-slate-100"
            )}>
              <User className={cn("h-3 w-3", isPersonal ? "text-amber-600" : "text-slate-400")} />
            </div>
            <span className={cn(
              "text-xs font-medium truncate",
              isPersonal ? "text-amber-600" : "text-slate-400"
            )}>
              {uploaderDisplayName}
            </span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-tighter text-slate-300 flex-shrink-0">MedVault Secured</span>
        </div>
      </Card>
    </motion.div>
  );
};
