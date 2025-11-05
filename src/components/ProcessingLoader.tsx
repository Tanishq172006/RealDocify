import { Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useEffect, useState } from "react";

interface ProcessingLoaderProps {
  message?: string;
}

export const ProcessingLoader = ({ message = "Formatting your PDF..." }: ProcessingLoaderProps) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev;
        return prev + 10;
      });
    }, 500);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 animate-fade-in">
      <div className="relative">
        <Loader2 className="w-16 h-16 text-primary animate-spin" />
        <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse-glow" />
      </div>
      
      <div className="text-center space-y-3 max-w-md">
        <h3 className="text-2xl font-semibold text-foreground">{message}</h3>
        <p className="text-muted-foreground">
          Please wait while we apply your custom styling
        </p>
      </div>

      <div className="w-full max-w-md space-y-2">
        <Progress value={progress} className="h-2" />
        <p className="text-xs text-center text-muted-foreground">{progress}% Complete</p>
      </div>
    </div>
  );
};
