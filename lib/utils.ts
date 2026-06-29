import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { toast } from "sonner"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function isZakhoBranch(branchCode?: string | null): boolean {
  if (!branchCode) return true;
  const code = branchCode.trim().toLowerCase();
  return code.includes('zakho') || 
         code.includes('zkh') || 
         code.includes('zax') || 
         code === 'za' ||
         code.startsWith('za') ||
         branchCode.includes('زاخۆ') ||
         code === '';
}

export function getSafePreviewUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:')) {
    try {
      const parts = url.split(',');
      const header = parts[0];
      const base64Data = parts[1];
      const mimeType = header.match(/:(.*?);/)?.[1] || 'application/pdf';
      
      const binaryStr = atob(base64Data);
      const len = binaryStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      
      const blob = new Blob([bytes], { type: mimeType });
      return URL.createObjectURL(blob);
    } catch (e) {
      console.error('Error generating blob URL from base64:', e);
      return url; // Fallback to raw data URI if processing fails
    }
  }
  return url;
}

export function downloadReportFile(pdfUrl: string, labCode: string = '') {
  if (!pdfUrl) {
    toast.error("یاسا: چو فایل پێکڤە نەهاتینە دیتن!");
    return;
  }
  
  const fileName = `Report-${labCode || 'Zakho'}.pdf`;
  const isIframe = window.self !== window.top;
  
  let processedUrl = pdfUrl;
  if (pdfUrl.startsWith('data:')) {
    try {
      processedUrl = getSafePreviewUrl(pdfUrl);
    } catch (e) {
      console.error('Error generating blob:', e);
    }
  }

  // Create document in new window fallback
  const openInNewWindow = () => {
    try {
      const newWindow = window.open();
      if (newWindow) {
        newWindow.document.write(`
          <!DOCTYPE html>
          <html lang="ku" dir="rtl">
            <head>
              <meta charset="UTF-8">
              <title>ڕاپۆرتا تاقیگەهێ - ${labCode || 'Zakho'}</title>
              <style>
                body, html { margin: 0; padding: 0; height: 100%; overflow: hidden; background-color: #0f172a; font-family: system-ui, -apple-system, sans-serif; }
                .helper-bar {
                  background: #1e293b;
                  color: #f1f5f9;
                  padding: 12px 24px;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  font-size: 14px;
                  border-bottom: 1px solid #334155;
                  box-sizing: border-box;
                  height: 56px;
                }
                .btn {
                  background: #10b981;
                  color: white;
                  border: none;
                  padding: 8px 18px;
                  border-radius: 8px;
                  cursor: pointer;
                  font-weight: bold;
                  font-size: 12.5px;
                  transition: background 0.2s;
                }
                .btn:hover { background: #059669; }
                .iframe-container {
                  height: calc(100% - 56px);
                  width: 100%;
                }
                iframe, object { width: 100%; height: 100%; border: none; background: white; }
              </style>
            </head>
            <body>
              <div class="helper-bar">
                <span>کۆدێ تاقیگەهێ: <b>${labCode || 'Zakho'}</b></span>
                <div>
                  <button class="btn" onclick="window.print()">چاپکرن / پاشکەوتکرن وەک PDF (Print)</button>
                </div>
              </div>
              <div class="iframe-container">
                <iframe src="${pdfUrl.startsWith('data:') ? pdfUrl : processedUrl}" allowfullscreen></iframe>
              </div>
            </body>
          </html>
        `);
        newWindow.document.close();
      } else {
        toast.error("سیستەمی ڕێگریکار ل پۆپ-ئەپ (Pop-up blocker) چالاکە. لوتفەن پۆپ-ئەپ چالاک بکە دا بشێی ڕاپۆرتێ ببینی.");
      }
    } catch (err) {
      console.error('Failed to open PDF in new window:', err);
      // Last resort: standard navigation
      window.open(processedUrl, '_blank');
    }
  };

  // 1. Double verification - let's try direct download
  try {
    const link = document.createElement('a');
    link.href = processedUrl;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    if (isIframe) {
      // Proactively open a popup inside iframe sandbox preview since direct download is frequently blocked by iframe security policies
      toast.info("ژبەر سستەمی ئایفرێم، فایلەک ل سەر شاشەکا نوو ژی هاتە ڤەکرن.");
      setTimeout(() => {
        openInNewWindow();
      }, 300);
    } else {
      toast.success("ڕاپۆرت دۆنلۆد بوو.");
    }
  } catch (err) {
    console.error('Download failed, using opening window fallback:', err);
    openInNewWindow();
  }
}

