import { useState, useCallback, DragEvent, ChangeEvent, MouseEvent } from 'react';
import { Upload, X, FileText, CheckCircle2 } from 'lucide-react';
import { Button } from './ui/Button';
import { cn } from '../lib/utils';

interface FileUploadProps {
  onFileSelect: (file: File | null) => void;
  selectedFile: File | null;
}

export const FileUpload = ({ onFileSelect, selectedFile }: FileUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      if (file.type === 'application/pdf') {
        onFileSelect(file);
      } else {
        alert('Only PDF files are allowed.');
      }
    }
  }, [onFileSelect]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type === 'application/pdf') {
        onFileSelect(file);
      } else {
        alert('Only PDF files are allowed.');
        // Clear input
        if (e.target) e.target.value = '';
      }
    }
  };

  const removeFile = (e: MouseEvent) => {
    e.stopPropagation();
    onFileSelect(null);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'relative group cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-300 p-8 flex flex-col items-center justify-center text-center',
        isDragging 
          ? 'border-emerald-500 bg-emerald-50/50' 
          : 'border-slate-200 hover:border-emerald-400 hover:bg-slate-50/50',
        selectedFile && 'border-emerald-500 bg-emerald-50/30'
      )}
      onClick={() => document.getElementById('file-input')?.click()}
    >
      <input
        id="file-input"
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      {selectedFile ? (
        <div className="space-y-4">
          <div className="relative mx-auto h-20 w-16 bg-white rounded-lg border border-emerald-200 shadow-md flex items-center justify-center text-emerald-500 overflow-hidden">
             <FileText className="h-10 w-10" />
             <div className="absolute top-0 right-0 p-1">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 bg-white rounded-full translate-x-1/2 -translate-y-1/2" />
             </div>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800 truncate max-w-[200px]">
              {selectedFile.name}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • PDF Document
            </p>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-rose-500 hover:bg-rose-50 hover:text-rose-600"
            onClick={removeFile}
          >
            <X className="h-4 w-4 mr-1.5" />
            Remove File
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-4 h-16 w-16 rounded-2xl bg-white flex items-center justify-center text-slate-400 border border-slate-100 shadow-sm transition-all group-hover:scale-110 group-hover:text-emerald-500 group-hover:border-emerald-200">
            <Upload className="h-8 w-8" />
          </div>
          <div>
            <p className="text-base font-bold text-slate-900">
              {isDragging ? 'Drop report here' : 'Select PDF Report'}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">
              Drag and drop your diagnostic PDF here, or click to browse files
            </p>
          </div>
          <div className="mt-6">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
              Maximum Size 10MB
            </span>
          </div>
        </>
      )}
    </div>
  );
};
