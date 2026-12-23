export interface PrinterInfo {
  name: string;
  displayName?: string;
  isDefault?: boolean;
}

declare global {
  interface Window {
    tarangaElectron?: {
      isElectron: boolean;
      getPrinters: () => Promise<PrinterInfo[]>;
      printSilent: (deviceName?: string) => Promise<{ success: boolean; error?: string }>;
    };
  }
}

const PRINTER_KEY = "taranga_preferred_printer";
const SILENT_KEY = "taranga_silent_print";

export function getSavedPrinterName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(PRINTER_KEY) || "";
}

export function setSavedPrinterName(name: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(PRINTER_KEY, name);
}

export function isSilentPrintEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const val = localStorage.getItem(SILENT_KEY);
  return val === null ? true : val === "true";
}

export function setSilentPrintEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SILENT_KEY, String(enabled));
}

export async function triggerThermalPrint(): Promise<void> {
  if (
    typeof window !== "undefined" &&
    window.tarangaElectron?.isElectron &&
    isSilentPrintEnabled()
  ) {
    const deviceName = getSavedPrinterName();
    const res = await window.tarangaElectron.printSilent(deviceName);
    if (res?.success) return;
  }
  window.print();
}
