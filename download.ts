import fs from 'fs';
import path from 'path';

async function run() {
  try {
    const res = await fetch('https://ibb.co/x8cJJfbq');
    const html = await res.text();
    const matches = html.match(/https:\/\/i\.ibb\.co\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp|gif)/g);
    
    if (matches && matches.length > 0) {
      const imageUrl = matches[0];
      console.log('Downloading image from:', imageUrl);
      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);
      const buffer = await imgRes.arrayBuffer();
      
      // Save it to public/logo_login.png and all logo paths used in the app
      const targetPath = path.join(process.cwd(), 'public', 'logo_login.png');
      const logo26Path = path.join(process.cwd(), 'public', 'logo26.png');
      const imgLogo26Path = path.join(process.cwd(), 'public', 'images', 'logo26.png');
      const imgLogoPath = path.join(process.cwd(), 'public', 'images', 'logo.png');

      const buf = Buffer.from(buffer);
      fs.writeFileSync(targetPath, buf);
      fs.writeFileSync(logo26Path, buf);
      fs.writeFileSync(imgLogo26Path, buf);
      fs.writeFileSync(imgLogoPath, buf);
      console.log('Successfully saved to all logo paths!');
    } else {
      console.error('Could not find image url on page');
    }
  } catch (err: any) {
    console.error('Error:', err.message);
  }
}

run();
