import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function downloadReportFile(pdfUrl: string, labCode: string = '') {
  if (!pdfUrl) return;
  
  const fileName = `Report-${labCode || 'Zakho'}.pdf`;
  
  if (pdfUrl.startsWith('data:')) {
    try {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Base64 download failed, rendering iframe in new window', err);
      const newWindow = window.open();
      if (newWindow) {
        newWindow.document.write(`<iframe src="${pdfUrl}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
      }
    }
  } else {
    // Standard URL or path
    try {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (pdfUrl.endsWith('.pdf')) {
        link.download = fileName;
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download failed, falling back to window.open', err);
      window.open(pdfUrl, '_blank');
    }
  }
}

export function openReportInNewTab(pdfUrl: string) {
  if (!pdfUrl) return;
  
  if (pdfUrl.startsWith('data:')) {
    try {
      const newWindow = window.open();
      if (newWindow) {
        newWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>ڕاپۆرت - بینین</title>
              <style>
                body, html { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background-color:#0f172a; }
                iframe { border:0; width:100%; height:100%; }
              </style>
            </head>
            <body>
              <iframe src="${pdfUrl}" allowfullscreen></iframe>
            </body>
          </html>
        `);
        newWindow.document.close();
      }
    } catch (err) {
      console.error('Failed to open preview in new window', err);
    }
  } else {
    window.open(pdfUrl, '_blank');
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
    return billionStr + (rem > 0 ? " / " + helper(rem) : "");
  }

  return helper(num);
}
