import { jsPDF } from "jspdf";
import QRCode from "qrcode";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function renderTableStandeeCanvas(
  templateImg: HTMLImageElement,
  tableNumber: number,
  targetUrl: string
): Promise<string> {
  // High-res A6 proportions (105mm x 148mm -> 1050 x 1480 px)
  const W = 1050;
  const H = 1480;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Fill warm cream background and draw the ornate standee template
  ctx.fillStyle = "#F6EDD9";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(templateImg, 0, 0, W, H);

  // Sample cream color from left margin near bottom for seamless patch
  const sample = ctx.getImageData(Math.floor(W * 0.18), Math.floor(H * 0.90), 1, 1).data;
  const creamFill = `rgb(${sample[0]}, ${sample[1]}, ${sample[2]})`;

  // Clear old QR inside the ornate inner frame (x: 0.246..0.753, y: 0.445..0.840)
  const boxX = Math.floor(W * 0.248);
  const boxY = Math.floor(H * 0.446);
  const boxW = Math.floor(W * 0.504);
  const boxH = Math.floor(H * 0.394);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Render crisp QR code inside that square
  const qrSize = Math.min(boxW, boxH) - 24;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, targetUrl, {
    width: qrSize,
    margin: 1,
    color: { dark: "#1E0C08", light: "#FFFFFF" },
    errorCorrectionLevel: "M",
  });
  const qrX = boxX + Math.floor((boxW - qrSize) / 2);
  const qrY = boxY + Math.floor((boxH - qrSize) / 2);
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Replace bottom "SCAN FOR MENU" area with crisp "TABLE X" badge
  ctx.fillStyle = creamFill;
  ctx.fillRect(Math.floor(W * 0.22), Math.floor(H * 0.875), Math.floor(W * 0.56), Math.floor(H * 0.055));

  ctx.fillStyle = "#3E140E";
  ctx.font = "bold 46px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`TABLE ${tableNumber}`, W / 2, Math.floor(H * 0.905));

  return canvas.toDataURL("image/jpeg", 0.92);
}

export async function downloadTableQRsA6Pdf(
  baseUrl: string,
  tables: number[],
  fileName = "Taranga-Table-QRs-A6.pdf"
) {
  const templateImg = await loadImage("/taranga-standee-bg.jpg");
  const cleanBase = baseUrl.trim().replace(/\/order.*$/i, "").replace(/\/+$/, "");

  // A6 portrait: 105mm x 148mm, 1 QR standee per page
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a6",
  });

  for (let i = 0; i < tables.length; i++) {
    const t = tables[i];
    if (i > 0) pdf.addPage("a6", "portrait");
    const url = `${cleanBase}/order?table=${t}`;
    const imgData = await renderTableStandeeCanvas(templateImg, t, url);
    pdf.addImage(imgData, "JPEG", 0, 0, 105, 148);
  }

  pdf.save(fileName);
}
