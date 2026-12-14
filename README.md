# Clear Scanner — Aurora Studio

A modern, zero-configuration web-based document scanner, enhancer, OCR, and PDF management studio built with **PHP 8+**, **HTML5**, **CSS3**, and **Vanilla ES6 JavaScript**.

Turn any webcam, mobile camera, image, or PDF into crisp, whitened, multi-page scanned PDFs and searchable text — completely locally without requiring external AI API keys.

---

## Screenshots

### Desktop Workspace
![Clear Scanner Desktop](docs/screenshots/desktop-home.png)

### Mobile Responsive View
![Clear Scanner Mobile](docs/screenshots/mobile-home.png)

---

## Key Features

- **Camera Capture & File Import**: Capture multi-page documents via webcam/mobile camera (with front/rear camera switching) or import images (`JPG`, `PNG`, `WebP`) and multi-page `.pdf` files via PDF.js.
- **4-Point Perspective Correction & Magnifier Loupe**: Interactive corner cropper with a live circular magnifier loupe + crosshair, auto edge detection, and true homography perspective warping.
- **6 Real-Time Scan Filters**: `Original`, `Photo`, `Document`, `Clear` (adaptive background whitening), `Color`, and `Black & White`.
- **Offline Browser OCR**: Client-side text recognition powered by **Tesseract.js** (English, Chinese Simplified/Traditional, Malay, Japanese) with live progress bar, copy, and save — no API key required.
- **Multi-Page PDF & JPG Export**: Generate PDFs with selectable page sizes (`A4`, `Letter`, `Legal`, `Fit to Image`), live in-modal PDF preview, Print, Email, Share, and Download. Export selected pages as JPG with adjustable quality.
- **Document & Folder Organization**: Create/rename/delete folders, live search (by document title or OCR text), sort, Grid/List view, multi-select bulk actions, page reordering, **Split/Extract Pages**, and **Merge Documents**.
- **Portable ZIP Backup & Restore**: One-click full backup (`.zip`) of all documents, pages, folders, and OCR text with Merge or Replace restore modes.

---

## Project Structure

```text
Clear_scanner/
├── index.php                     # Main Aurora Glass Studio UI
├── api.php                       # Zero-config PHP REST API & ZIP Backup/Restore
├── MASTER_AI_PROMPT.md           # Full project specification & AI prompt
├── assets/
│   ├── css/style.css             # Aurora Glass Studio theme CSS
│   └── js/
│       ├── image-processor.js    # Canvas 2D Homography warp & 6 scan filters
│       └── app.js                # Frontend state, camera, cropper, OCR, PDF/JPG export
├── docs/
│   └── screenshots/              # Application UI screenshots
├── storage/                      # Local runtime storage (gitignored for privacy)
├── .gitignore
└── LICENSE
```

---

## Quick Start (XAMPP / PHP)

1. Clone this repository into your web server root (e.g., `htdocs/Clear_scanner`):
   ```bash
   git clone -b little_lemon https://github.com/limjunyue66-netizen/Clear_scanner.git
   ```
2. Start **Apache** in XAMPP (PHP 8.0+ with `ZipArchive` extension enabled).
3. Open your browser and navigate to:
   ```text
   http://localhost/Clear_scanner/
   ```
4. No database setup or `.env` configuration is required — local storage is initialized automatically in `storage/`.

---

## License

This project is licensed under the [MIT License](LICENSE).
