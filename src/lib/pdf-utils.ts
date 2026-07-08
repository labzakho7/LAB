import { PDFDocument, rgb } from 'pdf-lib';
import QRCode from 'qrcode';

/**
 * Converts a base64 string to a Uint8Array.
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Converts a Uint8Array to a base64 string.
 */
function uint8ArrayToBase64(uint8Array: Uint8Array): string {
  let binary = '';
  const len = uint8Array.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(uint8Array[i]);
  }
  return btoa(binary);
}

/**
 * Embeds a QR code containing the verification text into the top-right corner of the first page of the PDF.
 * If the PDF is not a base64 Data URL, it returns the input unchanged.
 * 
 * @param pdfBase64OrUrl The PDF file as a Base64 data URL (or any URL)
 * @param qrTextData The text to embed in the QR code
 * @returns The modified PDF as a Base64 data URL
 */
export async function addQrCodeToPdf(pdfBase64OrUrl: string, qrTextData: string): Promise<string> {
  if (!pdfBase64OrUrl || !pdfBase64OrUrl.startsWith('data:application/pdf;base64,')) {
    return pdfBase64OrUrl;
  }

  try {
    // 1. Generate the QR code as a PNG data URL using the qrcode library
    const qrDataUrl = await QRCode.toDataURL(qrTextData, {
      margin: 1,
      width: 300,
      errorCorrectionLevel: 'H'
    });

    // 2. Decode PDF from base64
    const headerIndex = pdfBase64OrUrl.indexOf(';base64,');
    if (headerIndex === -1) return pdfBase64OrUrl;
    
    const base64Data = pdfBase64OrUrl.substring(headerIndex + 8);
    const pdfBytes = base64ToUint8Array(base64Data);
    
    // 3. Load PDF
    const pdfDoc = await PDFDocument.load(pdfBytes);
    
    // 4. Decode QR image from base64 and embed
    const qrHeaderIndex = qrDataUrl.indexOf(';base64,');
    if (qrHeaderIndex === -1) return pdfBase64OrUrl;
    
    const qrBase64 = qrDataUrl.substring(qrHeaderIndex + 8);
    const qrBytes = base64ToUint8Array(qrBase64);
    const qrImage = await pdfDoc.embedPng(qrBytes);

    // 5. Apply to the first page
    const pages = pdfDoc.getPages();
    if (pages.length > 0) {
      const firstPage = pages[0];
      const { width, height } = firstPage.getSize();
      
      // We will place a 70x70 QR code at the top right of the page
      const size = 70;
      const margin = 20;
      
      const xPos = width - size - margin;
      const yPos = height - size - margin;

      // Draw a solid white background with a subtle border to ensure the QR remains scannable 
      // even if placed on dark backgrounds or dense text.
      firstPage.drawRectangle({
        x: xPos - 4,
        y: yPos - 4,
        width: size + 8,
        height: size + 8,
        color: rgb(1, 1, 1), // White background
      });

      // Draw a subtle border around the QR container
      firstPage.drawRectangle({
        x: xPos - 4,
        y: yPos - 4,
        width: size + 8,
        height: size + 8,
        borderColor: rgb(0.85, 0.88, 0.93), // light slate border
        borderWidth: 1,
      });

      // Draw the QR code image
      firstPage.drawImage(qrImage, {
        x: xPos,
        y: yPos,
        width: size,
        height: size,
      });
    }

    // 6. Save PDF bytes
    const modifiedBytes = await pdfDoc.save();
    
    // 7. Convert back to base64 data URL
    const modifiedBase64 = uint8ArrayToBase64(modifiedBytes);
    const mimeType = pdfBase64OrUrl.substring(5, headerIndex);
    return `data:${mimeType};base64,${modifiedBase64}`;
  } catch (error) {
    console.error('Error embedding QR Code to PDF:', error);
    // Graceful fallback to original PDF
    return pdfBase64OrUrl;
  }
}
