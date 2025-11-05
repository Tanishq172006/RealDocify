import { Upload, FileText } from "lucide-react";
import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  accept?: string;
  maxSize?: number;
}

export const FileUpload = ({ onFileSelect, accept = ".pdf,.docx", maxSize = 10 }: FileUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      const file = files[0];
      if (file.size <= maxSize * 1024 * 1024) {
        setSelectedFile(file);
        onFileSelect(file);
      }
    }
  }, [maxSize, onFileSelect]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      const file = files[0];
      if (file.size <= maxSize * 1024 * 1024) {
        setSelectedFile(file);
        onFileSelect(file);
      }
    }
  };

  return (
    <div
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      className={cn(
        "relative rounded-xl border-2 border-dashed p-12 transition-all duration-300",
        isDragging
          ? "border-primary bg-primary/5 shadow-elegant-md"
          : "border-border bg-card hover:border-primary/50 hover:bg-muted/50"
      )}
    >
      <input
        type="file"
        accept={accept}
        onChange={handleFileInput}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
      
      <div className="flex flex-col items-center justify-center gap-4 text-center pointer-events-none">
        {selectedFile ? (
          <>
            <FileText className="w-16 h-16 text-primary animate-slide-up" />
            <div className="space-y-2">
              <p className="text-lg font-semibold text-foreground">{selectedFile.name}</p>
              <p className="text-sm text-muted-foreground">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </>
        ) : (
          <>
            <Upload className="w-16 h-16 text-muted-foreground" />
            <div className="space-y-2">
              <p className="text-lg font-semibold text-foreground">
                Drop your file here or click to browse
              </p>
              <p className="text-sm text-muted-foreground">
                Supports PDF and DOCX files up to {maxSize}MB
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
