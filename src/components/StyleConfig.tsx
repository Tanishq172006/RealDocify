import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface StyleSettings {
  font: string;
  fontSize: number;
  lineSpacing: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  pageSize: string;
  alignment: string;
}

interface StyleConfigProps {
  settings: StyleSettings;
  onSettingsChange: (settings: StyleSettings) => void;
  onTemplateUpload?: (file: File) => void;
}

export const StyleConfig = ({ settings, onSettingsChange, onTemplateUpload }: StyleConfigProps) => {
  const updateSetting = (key: keyof StyleSettings, value: string | number) => {
    onSettingsChange({ ...settings, [key]: value });
  };

  const handleTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onTemplateUpload) {
      onTemplateUpload(file);
    }
  };

  return (
    <Card className="p-6 space-y-6 bg-card border-border shadow-elegant-md animate-fade-in">
      <div>
        <h3 className="text-xl font-semibold mb-4 text-foreground">Style Settings</h3>
        
        {onTemplateUpload && (
          <div className="mb-6 p-4 border-2 border-dashed border-border rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
            <Label className="cursor-pointer flex items-center justify-center gap-2 text-sm font-medium">
              <Upload className="w-4 h-4" />
              Upload Style Template (JSON/TXT)
              <input
                type="file"
                accept=".json,.txt"
                onChange={handleTemplateUpload}
                className="hidden"
              />
            </Label>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="font">Font Type</Label>
          <Select value={settings.font} onValueChange={(value) => updateSetting("font", value)}>
            <SelectTrigger id="font">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Arial">Arial</SelectItem>
              <SelectItem value="Times New Roman">Times New Roman</SelectItem>
              <SelectItem value="Helvetica">Helvetica</SelectItem>
              <SelectItem value="Calibri">Calibri</SelectItem>
              <SelectItem value="Georgia">Georgia</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="fontSize">Font Size (pt)</Label>
          <Input
            id="fontSize"
            type="number"
            min="8"
            max="72"
            value={settings.fontSize}
            onChange={(e) => updateSetting("fontSize", parseInt(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lineSpacing">Line Spacing</Label>
          <Input
            id="lineSpacing"
            type="number"
            min="1"
            max="3"
            step="0.1"
            value={settings.lineSpacing}
            onChange={(e) => updateSetting("lineSpacing", parseFloat(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="pageSize">Page Size</Label>
          <Select value={settings.pageSize} onValueChange={(value) => updateSetting("pageSize", value)}>
            <SelectTrigger id="pageSize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="A4">A4</SelectItem>
              <SelectItem value="Letter">Letter</SelectItem>
              <SelectItem value="Legal">Legal</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="alignment">Text Alignment</Label>
          <Select value={settings.alignment} onValueChange={(value) => updateSetting("alignment", value)}>
            <SelectTrigger id="alignment">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Left</SelectItem>
              <SelectItem value="center">Center</SelectItem>
              <SelectItem value="right">Right</SelectItem>
              <SelectItem value="justify">Justify</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold mb-3 text-foreground">Margins (inches)</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="marginTop">Top</Label>
            <Input
              id="marginTop"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={settings.marginTop}
              onChange={(e) => updateSetting("marginTop", parseFloat(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="marginBottom">Bottom</Label>
            <Input
              id="marginBottom"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={settings.marginBottom}
              onChange={(e) => updateSetting("marginBottom", parseFloat(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="marginLeft">Left</Label>
            <Input
              id="marginLeft"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={settings.marginLeft}
              onChange={(e) => updateSetting("marginLeft", parseFloat(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="marginRight">Right</Label>
            <Input
              id="marginRight"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={settings.marginRight}
              onChange={(e) => updateSetting("marginRight", parseFloat(e.target.value))}
            />
          </div>
        </div>
      </div>
    </Card>
  );
};
