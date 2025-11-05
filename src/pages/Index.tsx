import { useState, useEffect } from "react";
import { FileUpload } from "@/components/FileUpload";
import { ProcessingLoader } from "@/components/ProcessingLoader";
import { StepIndicator } from "@/components/StepIndicator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Download, FileText, Sparkles, SlidersHorizontal, WifiOff } from "lucide-react";
import { toast } from "sonner";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const Index = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedFileUrl, setProcessedFileUrl] = useState<string | null>(null);
  const [apiHealthy, setApiHealthy] = useState(false);

  // 🧭 Manual style toggle and settings
  const [useManualStyle, setUseManualStyle] = useState(false);
  const [manualStyle, setManualStyle] = useState({
    font_size: 12,
    line_spacing: 1.5, // fixed 1.5 line spacing
    bold_ratio: 0.1,
    justification: "justify",
  });

  const steps = [
    { number: 1, label: "Upload & Choose Style" },
    { number: 2, label: "Generate Styled PDF" },
  ];

  // ✅ Check backend connection
  useEffect(() => {
    const checkAPI = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/`);
        const data = await res.json();
        if (data.message?.includes("running")) {
          setApiHealthy(true);
        } else throw new Error("Unhealthy API");
      } catch {
        setApiHealthy(false);
        toast.error("⚠️ Backend not reachable. Ensure FastAPI is running on port 8000.");
      }
    };

    checkAPI();
    const interval = setInterval(checkAPI, 10000); // auto-retry every 10 seconds
    return () => clearInterval(interval);
  }, []);

  // ✅ File Upload Handler
  const handleFileUpload = (file: File, type: "source" | "reference") => {
    if (file.type !== "application/pdf") {
      toast.error("Please upload only PDF files!");
      return;
    }
    if (type === "source") {
      setSourceFile(file);
      toast.success("📄 Source PDF uploaded!");
    } else {
      setReferenceFile(file);
      toast.success("📘 Reference PDF uploaded!");
    }
  };

  // ✅ Handle Generate Styled PDF
  const handleGenerate = async () => {
    if (!sourceFile) {
      toast.error("Please upload a source PDF!");
      return;
    }

    if (!useManualStyle && !referenceFile) {
      toast.error("Please upload a reference PDF or enable manual style mode!");
      return;
    }

    if (!apiHealthy) {
      toast.error("Backend not reachable — check FastAPI server!");
      return;
    }

    setIsProcessing(true);
    setCurrentStep(2);

    try {
      const formData = new FormData();
      formData.append("source_pdf", sourceFile);
      if (useManualStyle) {
        formData.append("manual_style", JSON.stringify(manualStyle));
      } else if (referenceFile) {
        formData.append("reference_pdf", referenceFile);
      }

      const response = await fetch(`${API_BASE_URL}/process-pdf-style/`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(err || "PDF generation failed");
      }

      const blob = await response.blob();
      if (blob.type !== "application/pdf") {
        throw new Error("Invalid file format returned from backend");
      }

      const downloadUrl = URL.createObjectURL(blob);
      setProcessedFileUrl(downloadUrl);
      toast.success("🎉 Styled PDF generated successfully!");
    } catch (error: any) {
      console.error(error);
      toast.error(`Failed: ${error.message || "Error generating PDF"}`);
      setCurrentStep(1);
    } finally {
      setIsProcessing(false);
    }
  };

  // ✅ Download
  const handleDownload = () => {
    if (!processedFileUrl) return;
    const link = document.createElement("a");
    link.href = processedFileUrl;
    link.download = `styled_${sourceFile?.name || "document.pdf"}`;
    link.click();
    toast.success("📥 Download started!");
  };

  // ✅ Reset
  const handleReset = () => {
    setSourceFile(null);
    setReferenceFile(null);
    setProcessedFileUrl(null);
    setUseManualStyle(false);
    setManualStyle({ font_size: 12, line_spacing: 1.5, bold_ratio: 0.1, justification: "justify" });
    setCurrentStep(1);
    setIsProcessing(false);
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* HEADER */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50 shadow-elegant-sm">
        <div className="container mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-hero flex items-center justify-center shadow-elegant-md">
            <FileText className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">DocStyler Pro</h1>
            <p className="text-xs text-muted-foreground">
              Style PDFs automatically or manually
            </p>
          </div>

          {!apiHealthy && (
            <div className="ml-auto flex items-center gap-2 text-red-500 text-sm">
              <WifiOff className="w-4 h-4" /> Backend unreachable
            </div>
          )}
        </div>
      </header>

      {/* MAIN */}
      <main className="container mx-auto px-4 py-12">
        <StepIndicator steps={steps} currentStep={currentStep} />
        <div className="max-w-4xl mx-auto">
          {currentStep === 1 && (
            <div className="space-y-10 animate-fade-in text-center">
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
                Upload Source PDF & Choose Style Mode
              </h2>

              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-lg font-semibold mb-2">Source PDF</h3>
                  <FileUpload onFileSelect={(f) => handleFileUpload(f, "source")} />
                </div>
                {!useManualStyle && (
                  <div>
                    <h3 className="text-lg font-semibold mb-2">Reference PDF</h3>
                    <FileUpload onFileSelect={(f) => handleFileUpload(f, "reference")} />
                  </div>
                )}
              </div>

              {/* Style Mode Toggle */}
              <div className="flex items-center justify-center gap-3 mt-6">
                <SlidersHorizontal className="w-4 h-4 text-primary" />
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useManualStyle}
                    onChange={(e) => setUseManualStyle(e.target.checked)}
                    className="accent-primary"
                  />
                  Use manual styling instead
                </label>
              </div>

              {/* Manual Style Inputs */}
              {useManualStyle && (
                <div className="grid md:grid-cols-3 gap-4 mt-6 text-left max-w-xl mx-auto">
                  <div>
                    <Label htmlFor="font_size">Font Size</Label>
                    <Input
                      id="font_size"
                      type="number"
                      value={manualStyle.font_size}
                      onChange={(e) =>
                        setManualStyle({ ...manualStyle, font_size: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="line_spacing">Line Spacing</Label>
                    <Input
                      id="line_spacing"
                      type="number"
                      value={manualStyle.line_spacing}
                      step="0.1"
                      onChange={(e) =>
                        setManualStyle({ ...manualStyle, line_spacing: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="bold_ratio">Bold Ratio</Label>
                    <Input
                      id="bold_ratio"
                      type="number"
                      step="0.05"
                      value={manualStyle.bold_ratio}
                      onChange={(e) =>
                        setManualStyle({ ...manualStyle, bold_ratio: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </div>
              )}

              <Button
                onClick={handleGenerate}
                disabled={!sourceFile || (!referenceFile && !useManualStyle) || !apiHealthy}
                size="lg"
                className="bg-gradient-hero hover:opacity-90 transition-opacity shadow-elegant-md mt-8"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Styled PDF
              </Button>
            </div>
          )}

          {currentStep === 2 && isProcessing && <ProcessingLoader />}

          {currentStep === 2 && !isProcessing && processedFileUrl && (
            <div className="space-y-6 animate-fade-in text-center">
              <h2 className="text-3xl md:text-4xl font-bold text-foreground">
                Your Styled PDF is Ready!
              </h2>
              <Button
                onClick={handleDownload}
                size="lg"
                className="bg-gradient-hero hover:opacity-90 transition-opacity shadow-elegant-md"
              >
                <Download className="w-4 h-4 mr-2" />
                Download PDF
              </Button>
              <Button variant="outline" onClick={handleReset} size="lg">
                Start Over
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Index;
