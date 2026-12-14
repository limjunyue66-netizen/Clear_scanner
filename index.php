<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Clear Scanner — Aurora Studio</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>

    <input type="file" id="importFileInput" accept="image/*,.pdf" multiple class="hidden">

    <!-- =====================================================================
         FLOATING GLASS TOP NAVIGATION
         ===================================================================== -->
    <div class="top-nav-shell">
        <header class="floating-nav">
            <div class="nav-brand" id="btnBrandHome">
                <div class="brand-orb">
                    <svg class="icon" viewBox="0 0 24 24"><path d="M4 7V5a2 2 0 0 1 2-2h2"/><path d="M16 3h2a2 2 0 0 1 2 2v2"/><path d="M20 17v2a2 2 0 0 1-2 2h-2"/><path d="M8 21H6a2 2 0 0 1-2-2v-2"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </div>
                <span class="brand-name">Clear Scanner</span>
            </div>

            <div class="nav-search">
                <svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" id="searchInput" placeholder="Search documents or OCR text...">
            </div>

            <div class="nav-actions">
                <button id="btnNewFolder" class="nav-pill-btn" title="New Folder">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>
                    <span class="hide-sm">Folder</span>
                </button>
                <button id="btnSidebarMerge" class="nav-pill-btn" title="Merge Documents">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M11 7h4a2 2 0 0 1 2 2v4"/></svg>
                    <span class="hide-sm">Merge</span>
                </button>
                <button id="btnSidebarBackup" class="nav-pill-btn" title="Backup & Restore">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>
                    <span class="hide-sm">Backup</span>
                </button>
            </div>
        </header>
    </div>

    <!-- =====================================================================
         LIBRARY VIEW
         ===================================================================== -->
    <div id="libraryView" class="page-wrap">
        <!-- Aurora Hero Command Banner -->
        <section class="hero-banner">
            <div class="hero-copy">
                <div class="hero-eyebrow">DOCUMENT STUDIO</div>
                <h1 class="hero-title">Scan, Whiten &amp; Extract in Seconds</h1>
                <p id="heroStats" class="hero-sub">0 documents · 0 folders</p>
            </div>
            <div class="hero-cta">
                <button id="fabScan" class="btn btn-white btn-lg">
                    <svg class="icon" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                    <span>Scan Document</span>
                </button>
                <button id="fabImport" class="btn btn-glass btn-lg">
                    <svg class="icon" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    <span>Import File</span>
                </button>
            </div>
        </section>

        <!-- Horizontal Folder Tabs + Controls Bar -->
        <div class="filter-bar">
            <div id="drawerBody" class="folder-tabs"></div>
            <div class="filter-controls">
                <select id="sortSelect" class="select-control" aria-label="Sort documents">
                    <option value="recent">Recent</option>
                    <option value="oldest">Oldest</option>
                    <option value="name_asc">Name (A–Z)</option>
                    <option value="name_desc">Name (Z–A)</option>
                </select>
                <button id="btnToggleSelectMode" class="btn btn-secondary btn-sm" title="Select Multiple">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                    <span class="hide-sm">Select</span>
                </button>
                <button id="btnToggleView" class="icon-btn-outline" title="Switch Grid / List View">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
                </button>
            </div>
        </div>

        <!-- Hidden breadcrumb container kept for compatibility -->
        <div id="breadcrumbs" class="hidden"></div>

        <!-- Multi-Select Action Bar -->
        <div id="multiselectBar" class="multiselect-bar hidden">
            <div class="multiselect-info">
                <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                <span id="multiselectCount">0 selected</span>
            </div>
            <div class="multiselect-actions">
                <button id="btnBulkMerge" class="btn btn-secondary btn-sm">Merge</button>
                <button id="btnBulkMove" class="btn btn-secondary btn-sm">Move</button>
                <button id="btnBulkDelete" class="btn btn-danger btn-sm">Delete</button>
                <button id="btnCancelMultiselect" class="btn btn-ghost btn-sm">Done</button>
            </div>
        </div>

        <!-- Folders Section -->
        <section id="foldersSection" class="content-block hidden">
            <div class="block-title">Folders</div>
            <div id="foldersGrid" class="folders-grid"></div>
        </section>

        <!-- Documents Section -->
        <section id="documentsSection" class="content-block hidden">
            <div class="block-title">Documents</div>
            <div id="docsGrid" class="docs-grid"></div>
        </section>

        <!-- Empty State -->
        <div id="emptyState" class="empty-state hidden">
            <div class="empty-badge">
                <svg class="icon icon-xl" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>
            </div>
            <h2>No Documents Yet</h2>
            <p>Start by scanning a document with your camera or importing an image or PDF file.</p>
            <div class="empty-actions">
                <button id="btnEmptyScan" class="btn btn-primary btn-lg">
                    <svg class="icon" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                    <span>Scan Document</span>
                </button>
                <button id="btnEmptyImport" class="btn btn-secondary btn-lg">
                    <svg class="icon" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    <span>Import File</span>
                </button>
            </div>
        </div>
    </div>

    <!-- =====================================================================
         DOCUMENT DETAIL VIEW
         ===================================================================== -->
    <div id="detailView" class="page-wrap hidden">
        <div class="detail-header-card">
            <div class="detail-header-left">
                <button id="btnBackToLibrary" class="btn btn-secondary btn-sm">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                    <span>Library</span>
                </button>
                <h2 id="detailDocTitle" class="detail-heading">Document</h2>
                <button id="btnDetailRename" class="icon-btn-outline" title="Rename">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
            </div>
            <div class="detail-header-right">
                <button id="btnDetailOcr" class="btn btn-secondary btn-sm">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
                    <span>OCR Text</span>
                </button>
                <button id="btnDetailPdf" class="btn btn-primary btn-sm">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    <span>Export PDF</span>
                </button>
                <button id="btnDetailMenu" class="icon-btn-outline" title="More Actions">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/></svg>
                </button>
            </div>
        </div>

        <div class="detail-action-strip">
            <button id="btnDetailAddCamera" class="chip-btn">Add via Camera</button>
            <button id="btnDetailAddImport" class="chip-btn">Add via File</button>
            <button id="btnDetailExportJpg" class="chip-btn">Export JPG</button>
            <button id="btnDetailSplit" class="chip-btn">Split Pages</button>
            <button id="btnDetailMove" class="chip-btn">Move to Folder</button>
        </div>

        <div id="detailPagesGrid" class="pages-grid"></div>
    </div>

    <!-- =====================================================================
         CAMERA SCAN STUDIO
         ===================================================================== -->
    <div id="cameraStudio" class="studio-overlay hidden">
        <div class="studio-header">
            <button id="btnCameraCancel" class="btn btn-studio-ghost btn-sm">
                <svg class="icon icon-sm" viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                <span>Cancel</span>
            </button>
            <span class="studio-title">Scan Document</span>
            <button id="btnSwitchCamera" class="icon-btn" title="Switch Camera" style="color:#e2e8f0;">
                <svg class="icon" viewBox="0 0 24 24"><path d="M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/><path d="M13 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
        </div>

        <div class="studio-stage">
            <video id="cameraVideo" class="camera-video" autoplay playsinline muted></video>
            <div class="camera-guide"></div>
        </div>

        <div class="camera-footer">
            <button id="btnCameraGallery" class="btn btn-studio-ghost btn-sm">Gallery</button>
            <button id="btnCameraShutter" class="shutter-btn" title="Capture Page">
                <svg class="icon icon-lg" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            </button>
            <button id="btnCameraNext" class="btn btn-primary btn-sm" disabled>
                <span id="cameraNextLabel">Next (0)</span>
            </button>
        </div>
    </div>

    <!-- =====================================================================
         IMAGE EDITOR STUDIO
         ===================================================================== -->
    <div id="editorStudio" class="studio-overlay hidden">
        <div class="studio-header">
            <button id="btnEditorCancel" class="btn btn-studio-ghost btn-sm">Cancel</button>
            <span id="editorTitle" class="studio-title">Adjust Document Corners</span>
            <button id="btnEditorSave" class="btn btn-primary btn-sm">Save</button>
        </div>

        <div class="studio-thumb-strip">
            <div id="editorThumbs" class="studio-thumbs-list"></div>
            <div style="display:flex;gap:8px;flex-shrink:0;">
                <button id="btnEditorAddCamera" class="icon-btn studio-mini-btn" title="Add Page from Camera">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                </button>
                <button id="btnEditorAddImport" class="icon-btn studio-mini-btn" title="Add Page from File">
                    <svg class="icon icon-sm" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </button>
            </div>
        </div>

        <div id="editorStage" class="studio-stage">
            <div class="editor-canvas-wrap">
                <canvas id="cropCanvas"></canvas>
                <canvas id="enhanceCanvas" class="hidden"></canvas>
                <div id="magnifierLoupe" class="magnifier-loupe hidden">
                    <canvas id="magnifierCanvas" width="124" height="124"></canvas>
                </div>
            </div>
            <div id="editorProcessing" class="processing-overlay hidden">
                <div class="spinner"></div>
                <span>Processing image...</span>
            </div>
        </div>

        <div id="cropHintBar" class="studio-hint-bar">
            <span>Drag the 4 corners to align document edges</span>
            <div style="display:flex;gap:8px;">
                <button id="btnAutoDetect" class="btn btn-studio-accent btn-sm">Auto Detect</button>
                <button id="btnResetCorners" class="btn btn-studio-ghost btn-sm">Reset</button>
            </div>
        </div>

        <div id="cropControls" class="studio-controls">
            <div class="studio-dock">
                <button id="btnCropRotateL" class="studio-tool-btn">Rotate L</button>
                <button id="btnCropRotateR" class="studio-tool-btn">Rotate R</button>
                <button id="btnApplyCrop" class="studio-tool-btn primary">Apply Crop</button>
            </div>
        </div>

        <div id="enhanceControls" class="studio-controls hidden">
            <div id="filterPills" class="filter-pills">
                <button class="filter-pill" data-filter="original">Original</button>
                <button class="filter-pill" data-filter="photo">Photo</button>
                <button class="filter-pill" data-filter="document">Document</button>
                <button class="filter-pill active" data-filter="clear">Clear</button>
                <button class="filter-pill" data-filter="color">Color</button>
                <button class="filter-pill" data-filter="bw">Black &amp; White</button>
            </div>
            <div class="studio-dock">
                <button id="btnBackToCrop" class="studio-tool-btn">Crop</button>
                <button id="btnEnhanceRotateL" class="studio-tool-btn">Rotate L</button>
                <button id="btnEnhanceRotateR" class="studio-tool-btn">Rotate R</button>
                <button id="btnEnhanceDone" class="studio-tool-btn primary">Done</button>
            </div>
        </div>
    </div>

    <!-- Hidden stubs for drawer compatibility -->
    <div id="drawerBackdrop" class="hidden"></div>
    <div id="sidebarDrawer" class="hidden"></div>
    <button id="btnOpenDrawer" class="hidden"></button>
    <button id="btnCloseDrawer" class="hidden"></button>

    <div id="dropdownMenu" class="dropdown-menu hidden"></div>

    <div id="modalBackdrop" class="modal-backdrop hidden">
        <div id="modalDialog" class="modal-dialog"></div>
    </div>

    <div id="toastContainer" class="toast-container"></div>

    <script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"></script>

    <script src="assets/js/image-processor.js"></script>
    <script src="assets/js/app.js"></script>
</body>
</html>
