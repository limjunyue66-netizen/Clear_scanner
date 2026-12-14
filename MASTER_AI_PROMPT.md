# Master AI Prompt — Clear Scanner Web Application

> Use this Master AI Prompt to instruct an AI coding assistant to design, architect, and build the complete **Clear Scanner** web-based document scanning, enhancement, OCR, and PDF management application from scratch.

---

## 1. Role & Objective

Act as a **Senior Full-Stack Web Engineer and UI/UX Designer**. Build **Clear Scanner**, a complete, production-ready web-based document scanner application designed to run on XAMPP (`http://localhost/Clear_scanner/`) using **PHP 8+**, **HTML5**, **CSS3**, and **Vanilla ES6 JavaScript**.

The application enables users without a physical 3-in-1 printer/scanner to capture documents via webcam/mobile camera or import existing images/PDFs, manually or automatically align the 4 document corners with perspective correction and a precision magnifier loupe, whiten/enhance the page with multiple scan filters, extract text via offline browser-based OCR (without requiring any external AI API key), organize documents into folders, and export/print/email/share as multi-page PDF or JPG, plus full ZIP backup and restore.

---

## 2. Technology Stack & Architecture

- **Backend**: PHP 8+ (`api.php`) with zero-configuration local persistence in `storage/data.json` and `storage/pages/` (original and processed images stored as JPEG). Uses PHP `ZipArchive` for portable `.zip` backup and restore.
- **Frontend**: Semantic HTML5 (`index.php`), modular CSS3 (`assets/css/style.css`), and modular ES6 JavaScript:
  - `assets/js/image-processor.js`: Pure Canvas 2D perspective warp (homography), auto-edge detection, rotation, and 6 document enhancement filters.
  - `assets/js/app.js`: Full UI state management, camera capture, corner-cropper with magnifier loupe, document/folder management, PDF export, JPG export, OCR, merge/split, and backup/restore.
- **Client-Side Libraries (via CDN)**:
  - **jsPDF** (`jspdf.umd.min.js`) — multi-page PDF generation with selectable page sizes (A4, Letter, Legal, Fit to Page) and live in-modal PDF preview.
  - **PDF.js** (`pdf.min.js`) — importing existing PDF files by rendering each page into editable document pages.
  - **Tesseract.js** (`tesseract.min.js`) — client-side OCR text recognition with progress bar and multi-language support (no external API keys required).

---

## 3. Core Functional Requirements

### 3.1 Document Library & Organization
- **Header Bar**: Sidebar/drawer toggle, app brand (`Clear Scanner`) with custom scanner icon, live search (by document title or saved OCR text), Grid/List view toggle, and overflow menu (`Select Multiple`, `New Folder`, `Import Image / PDF`, `Merge Documents / PDF`, `Backup & Restore`).
- **Sub-Toolbar**: Breadcrumb navigation (`All Documents` > Folder), Sort selector (`Recent`, `Name A–Z`, `Name Z–A`, `Oldest`), `Folders` filter toggle, and `+ Folder` button.
- **Empty State**: Clean illustration/icon, descriptive text, and primary CTA buttons: `Scan Document` and `Import File`.
- **Document & Folder Cards**: Page preview thumbnail, page count badge (`1 pg`), title, date, and card context menu (`Rename`, `Move to Folder`, `Export PDF`, `Export JPG`, `Delete`).
- **Multi-Select Mode**: Select multiple documents to bulk-move, bulk-delete, or merge into a single document.
- **Floating Action Buttons (FAB)**: Quick-access Import File and Camera Scan buttons in the bottom-right corner.

### 3.2 Camera Scanning & File Import
- **Camera Scan Mode**: Full-screen dark capture workspace using `navigator.mediaDevices.getUserMedia` with front/rear camera switching, alignment guide frame, `Gallery` shortcut, shutter button, captured page counter, and `Next (N)` button.
- **Import File**: Accepts single or multiple images (`JPG`, `PNG`, `WebP`, `BMP`) and `.pdf` files (automatically rendered page-by-page via PDF.js).