export function openReportInNewTab(pdfUrl: string, labCode: string = '') {
  if (!pdfUrl) {
    toast.error("یاسا: چو فایل پێکڤە نەهاتینە دیتن!");
    return;
  }
  
  let processedUrl = pdfUrl;
  if (pdfUrl.startsWith('data:')) {
    try {
      processedUrl = getSafePreviewUrl(pdfUrl);
    } catch (e) {
      console.error('Error generating blob:', e);
    }
  }

  try {
    const newWindow = window.open();
    if (newWindow) {
      newWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ku" dir="rtl">
          <head>
            <meta charset="UTF-8">
            <title>بینینی ڕاپۆرتێ - ${labCode || 'Zakho'}</title>
            <style>
              body, html { margin: 0; padding: 0; height: 100%; overflow: hidden; background-color: #0f172a; font-family: system-ui, -apple-system, sans-serif; }
              .helper-bar {
                background: #1e293b;
                color: #f1f5f9;
                padding: 12px 24px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 14px;
                border-bottom: 1px solid #334155;
                box-sizing: border-box;
                height: 56px;
              }
              .btn {
                background: #10b981;
                color: white;
                border: none;
                padding: 8px 18px;
                border-radius: 8px;
                cursor: pointer;
                font-weight: bold;
                font-size: 12.5px;
                transition: background 0.2s;
              }
              .btn:hover { background: #059669; }
              .iframe-container {
                height: calc(100% - 56px);
                width: 100%;
              }
              iframe, object { width: 100%; height: 100%; border: none; background: white; }
            </style>
          </head>
          <body>
            <div class="helper-bar">
              <span>کۆدێ تاقیگەهێ: <b>${labCode || 'Zakho'}</b></span>
              <div>
                <button class="btn" onclick="window.print()">چاپکرن / پاشکەوتکرن وەک PDF (Print)</button>
              </div>
            </div>
            <div class="iframe-container">
              <iframe src="${pdfUrl.startsWith('data:') ? pdfUrl : processedUrl}" allowfullscreen></iframe>
            </div>
          </body>
        </html>
      `);
      newWindow.document.close();
    } else {
      toast.error("سیستەمی ڕێگریکار ل پۆپ-ئەپ (Pop-up blocker) چالاکە. لوتفەن پۆپ-ئەپ چالاک بکە دا بشێی ڕاپۆرتێ ببینی.");
    }
  } catch (err) {
    console.error('Failed to open PDF in new window:', err);
    window.open(processedUrl, '_blank');
  }
}

export function numberToKurdishWords(num: number): string {
  if (num === 0) return "سفر";
  
  const ones = ["", "ئێک", "دوو", "سێ", "چوار", "پێنج", "شەش", "حەوت", "هەشت", "نۆ"];
  const teens = ["دە", "یازدە", "دوازدە", "سێزدە", "چواردە", "پازدە", "شازدە", "حەڤدە", "هەژدە", "نۆزدە"];
  const tens = ["", "", "بیست", "سی", "چل", "پەنجا", "شەست", "حەفتا", "هەشتا", "نۆد"];
  const hundreds = ["", "سەد", "دووسەد", "سێسەد", "چوارسەد", "پێنجسەد", "شەشسەد", "حەوتسەد", "هەشتسەد", "نۆسەد"];

  function helper(n: number): string {
    if (n === 0) return "";
    
    if (n < 10) {
      return ones[n];
    }
    if (n < 20) {
      return teens[n - 10];
    }
    if (n < 100) {
      const ten = Math.floor(n / 10);
      const rem = n % 10;
      return tens[ten] + (rem > 0 ? " و " + helper(rem) : "");
    }
    if (n < 1000) {
      const hundred = Math.floor(n / 100);
      const rem = n % 100;
      return hundreds[hundred] + (rem > 0 ? " و " + helper(rem) : "");
    }
    if (n < 1000000) {
      const thousand = Math.floor(n / 1000);
      const rem = n % 1000;
      let thousandStr = "";
      if (thousand === 1) {
        thousandStr = "هەزار";
      } else {
        thousandStr = helper(thousand) + " هەزار";
      }
      return thousandStr + (rem > 0 ? " و " + helper(rem) : "");
    }
    if (n < 1000000000) {
      const million = Math.floor(n / 1000000);
      const rem = n % 1000000;
      let millionStr = "";
      if (million === 1) {
        millionStr = "ملیۆنەک";
      } else {
        millionStr = helper(million) + " ملیۆن";
      }
      return millionStr + (rem > 0 ? " و " + helper(rem) : "");
    }
    
    const billion = Math.floor(n / 1000000000);
    const rem = n % 1000000000;
    let billionStr = "";
    if (billion === 1) {
      billionStr = "ملیارەک";
    } else {
      billionStr = helper(billion) + " ملیار";
    }
    return billionStr + (rem > 0 ? " و " + helper(rem) : "");
  }

  return helper(num);
}