### 3.3 Perspective Corner Cropping & Magnifier Loupe
- Full-screen dark editor workspace (`Adjust Document Corners`) with page thumbnail strip (plus quick add-from-camera / add-from-file buttons).
- Interactive 4-corner polygon overlay with draggable corner handles.
- **Precision Magnifier Loupe**: While dragging any corner handle, display a circular magnified loupe with a crosshair showing the zoomed pixels directly under the pointer.
- Bottom controls: `Rotate L`, `Rotate R`, `Apply Crop` (performs true 4-point projective/homography warp), `Auto Detect` (automatic document boundary detection), and `Reset`.

### 3.4 Image Enhancement & Scan Filters
- `Enhance & Filter` workspace with loading indicator (`Processing image...`) and 6 real-time filters:
  1. `Original` — unedited cropped image.
  2. `Photo` — balanced contrast and natural color enhancement.
  3. `Document` — shadow removal, brightened paper, crisp text.
  4. `Clear` *(default)* — adaptive background whitening (bleaches uneven gray/yellow paper to pure white while preserving sharp text and colored stamps/headers).
  5. `Color` — vivid color boost with clean bright background.
  6. `Black & White` — high-contrast monochrome adaptive thresholding.
- Bottom controls: `Crop` (return to corner adjustment), `Rotate L`, `Rotate R`, `Done`, and top-right `Save` button.

### 3.5 Save Document & Document Detail View
- **Save Modal**: Editable `Document Name` (default `Scan YYYY-MM-DD HH:mm`) and `Folder` dropdown (`Root (No Folder)` or any created folder).
- **Document Detail View**:
  - Header with Back button, editable document title, `Rename`, `OCR Text`, `PDF`, and overflow menu (`Add Page (Camera)`, `Add Page (Import)`, `Export JPG`, `Extract / Split Pages`, `Move to Folder`, `Email Document`, `Print PDF`, `Delete Document`).
  - Page cards with page number badge, preview, reorder buttons (`←` / `→`), re-edit/re-crop button, and delete page button.

### 3.6 Export, OCR, Split, Merge & Backup
- **PDF Export Modal**: Filename input, Page Size selector (`A4`, `Letter`, `Legal`, `Fit to Page`), `Generate` button, live embedded PDF preview iframe, and `Email`, `Print`, `Share`, `Download PDF` actions.
- **OCR Text Recognition Modal**: Page selector, Language selector (`English`, `Chinese (Simplified)`, `Chinese (Traditional)`, `Malay`, `Japanese`), `Recognize` and `All` buttons, live progress bar, editable text area, `Copy Text`, and `Save Text`.
- **Export JPG Modal**: JPEG Quality slider (10%–100%), page checkboxes, `Share`, `Email`, `Download JPG(s)`.
- **Extract / Split Pages Modal**: Select pages to extract into a new independent document.
- **Merge Documents Modal**: Select 2+ documents and combine all their pages into a new document.
- **Backup & Restore Modal**: `Download Backup (.zip)` exporting all documents, pages, folder hierarchy, and OCR text; `Restore from Backup` accepting a `.zip` file with `Merge with existing documents` or `Replace all existing documents` mode.

---

## 4. UI/UX & Visual Design Guidelines

- **Theme**: Clean, crisp, modern light theme for the document library (`#F8FAFC` canvas, `#FFFFFF` elevated cards, `#2563EB` / `#4F46E5` refined primary accent, subtle slate borders `#E2E8F0`, soft layered shadows) paired with a focused dark studio theme (`#0F172A` / `#1E293B`) for the camera and image editor.
- **Icons**: Replace every icon across the entire application with crisp, uniform-stroke inline SVG icons (Lucide-style, `stroke-width="1.75"`, rounded caps/joins) tailored semantically to each action.
- **Polish**: Smooth micro-transitions, accessible focus rings, toast notifications, responsive mobile/desktop layout, and clean English UI copy throughout.
