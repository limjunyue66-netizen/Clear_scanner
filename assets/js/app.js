/**
 * Clear Scanner — Main Frontend Application
 * Full-featured document scanning, corner perspective cropper with magnifier loupe,
 * scan filters, OCR (Tesseract.js), PDF export (jsPDF), PDF import (PDF.js),
 * JPG export, split/merge, folder organization, and ZIP backup/restore.
 */

(() => {
    'use strict';

    if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    }

    const API = 'api.php';

    /* =====================================================================
       Application State
       ===================================================================== */
    const state = {
        folders: [],
        documents: [],
        currentFolderId: null,
        activeDocId: null,
        viewMode: 'grid', // 'grid' | 'list'
        sortBy: 'recent',
        searchQuery: '',
        showFolders: true,
        multiSelectMode: false,
        selectedDocIds: new Set(),

        // Camera state
        cameraStream: null,
        cameraFacing: 'environment',
        cameraCaptures: [],
        cameraTargetDocId: null, // if adding pages to existing doc

        // Editor state
        editorMode: 'crop', // 'crop' | 'enhance'
        editorPages: [], // [{ id?, origCanvas, origDataUrl, croppedCanvas, processedCanvas, processedDataUrl, corners, filter, rotation }]
        editorIndex: 0,
        editorTargetDocId: null, // null = new doc; docId = append or edit single page
        editorEditSinglePageId: null,
        draggingCorner: -1,
        importTargetDocId: null,
        importAppendToEditor: false,

        // PDF Export state
        currentPdfBlobUrl: null,
        currentPdfBlob: null,
    };

    /* =====================================================================
       Reusable Crisp SVG Icons
       ===================================================================== */
    const ICONS = {
        home: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
        folder: `<svg class="icon" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
        folderSm: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
        folderPlus: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>`,
        dots: `<svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/></svg>`,
        check: `<svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>`,
        checkSquare: `<svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
        upload: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
        merge: `<svg class="icon icon-sm" viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M11 7h4a2 2 0 0 1 2 2v4"/></svg>`,
        backup: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>`,
        camera: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
        image: `<svg class="icon icon-sm" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
        scissors: `<svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>`,
        mail: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
        printer: `<svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
        trash: `<svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
        edit: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
        pdf: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
        arrowLeft: `<svg class="icon icon-sm" viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
        arrowRight: `<svg class="icon icon-sm" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
        sliders: `<svg class="icon icon-sm" viewBox="0 0 24 24"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
        close: `<svg class="icon" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
        download: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
        share: `<svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
        copy: `<svg class="icon icon-sm" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
        play: `<svg class="icon icon-sm" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3" fill="currentColor"/></svg>`,
        grid: `<svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
        list: `<svg class="icon" viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    };

    /* =====================================================================
       DOM References
       ===================================================================== */
    const $ = (id) => document.getElementById(id);

    const els = {
        libraryView: $('libraryView'),
        detailView: $('detailView'),
        cameraStudio: $('cameraStudio'),
        editorStudio: $('editorStudio'),
        importFileInput: $('importFileInput'),
        searchWrap: $('searchWrap'),
        searchInput: $('searchInput'),
        breadcrumbs: $('breadcrumbs'),
        sortSelect: $('sortSelect'),
        btnToggleFolders: $('btnToggleFolders'),
        btnToggleView: $('btnToggleView'),
        multiselectBar: $('multiselectBar'),
        multiselectCount: $('multiselectCount'),
        foldersSection: $('foldersSection'),
        foldersGrid: $('foldersGrid'),
        documentsSection: $('documentsSection'),
        docsGrid: $('docsGrid'),
        emptyState: $('emptyState'),
        detailDocTitle: $('detailDocTitle'),
        detailPagesGrid: $('detailPagesGrid'),
        cameraVideo: $('cameraVideo'),
        btnCameraNext: $('btnCameraNext'),
        cameraNextLabel: $('cameraNextLabel'),
        editorTitle: $('editorTitle'),
        editorThumbs: $('editorThumbs'),
        cropCanvas: $('cropCanvas'),
        enhanceCanvas: $('enhanceCanvas'),
        magnifierLoupe: $('magnifierLoupe'),
        magnifierCanvas: $('magnifierCanvas'),
        editorProcessing: $('editorProcessing'),
        cropHintBar: $('cropHintBar'),
        cropControls: $('cropControls'),
        enhanceControls: $('enhanceControls'),
        filterPills: $('filterPills'),
        drawerBackdrop: $('drawerBackdrop'),
        sidebarDrawer: $('sidebarDrawer'),
        drawerBody: $('drawerBody'),
        dropdownMenu: $('dropdownMenu'),
        modalBackdrop: $('modalBackdrop'),
        modalDialog: $('modalDialog'),
        toastContainer: $('toastContainer'),
    };

    /* =====================================================================
       API Helpers & Utilities
       ===================================================================== */
    async function apiRequest(action, payload = null) {
        const opts = payload
            ? {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload),
              }
            : { method: 'GET' };

        const res = await fetch(`${API}?action=${encodeURIComponent(action)}`, opts);
        const json = await res.json();
        if (!json.success) {
            throw new Error(json.error || 'Request failed');
        }
        if (json.data) {
            state.folders = json.data.folders || [];
            state.documents = json.data.documents || [];
        }
        return json;
    }

    function showToast(message, type = 'default') {
        const toast = document.createElement('div');
        toast.className = `toast ${type === 'error' ? 'error' : ''}`;
        toast.textContent = message;
        els.toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 2800);
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatDate(iso) {
        try {
            const d = new Date(iso);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch {
            return '';
        }
    }

    function defaultScanName() {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        return `Scan ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function getActiveDoc() {
        return state.documents.find((d) => d.id === state.activeDocId) || null;
    }

    function cacheBust(path) {
        if (!path) return '';
        return `${path}?t=${Date.now()}`;
    }

    /* =====================================================================
       Dropdown & Modal Helpers
       ===================================================================== */
    function closeDropdown() {
        els.dropdownMenu.classList.add('hidden');
        els.dropdownMenu.innerHTML = '';
    }

    function openDropdown(anchorEl, items) {
        closeDropdown();
        els.dropdownMenu.innerHTML = items
            .map((item, idx) => {
                if (item.divider) return `<div class="dropdown-divider"></div>`;
                return `<button class="dropdown-item ${item.danger ? 'danger' : ''}" data-idx="${idx}">
                    ${item.icon || ''}
                    <span>${escapeHtml(item.label)}</span>
                </button>`;
            })
            .join('');

        els.dropdownMenu.classList.remove('hidden');
        const rect = anchorEl.getBoundingClientRect();
        const menuRect = els.dropdownMenu.getBoundingClientRect();
        let left = rect.right - menuRect.width;
        let top = rect.bottom + 6;
        if (left < 10) left = 10;
        if (top + menuRect.height > window.innerHeight - 10) {
            top = Math.max(10, rect.top - menuRect.height - 6);
        }
        els.dropdownMenu.style.left = `${left}px`;
        els.dropdownMenu.style.top = `${top}px`;

        els.dropdownMenu.querySelectorAll('.dropdown-item').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const item = items[Number(btn.dataset.idx)];
                closeDropdown();
                if (item && item.onClick) item.onClick();
            });
        });
    }

    function openModal(html, large = false) {
        els.modalDialog.className = `modal-dialog ${large ? 'modal-lg' : ''}`;
        els.modalDialog.innerHTML = html;
        els.modalBackdrop.classList.remove('hidden');
        els.modalDialog.querySelectorAll('[data-close-modal]').forEach((b) => {
            b.addEventListener('click', closeModal);
        });
    }

    function closeModal() {
        els.modalBackdrop.classList.add('hidden');
        els.modalDialog.innerHTML = '';
        if (state.currentPdfBlobUrl) {
            URL.revokeObjectURL(state.currentPdfBlobUrl);
            state.currentPdfBlobUrl = null;
            state.currentPdfBlob = null;
        }
    }

    /* =====================================================================
       Render Library View
       ===================================================================== */
    function renderLibrary() {
        // Breadcrumbs
        const currentFolder = state.folders.find((f) => f.id === state.currentFolderId);
        let crumbsHtml = `<button class="crumb-btn ${!currentFolder ? 'active' : ''}" id="crumbAll">${ICONS.home}<span>All Documents</span></button>`;
        if (currentFolder) {
            crumbsHtml += `<span style="color:var(--text-muted)">/</span>
                <button class="crumb-btn active">${ICONS.folderSm}<span>${escapeHtml(currentFolder.name)}</span></button>`;
        }
        els.breadcrumbs.innerHTML = crumbsHtml;
        $('crumbAll').addEventListener('click', () => {
            state.currentFolderId = null;
            renderLibrary();
        });

        // Multi-select bar
        if (state.multiSelectMode) {
            els.multiselectBar.classList.remove('hidden');
            els.multiselectCount.textContent = `${state.selectedDocIds.size} selected`;
        } else {
            els.multiselectBar.classList.add('hidden');
        }

        // Folders (shown at root when showFolders is true)
        const showFolderList = !state.currentFolderId && state.showFolders && state.folders.length > 0 && !state.searchQuery;
        if (showFolderList) {
            els.foldersSection.classList.remove('hidden');
            els.foldersGrid.innerHTML = state.folders
                .map((f) => {
                    const count = state.documents.filter((d) => d.folderId === f.id).length;
                    return `<div class="folder-card" data-folder-id="${f.id}">
                        <div class="folder-card-left">
                            <div class="folder-icon-badge">${ICONS.folder}</div>
                            <div class="folder-meta">
                                <div class="folder-name">${escapeHtml(f.name)}</div>
                                <div class="folder-count">${count} ${count === 1 ? 'document' : 'documents'}</div>
                            </div>
                        </div>
                        <button class="card-menu-btn folder-menu-btn" data-folder-id="${f.id}" title="Folder options">${ICONS.dots}</button>
                    </div>`;
                })
                .join('');

            els.foldersGrid.querySelectorAll('.folder-card').forEach((card) => {
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.folder-menu-btn')) return;
                    state.currentFolderId = card.dataset.folderId;
                    renderLibrary();
                });
            });

            els.foldersGrid.querySelectorAll('.folder-menu-btn').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const folder = state.folders.find((f) => f.id === btn.dataset.folderId);
                    if (!folder) return;
                    openDropdown(btn, [
                        { label: 'Rename Folder', icon: ICONS.edit, onClick: () => promptRenameFolder(folder) },
                        { label: 'Delete Folder', icon: ICONS.trash, danger: true, onClick: () => confirmDeleteFolder(folder) },
                    ]);
                });
            });
        } else {
            els.foldersSection.classList.add('hidden');
        }

        // Filter & sort documents
        let docs = state.documents.filter((d) => {
            if (state.currentFolderId) {
                if (d.folderId !== state.currentFolderId) return false;
            }
            if (state.searchQuery) {
                const q = state.searchQuery.toLowerCase();
                const inName = (d.name || '').toLowerCase().includes(q);
                const inOcr = (d.pages || []).some((p) => (p.ocrText || '').toLowerCase().includes(q));
                return inName || inOcr;
            }
            return true;
        });

        docs.sort((a, b) => {
            if (state.sortBy === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
            if (state.sortBy === 'name_asc') return a.name.localeCompare(b.name);
            if (state.sortBy === 'name_desc') return b.name.localeCompare(a.name);
            return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
        });

        els.docsGrid.className = `docs-grid ${state.viewMode === 'list' ? 'list-view' : ''}`;

        if (docs.length === 0) {
            els.documentsSection.classList.add('hidden');
            els.emptyState.classList.remove('hidden');
        } else {
            els.emptyState.classList.add('hidden');
            els.documentsSection.classList.remove('hidden');
            els.docsGrid.innerHTML = docs
                .map((d) => {
                    const firstPage = d.pages && d.pages[0];
                    const thumb = firstPage ? (firstPage.processedPath || firstPage.originalPath) : '';
                    const pgCount = (d.pages || []).length;
                    const isSelected = state.selectedDocIds.has(d.id);
                    return `<div class="doc-card ${isSelected ? 'selected' : ''}" data-doc-id="${d.id}">
                        ${state.multiSelectMode ? `<div class="doc-select-check">${isSelected ? ICONS.check : ''}</div>` : ''}
                        <div class="doc-thumb-wrap">
                            ${thumb ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(d.name)}" loading="lazy">` : ''}
                            <span class="page-badge">${pgCount} ${pgCount === 1 ? 'pg' : 'pgs'}</span>
                        </div>
                        <div class="doc-card-footer">
                            <div class="doc-info">
                                <div class="doc-title" title="${escapeHtml(d.name)}">${escapeHtml(d.name)}</div>
                                <div class="doc-date">${formatDate(d.createdAt)}</div>
                            </div>
                            <button class="card-menu-btn doc-menu-btn" data-doc-id="${d.id}" title="Document options">${ICONS.dots}</button>
                        </div>
                    </div>`;
                })
                .join('');

            els.docsGrid.querySelectorAll('.doc-card').forEach((card) => {
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.doc-menu-btn')) return;
                    const docId = card.dataset.docId;
                    if (state.multiSelectMode) {
                        if (state.selectedDocIds.has(docId)) state.selectedDocIds.delete(docId);
                        else state.selectedDocIds.add(docId);
                        renderLibrary();
                    } else {
                        openDocumentDetail(docId);
                    }
                });
            });

            els.docsGrid.querySelectorAll('.doc-menu-btn').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const doc = state.documents.find((d) => d.id === btn.dataset.docId);
                    if (!doc) return;
                    openDropdown(btn, [
                        { label: 'Rename', icon: ICONS.edit, onClick: () => promptRenameDocument(doc) },
                        { label: 'Move to Folder', icon: ICONS.folderSm, onClick: () => openMoveFolderModal([doc.id]) },
                        { label: 'Export PDF', icon: ICONS.pdf, onClick: () => openPdfExportModal(doc) },
                        { label: 'Export JPG', icon: ICONS.image, onClick: () => openJpgExportModal(doc) },
                        { divider: true },
                        { label: 'Delete Document', icon: ICONS.trash, danger: true, onClick: () => confirmDeleteDocuments([doc.id]) },
                    ]);
                });
            });
        }

        renderDrawer();
    }

    function renderDrawer() {
        const statsEl = $('heroStats');
        if (statsEl) {
            const dc = state.documents.length;
            const fc = state.folders.length;
            statsEl.textContent = `${dc} ${dc === 1 ? 'document' : 'documents'} · ${fc} ${fc === 1 ? 'folder' : 'folders'}`;
        }
        let html = `<button class="drawer-nav-item ${!state.currentFolderId ? 'active' : ''}" data-drawer-folder="">
            <span class="drawer-nav-left">${ICONS.home}<span>All Documents</span></span>
            <span class="nav-count">${state.documents.length}</span>
        </button>`;
        state.folders.forEach((f) => {
            const count = state.documents.filter((d) => d.folderId === f.id).length;
            html += `<button class="drawer-nav-item ${state.currentFolderId === f.id ? 'active' : ''}" data-drawer-folder="${f.id}">
                <span class="drawer-nav-left">${ICONS.folderSm}<span>${escapeHtml(f.name)}</span></span>
                <span class="nav-count">${count}</span>
            </button>`;
        });
        els.drawerBody.innerHTML = html;
        els.drawerBody.querySelectorAll('.drawer-nav-item').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.currentFolderId = btn.dataset.drawerFolder || null;
                closeDrawer();
                closeDocumentDetail();
                renderLibrary();
            });
        });
    }

    function openDrawer() {
        els.drawerBackdrop.classList.remove('hidden');
        els.sidebarDrawer.classList.add('open');
    }

    function closeDrawer() {
        els.drawerBackdrop.classList.add('hidden');
        els.sidebarDrawer.classList.remove('open');
    }

    /* =====================================================================
       Document Detail View
       ===================================================================== */
    function openDocumentDetail(docId) {
        state.activeDocId = docId;
        els.libraryView.classList.add('hidden');
        els.detailView.classList.remove('hidden');
        renderDocumentDetail();
    }

    function closeDocumentDetail() {
        state.activeDocId = null;
        els.detailView.classList.add('hidden');
        els.libraryView.classList.remove('hidden');
        renderLibrary();
    }

    function renderDocumentDetail() {
        const doc = getActiveDoc();
        if (!doc) {
            closeDocumentDetail();
            return;
        }
        els.detailDocTitle.textContent = doc.name;
        els.detailPagesGrid.innerHTML = doc.pages
            .map((p, idx) => {
                const imgSrc = cacheBust(p.processedPath || p.originalPath);
                return `<div class="page-card" data-page-id="${p.id}">
                    <div class="page-card-preview" data-edit-page="${p.id}">
                        <span class="page-num-badge">${idx + 1}</span>
                        <img src="${escapeHtml(imgSrc)}" alt="Page ${idx + 1}">
                    </div>
                    <div class="page-card-actions">
                        <div class="page-action-group">
                            <button class="page-mini-btn btn-move-left" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move Left">${ICONS.arrowLeft}</button>
                            <button class="page-mini-btn btn-move-right" data-idx="${idx}" ${idx === doc.pages.length - 1 ? 'disabled' : ''} title="Move Right">${ICONS.arrowRight}</button>
                        </div>
                        <div class="page-action-group">
                            <button class="page-mini-btn edit btn-edit-page" data-page-id="${p.id}" title="Edit / Re-crop Page">${ICONS.sliders}</button>
                            <button class="page-mini-btn delete btn-delete-page" data-page-id="${p.id}" title="Delete Page">${ICONS.trash}</button>
                        </div>
                    </div>
                </div>`;
            })
            .join('');

        els.detailPagesGrid.querySelectorAll('.btn-move-left').forEach((btn) => {
            btn.addEventListener('click', () => movePageOrder(doc, Number(btn.dataset.idx), -1));
        });
        els.detailPagesGrid.querySelectorAll('.btn-move-right').forEach((btn) => {
            btn.addEventListener('click', () => movePageOrder(doc, Number(btn.dataset.idx), 1));
        });
        els.detailPagesGrid.querySelectorAll('.btn-edit-page, .page-card-preview').forEach((el) => {
            el.addEventListener('click', () => {
                const pid = el.dataset.pageId || el.dataset.editPage;
                openSinglePageEditor(doc, pid);
            });
        });
        els.detailPagesGrid.querySelectorAll('.btn-delete-page').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (!confirm('Delete this page from the document?')) return;
                try {
                    await apiRequest('delete_page', { docId: doc.id, pageId: btn.dataset.pageId });
                    showToast('Page deleted.');
                    renderDocumentDetail();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    }

    async function movePageOrder(doc, idx, delta) {
        const target = idx + delta;
        if (target < 0 || target >= doc.pages.length) return;
        const ids = doc.pages.map((p) => p.id);
        [ids[idx], ids[target]] = [ids[target], ids[idx]];
        try {
            await apiRequest('reorder_pages', { docId: doc.id, pageIds: ids });
            renderDocumentDetail();
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* =====================================================================
       Camera Scan Studio
       ===================================================================== */
    async function openCameraStudio(targetDocId = null) {
        state.cameraTargetDocId = targetDocId;
        state.cameraCaptures = [];
        updateCameraNextBtn();
        els.cameraStudio.classList.remove('hidden');
        await startCameraStream();
    }

    async function startCameraStream() {
        stopCameraStream();
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: state.cameraFacing, width: { ideal: 1920 }, height: { ideal: 1080 } },
                audio: false,
            });
            state.cameraStream = stream;
            els.cameraVideo.srcObject = stream;
        } catch (err) {
            showToast('Camera unavailable or permission denied. You can import files instead.', 'error');
        }
    }

    function stopCameraStream() {
        if (state.cameraStream) {
            state.cameraStream.getTracks().forEach((t) => t.stop());
            state.cameraStream = null;
        }
        els.cameraVideo.srcObject = null;
    }

    function closeCameraStudio() {
        stopCameraStream();
        els.cameraStudio.classList.add('hidden');
    }

    function updateCameraNextBtn() {
        const count = state.cameraCaptures.length;
        els.cameraNextLabel.textContent = `Next (${count})`;
        els.btnCameraNext.disabled = count === 0;
    }

    function captureCameraFrame() {
        const video = els.cameraVideo;
        if (!video.videoWidth || !video.videoHeight) {
            showToast('Camera is not ready yet.', 'error');
            return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        state.cameraCaptures.push(canvas);
        updateCameraNextBtn();
        showToast(`Captured page ${state.cameraCaptures.length}`);
    }

    /* =====================================================================
       File Import (Images & PDF)
       ===================================================================== */
    function triggerImport(targetDocId = null, appendToEditor = false) {
        state.importTargetDocId = targetDocId;
        state.importAppendToEditor = appendToEditor;
        els.importFileInput.value = '';
        els.importFileInput.click();
    }

    async function handleFileImport(files) {
        if (!files || files.length === 0) return;
        const canvases = [];

        for (const file of Array.from(files)) {
            if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
                if (!window.pdfjsLib) {
                    showToast('PDF.js failed to load.', 'error');
                    continue;
                }
                showToast(`Importing PDF: ${file.name}...`);
                const buf = await file.arrayBuffer();
                const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
                for (let p = 1; p <= pdf.numPages; p++) {
                    const page = await pdf.getPage(p);
                    const viewport = page.getViewport({ scale: 2.0 });
                    const canvas = document.createElement('canvas');
                    canvas.width = viewport.width;
                    canvas.height = viewport.height;
                    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
                    canvases.push(canvas);
                }
            } else if (file.type.startsWith('image/')) {
                const url = URL.createObjectURL(file);
                try {
                    const img = await ImageProcessor.loadImage(url);
                    canvases.push(ImageProcessor.imageToCanvas(img));
                } finally {
                    URL.revokeObjectURL(url);
                }
            }
        }

        if (canvases.length === 0) {
            showToast('No supported images or PDF pages found.', 'error');
            return;
        }

        if (state.importAppendToEditor) {
            canvases.forEach((c) => state.editorPages.push(createEditorPageFromCanvas(c)));
            state.editorIndex = state.editorPages.length - 1;
            renderEditorThumbs();
            enterCropMode();
        } else {
            openEditorWithCanvases(canvases, state.importTargetDocId);
        }
    }

    /* =====================================================================
       Image Editor Studio (Corner Cropper + Magnifier Loupe + Filters)
       ===================================================================== */
    function createEditorPageFromCanvas(canvas, opts = {}) {
        return {
            id: opts.id || null,
            origCanvas: canvas,
            croppedCanvas: null,
            processedCanvas: null,
            corners: opts.corners || ImageProcessor.autoDetectCorners(canvas),
            filter: opts.filter || 'clear',
            rotation: opts.rotation || 0,
            ocrText: opts.ocrText || '',
        };
    }

    function openEditorWithCanvases(canvases, targetDocId = null) {
        state.editorTargetDocId = targetDocId;
        state.editorEditSinglePageId = null;
        state.editorPages = canvases.map((c) => createEditorPageFromCanvas(c));
        state.editorIndex = 0;
        els.editorStudio.classList.remove('hidden');
        renderEditorThumbs();
        enterCropMode();
    }

    async function openSinglePageEditor(doc, pageId) {
        const page = doc.pages.find((p) => p.id === pageId);
        if (!page) return;
        try {
            const img = await ImageProcessor.loadImage(cacheBust(page.originalPath || page.processedPath));
            const canvas = ImageProcessor.imageToCanvas(img);
            state.editorTargetDocId = doc.id;
            state.editorEditSinglePageId = page.id;
            state.editorPages = [
                createEditorPageFromCanvas(canvas, {
                    id: page.id,
                    corners: page.corners || ImageProcessor.defaultCorners(),
                    filter: page.filter || 'clear',
                    rotation: 0,
                    ocrText: page.ocrText || '',
                }),
            ];
            state.editorIndex = 0;
            els.editorStudio.classList.remove('hidden');
            renderEditorThumbs();
            enterCropMode();
        } catch (err) {
            showToast('Failed to load page for editing.', 'error');
        }
    }

    function closeEditorStudio() {
        els.editorStudio.classList.add('hidden');
        els.magnifierLoupe.classList.add('hidden');
        state.editorPages = [];
    }

    function currentEditorPage() {
        return state.editorPages[state.editorIndex];
    }

    function renderEditorThumbs() {
        els.editorThumbs.innerHTML = state.editorPages
            .map((p, idx) => {
                const src = (p.processedCanvas || p.origCanvas).toDataURL('image/jpeg', 0.5);
                return `<div class="studio-thumb ${idx === state.editorIndex ? 'active' : ''}" data-idx="${idx}">
                    <img src="${src}" alt="Page ${idx + 1}">
                </div>`;
            })
            .join('');

        els.editorThumbs.querySelectorAll('.studio-thumb').forEach((el) => {
            el.addEventListener('click', () => {
                state.editorIndex = Number(el.dataset.idx);
                renderEditorThumbs();
                if (state.editorMode === 'crop') drawCropCanvas();
                else applyCurrentFilter();
            });
        });
    }

    function enterCropMode() {
        state.editorMode = 'crop';
        els.editorTitle.textContent = 'Adjust Document Corners';
        els.cropCanvas.classList.remove('hidden');
        els.enhanceCanvas.classList.add('hidden');
        els.cropHintBar.classList.remove('hidden');
        els.cropControls.classList.remove('hidden');
        els.enhanceControls.classList.add('hidden');
        drawCropCanvas();
    }

    function drawCropCanvas() {
        const page = currentEditorPage();
        if (!page) return;
        const src = page.origCanvas;
        const canvas = els.cropCanvas;

        // Fit display canvas to stage
        const maxW = Math.min(window.innerWidth - 48, 860);
        const maxH = Math.max(260, window.innerHeight - 280);
        const scale = Math.min(maxW / src.width, maxH / src.height, 1);
        canvas.width = Math.round(src.width * scale);
        canvas.height = Math.round(src.height * scale);

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(src, 0, 0, canvas.width, canvas.height);

        const pts = page.corners.map((c) => ({
            x: c.x * canvas.width,
            y: c.y * canvas.height,
        }));

        // Semi-transparent mask outside polygon
        ctx.save();
        ctx.fillStyle = 'rgba(11, 17, 32, 0.48)';
        ctx.beginPath();
        ctx.rect(0, 0, canvas.width, canvas.height);
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fill('evenodd');
        ctx.restore();

        // Polygon border
        ctx.save();
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // Corner handles
        pts.forEach((pt, idx) => {
            const active = idx === state.draggingCorner;
            ctx.save();
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, active ? 13 : 11, 0, Math.PI * 2);
            ctx.fillStyle = active ? '#7c3aed' : 'rgba(255, 255, 255, 0.96)';
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = active ? '#ffffff' : '#a78bfa';
            ctx.stroke();
            ctx.restore();
        });
    }

    function updateMagnifier(normX, normY, clientX, clientY) {
        const page = currentEditorPage();
        if (!page) return;
        const loupe = els.magnifierLoupe;
        const mCanvas = els.magnifierCanvas;
        const mCtx = mCanvas.getContext('2d');
        const src = page.origCanvas;

        const size = mCanvas.width;
        const zoom = 2.4;
        const srcSize = Math.max(40, Math.min(src.width, src.height) / (zoom * 2.2));
        const sx = normX * src.width - srcSize / 2;
        const sy = normY * src.height - srcSize / 2;

        mCtx.clearRect(0, 0, size, size);
        mCtx.fillStyle = '#0f172a';
        mCtx.fillRect(0, 0, size, size);
        mCtx.drawImage(src, sx, sy, srcSize, srcSize, 0, 0, size, size);

        // Crosshair
        mCtx.strokeStyle = '#a78bfa';
        mCtx.lineWidth = 1.5;
        mCtx.beginPath();
        mCtx.moveTo(size / 2 - 14, size / 2);
        mCtx.lineTo(size / 2 + 14, size / 2);
        mCtx.moveTo(size / 2, size / 2 - 14);
        mCtx.lineTo(size / 2, size / 2 + 14);
        mCtx.stroke();

        // Position loupe near corner without blocking finger/cursor
        const wrapRect = els.cropCanvas.parentElement.getBoundingClientRect();
        let lx = clientX - wrapRect.left - size / 2;
        let ly = clientY - wrapRect.top - size - 24;
        if (ly < 8) ly = clientY - wrapRect.top + 28;
        lx = Math.max(4, Math.min(wrapRect.width - size - 4, lx));

        loupe.style.left = `${lx}px`;
        loupe.style.top = `${ly}px`;
        loupe.classList.remove('hidden');
    }

    function setupCropPointerEvents() {
        const canvas = els.cropCanvas;

        const getNormCoords = (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            const y = (e.clientY - rect.top) / rect.height;
            return {
                x: Math.max(0.005, Math.min(0.995, x)),
                y: Math.max(0.005, Math.min(0.995, y)),
            };
        };

        canvas.addEventListener('pointerdown', (e) => {
            if (state.editorMode !== 'crop') return;
            const page = currentEditorPage();
            if (!page) return;
            const pos = getNormCoords(e);
            let bestIdx = -1;
            let bestDist = 0.085;
            page.corners.forEach((c, idx) => {
                const d = Math.hypot(c.x - pos.x, c.y - pos.y);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = idx;
                }
            });
            if (bestIdx !== -1) {
                state.draggingCorner = bestIdx;
                canvas.setPointerCapture(e.pointerId);
                drawCropCanvas();
                updateMagnifier(page.corners[bestIdx].x, page.corners[bestIdx].y, e.clientX, e.clientY);
            }
        });

        canvas.addEventListener('pointermove', (e) => {
            if (state.draggingCorner === -1) return;
            const page = currentEditorPage();
            if (!page) return;
            const pos = getNormCoords(e);
            page.corners[state.draggingCorner] = pos;
            drawCropCanvas();
            updateMagnifier(pos.x, pos.y, e.clientX, e.clientY);
        });

        const endDrag = () => {
            if (state.draggingCorner !== -1) {
                state.draggingCorner = -1;
                els.magnifierLoupe.classList.add('hidden');
                drawCropCanvas();
            }
        };

        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);
    }

    function setProcessing(active) {
        els.editorProcessing.classList.toggle('hidden', !active);
    }

    async function applyCropAndEnterEnhance() {
        const page = currentEditorPage();
        if (!page) return;
        setProcessing(true);
        await new Promise((r) => setTimeout(r, 30));
        try {
            page.croppedCanvas = ImageProcessor.perspectiveWarp(page.origCanvas, page.corners);
            state.editorMode = 'enhance';
            els.editorTitle.textContent = 'Enhance & Filter';
            els.cropCanvas.classList.add('hidden');
            els.enhanceCanvas.classList.remove('hidden');
            els.cropHintBar.classList.add('hidden');
            els.cropControls.classList.add('hidden');
            els.enhanceControls.classList.remove('hidden');
            updateFilterPills(page.filter);
            await applyCurrentFilter();
        } finally {
            setProcessing(false);
        }
    }

    function updateFilterPills(activeFilter) {
        els.filterPills.querySelectorAll('.filter-pill').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.filter === activeFilter);
        });
    }

    async function applyCurrentFilter() {
        const page = currentEditorPage();
        if (!page) return;
        setProcessing(true);
        await new Promise((r) => setTimeout(r, 25));
        try {
            if (!page.croppedCanvas) {
                page.croppedCanvas = ImageProcessor.perspectiveWarp(page.origCanvas, page.corners);
            }
            page.processedCanvas = ImageProcessor.applyFilter(page.croppedCanvas, page.filter);
            const canvas = els.enhanceCanvas;
            canvas.width = page.processedCanvas.width;
            canvas.height = page.processedCanvas.height;
            canvas.getContext('2d').drawImage(page.processedCanvas, 0, 0);
            renderEditorThumbs();
        } finally {
            setProcessing(false);
        }
    }

    function rotateCurrentEditorPage(angle) {
        const page = currentEditorPage();
        if (!page) return;
        page.origCanvas = ImageProcessor.rotateCanvas(page.origCanvas, angle);
        page.corners = ImageProcessor.defaultCorners();
        page.croppedCanvas = null;
        page.processedCanvas = null;
        if (state.editorMode === 'crop') {
            drawCropCanvas();
        } else {
            applyCurrentFilter();
        }
        renderEditorThumbs();
    }

    async function handleEditorSave() {
        setProcessing(true);
        await new Promise((r) => setTimeout(r, 30));
        try {
            // Ensure every page has processedCanvas
            for (const p of state.editorPages) {
                if (!p.croppedCanvas) {
                    p.croppedCanvas = ImageProcessor.perspectiveWarp(p.origCanvas, p.corners);
                }
                if (!p.processedCanvas) {
                    p.processedCanvas = ImageProcessor.applyFilter(p.croppedCanvas, p.filter);
                }
            }
        } finally {
            setProcessing(false);
        }

        // Case 1: Editing a single existing page
        if (state.editorEditSinglePageId && state.editorTargetDocId) {
            const p = state.editorPages[0];
            try {
                await apiRequest('update_page', {
                    docId: state.editorTargetDocId,
                    pageId: state.editorEditSinglePageId,
                    originalData: p.origCanvas.toDataURL('image/jpeg', 0.9),
                    processedData: p.processedCanvas.toDataURL('image/jpeg', 0.92),
                    corners: p.corners,
                    filter: p.filter,
                    rotation: p.rotation,
                });
                closeEditorStudio();
                renderDocumentDetail();
                showToast('Page updated.');
            } catch (err) {
                showToast(err.message, 'error');
            }
            return;
        }

        // Case 2: Appending pages to an existing document
        if (state.editorTargetDocId) {
            try {
                await apiRequest('save_document', {
                    id: state.editorTargetDocId,
                    append: true,
                    pages: state.editorPages.map((p) => ({
                        originalData: p.origCanvas.toDataURL('image/jpeg', 0.9),
                        processedData: p.processedCanvas.toDataURL('image/jpeg', 0.92),
                        corners: p.corners,
                        filter: p.filter,
                        rotation: p.rotation,
                    })),
                });
                closeEditorStudio();
                renderDocumentDetail();
                showToast('Page(s) added to document.');
            } catch (err) {
                showToast(err.message, 'error');
            }
            return;
        }

        // Case 3: Saving a new document -> Open Save Scanned Document Modal
        openSaveDocumentModal();
    }

    function openSaveDocumentModal() {
        const folderOptions = [
            `<option value="">Root (No Folder)</option>`,
            ...state.folders.map(
                (f) => `<option value="${f.id}" ${state.currentFolderId === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`
            ),
        ].join('');

        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.pdf}<span>Save Scanned Document</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label" for="saveDocName">Document Name</label>
                    <input type="text" id="saveDocName" class="form-input" value="${escapeHtml(defaultScanName())}">
                </div>
                <div class="form-group">
                    <label class="form-label" for="saveDocFolder">Folder</label>
                    <select id="saveDocFolder" class="select-control" style="width:100%;height:42px;">
                        ${folderOptions}
                    </select>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmSaveDoc" class="btn btn-primary">Save</button>
            </div>
        `);

        $('btnConfirmSaveDoc').addEventListener('click', async () => {
            const name = $('saveDocName').value.trim() || defaultScanName();
            const folderId = $('saveDocFolder').value || null;
            const btn = $('btnConfirmSaveDoc');
            btn.disabled = true;
            btn.textContent = 'Saving...';
            try {
                await apiRequest('save_document', {
                    name,
                    folderId,
                    pages: state.editorPages.map((p) => ({
                        originalData: p.origCanvas.toDataURL('image/jpeg', 0.9),
                        processedData: p.processedCanvas.toDataURL('image/jpeg', 0.92),
                        corners: p.corners,
                        filter: p.filter,
                        rotation: p.rotation,
                    })),
                });
                closeModal();
                closeEditorStudio();
                renderLibrary();
                showToast('Document saved.');
            } catch (err) {
                showToast(err.message, 'error');
                btn.disabled = false;
                btn.textContent = 'Save';
            }
        });
    }

    /* =====================================================================
       PDF Export Modal (jsPDF + Live Preview + Print/Email/Share/Download)
       ===================================================================== */
    async function openPdfExportModal(doc) {
        const safeFile = (doc.name || 'Document').replace(/[^\w\-\s]/g, '_');
        openModal(
            `
            <div class="modal-header">
                <div class="modal-title">${ICONS.pdf}<span>PDF Export</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="pdfFilename">Filename</label>
                        <input type="text" id="pdfFilename" class="form-input" value="${escapeHtml(safeFile)}">
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="pdfPageSize">Page Size</label>
                        <select id="pdfPageSize" class="select-control" style="width:100%;height:42px;">
                            <option value="a4">A4 (210 × 297 mm)</option>
                            <option value="letter">Letter (216 × 279 mm)</option>
                            <option value="legal">Legal (216 × 356 mm)</option>
                            <option value="fit">Fit to Image</option>
                        </select>
                    </div>
                    <button id="btnRegeneratePdf" class="btn btn-primary" style="height:42px;">Generate</button>
                </div>
                <div class="pdf-preview-box">
                    <iframe id="pdfPreviewFrame" title="PDF Preview"></iframe>
                </div>
            </div>
            <div class="modal-footer">
                <button id="btnPdfEmail" class="btn btn-secondary btn-sm">${ICONS.mail}<span>Email</span></button>
                <button id="btnPdfPrint" class="btn btn-secondary btn-sm">${ICONS.printer}<span>Print</span></button>
                <button id="btnPdfShare" class="btn btn-secondary btn-sm">${ICONS.share}<span>Share</span></button>
                <button id="btnPdfDownload" class="btn btn-success btn-sm">${ICONS.download}<span>Download PDF</span></button>
            </div>
        `,
            true
        );

        const generate = async () => {
            if (!window.jspdf || !window.jspdf.jsPDF) {
                showToast('jsPDF library failed to load.', 'error');
                return;
            }
            const sizeMode = $('pdfPageSize').value;
            const { jsPDF } = window.jspdf;
            let pdf = null;

            for (let i = 0; i < doc.pages.length; i++) {
                const p = doc.pages[i];
                const img = await ImageProcessor.loadImage(cacheBust(p.processedPath || p.originalPath));
                const c = ImageProcessor.imageToCanvas(img, 1650);
                const dataUrl = c.toDataURL('image/jpeg', 0.92);
                const isLandscape = c.width > c.height;

                if (sizeMode === 'fit') {
                    const mmW = (c.width * 25.4) / 150;
                    const mmH = (c.height * 25.4) / 150;
                    if (i === 0) {
                        pdf = new jsPDF({ orientation: isLandscape ? 'l' : 'p', unit: 'mm', format: [mmW, mmH] });
                    } else {
                        pdf.addPage([mmW, mmH], isLandscape ? 'l' : 'p');
                    }
                    pdf.addImage(dataUrl, 'JPEG', 0, 0, mmW, mmH);
                } else {
                    if (i === 0) {
                        pdf = new jsPDF({ orientation: isLandscape ? 'l' : 'p', unit: 'mm', format: sizeMode });
                    } else {
                        pdf.addPage(sizeMode, isLandscape ? 'l' : 'p');
                    }
                    const pageW = pdf.internal.pageSize.getWidth();
                    const pageH = pdf.internal.pageSize.getHeight();
                    const margin = 6;
                    const maxW = pageW - margin * 2;
                    const maxH = pageH - margin * 2;
                    const ratio = Math.min(maxW / c.width, maxH / c.height);
                    const drawW = c.width * ratio;
                    const drawH = c.height * ratio;
                    const x = (pageW - drawW) / 2;
                    const y = (pageH - drawH) / 2;
                    pdf.addImage(dataUrl, 'JPEG', x, y, drawW, drawH);
                }
            }

            if (state.currentPdfBlobUrl) URL.revokeObjectURL(state.currentPdfBlobUrl);
            state.currentPdfBlob = pdf.output('blob');
            state.currentPdfBlobUrl = URL.createObjectURL(state.currentPdfBlob);
            $('pdfPreviewFrame').src = state.currentPdfBlobUrl;
        };

        $('btnRegeneratePdf').addEventListener('click', generate);

        $('btnPdfDownload').addEventListener('click', () => {
            if (!state.currentPdfBlobUrl) return;
            const a = document.createElement('a');
            a.href = state.currentPdfBlobUrl;
            a.download = `${($('pdfFilename').value.trim() || 'Document')}.pdf`;
            a.click();
            showToast('PDF downloaded.');
        });

        $('btnPdfPrint').addEventListener('click', () => {
            const frame = $('pdfPreviewFrame');
            if (frame && frame.contentWindow) {
                frame.contentWindow.focus();
                frame.contentWindow.print();
            }
        });

        $('btnPdfEmail').addEventListener('click', () => {
            const name = $('pdfFilename').value.trim() || doc.name;
            window.location.href = `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent('Please find the scanned PDF document attached.')}`;
        });

        $('btnPdfShare').addEventListener('click', async () => {
            if (!state.currentPdfBlob) return;
            const file = new File([state.currentPdfBlob], `${($('pdfFilename').value.trim() || 'Document')}.pdf`, { type: 'application/pdf' });
            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ title: doc.name, files: [file] });
                } catch {}
            } else {
                showToast('Web Share not supported in this browser. Use Download PDF instead.');
            }
        });

        await generate();
    }

    /* =====================================================================
       OCR Text Recognition Modal (Tesseract.js — Offline, No API Key)
       ===================================================================== */
    function openOcrModal(doc) {
        const pageOpts = doc.pages.map((p, i) => `<option value="${p.id}">Page ${i + 1}</option>`).join('');
        const initialText = doc.pages[0]?.ocrText || '';

        openModal(
            `
            <div class="modal-header">
                <div class="modal-title">${ICONS.edit}<span>OCR Text Recognition</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label" for="ocrPageSelect">Page</label>
                        <select id="ocrPageSelect" class="select-control" style="width:100%;height:40px;">${pageOpts}</select>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="ocrLangSelect">Language</label>
                        <select id="ocrLangSelect" class="select-control" style="width:100%;height:40px;">
                            <option value="eng">English</option>
                            <option value="chi_sim">Chinese (Simplified)</option>
                            <option value="chi_tra">Chinese (Traditional)</option>
                            <option value="msa">Malay</option>
                            <option value="jpn">Japanese</option>
                        </select>
                    </div>
                    <button id="btnOcrRun" class="btn btn-primary" style="height:40px;">${ICONS.play}<span>Recognize</span></button>
                    <button id="btnOcrRunAll" class="btn btn-secondary" style="height:40px;">All</button>
                </div>

                <div id="ocrProgressWrap" class="hidden">
                    <div class="progress-track"><div id="ocrProgressFill" class="progress-fill"></div></div>
                    <div class="progress-meta">
                        <span id="ocrStatusText">Initializing OCR engine...</span>
                        <span id="ocrProgressPct">0%</span>
                    </div>
                </div>

                <textarea id="ocrResultText" class="form-textarea" placeholder="Recognized text will appear here...">${escapeHtml(initialText)}</textarea>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary btn-sm" data-close-modal>Close</button>
                <button id="btnOcrCopy" class="btn btn-secondary btn-sm">${ICONS.copy}<span>Copy Text</span></button>
                <button id="btnOcrSave" class="btn btn-success btn-sm">${ICONS.check}<span>Save Text</span></button>
            </div>
        `,
            true
        );

        $('ocrPageSelect').addEventListener('change', () => {
            const p = doc.pages.find((pg) => pg.id === $('ocrPageSelect').value);
            $('ocrResultText').value = p ? p.ocrText || '' : '';
        });

        const runOcr = async (pagesToRun) => {
            if (!window.Tesseract) {
                showToast('Tesseract.js failed to load.', 'error');
                return;
            }
            const lang = $('ocrLangSelect').value;
            $('ocrProgressWrap').classList.remove('hidden');
            $('btnOcrRun').disabled = true;
            $('btnOcrRunAll').disabled = true;
            const results = [];

            try {
                for (let i = 0; i < pagesToRun.length; i++) {
                    const p = pagesToRun[i];
                    const imgUrl = cacheBust(p.processedPath || p.originalPath);
                    const res = await window.Tesseract.recognize(imgUrl, lang, {
                        logger: (m) => {
                            const pct = Math.round((m.progress || 0) * 100);
                            $('ocrProgressFill').style.width = `${pct}%`;
                            $('ocrProgressPct').textContent = `${pct}%`;
                            $('ocrStatusText').textContent =
                                pagesToRun.length > 1 ? `Page ${i + 1}/${pagesToRun.length}: ${m.status}` : m.status;
                        },
                    });
                    const text = (res.data.text || '').trim();
                    results.push(pagesToRun.length > 1 ? `--- Page ${i + 1} ---\n${text}` : text);
                    await apiRequest('save_ocr', { docId: doc.id, pageId: p.id, text });
                }
                $('ocrResultText').value = results.join('\n\n');
                $('ocrProgressFill').style.width = '100%';
                $('ocrProgressPct').textContent = '100%';
                $('ocrStatusText').textContent = 'OCR completed and saved.';
                showToast('OCR completed.');
            } catch (err) {
                showToast('OCR failed: ' + err.message, 'error');
            } finally {
                $('btnOcrRun').disabled = false;
                $('btnOcrRunAll').disabled = false;
            }
        };

        $('btnOcrRun').addEventListener('click', () => {
            const p = doc.pages.find((pg) => pg.id === $('ocrPageSelect').value);
            if (p) runOcr([p]);
        });

        $('btnOcrRunAll').addEventListener('click', () => runOcr(doc.pages));

        $('btnOcrCopy').addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText($('ocrResultText').value);
                showToast('Text copied to clipboard.');
            } catch {
                showToast('Could not copy text.', 'error');
            }
        });

        $('btnOcrSave').addEventListener('click', async () => {
            const pageId = $('ocrPageSelect').value;
            const text = $('ocrResultText').value;
            try {
                await apiRequest('save_ocr', { docId: doc.id, pageId, text });
                showToast('OCR text saved.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    /* =====================================================================
       Export JPG Modal
       ===================================================================== */
    function openJpgExportModal(doc) {
        const checklist = doc.pages
            .map(
                (p, i) => `<label class="checklist-item">
                    <input type="checkbox" class="jpg-page-check" value="${i}" checked>
                    <span>Page ${i + 1}</span>
                </label>`
            )
            .join('');

        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.image}<span>Export JPG</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label">JPEG Quality: <strong id="jpgQualityVal">92%</strong></label>
                    <input type="range" id="jpgQualitySlider" min="10" max="100" value="92" style="width:100%;accent-color:var(--primary);">
                </div>
                <div class="form-group">
                    <label class="form-label">Select Pages</label>
                    <div class="checklist-box">${checklist}</div>
                </div>
            </div>
            <div class="modal-footer">
                <button id="btnJpgEmail" class="btn btn-secondary btn-sm">${ICONS.mail}<span>Email</span></button>
                <button id="btnJpgDownload" class="btn btn-success btn-sm">${ICONS.download}<span>Download JPG(s)</span></button>
            </div>
        `);

        $('jpgQualitySlider').addEventListener('input', (e) => {
            $('jpgQualityVal').textContent = `${e.target.value}%`;
        });

        $('btnJpgEmail').addEventListener('click', () => {
            window.location.href = `mailto:?subject=${encodeURIComponent(doc.name)}&body=${encodeURIComponent('Scanned document images attached.')}`;
        });

        $('btnJpgDownload').addEventListener('click', async () => {
            const quality = Number($('jpgQualitySlider').value) / 100;
            const indices = Array.from(document.querySelectorAll('.jpg-page-check:checked')).map((el) => Number(el.value));
            if (indices.length === 0) {
                showToast('Select at least one page.', 'error');
                return;
            }
            const base = (doc.name || 'Scan').replace(/[^\w\-\s]/g, '_');
            for (const idx of indices) {
                const p = doc.pages[idx];
                const img = await ImageProcessor.loadImage(cacheBust(p.processedPath || p.originalPath));
                const c = ImageProcessor.imageToCanvas(img, 1650);
                const url = c.toDataURL('image/jpeg', quality);
                const a = document.createElement('a');
                a.href = url;
                a.download = indices.length === 1 ? `${base}.jpg` : `${base}_page_${idx + 1}.jpg`;
                a.click();
            }
            showToast(`Downloaded ${indices.length} JPG image(s).`);
        });
    }

    /* =====================================================================
       Split / Extract Pages, Merge Documents, Folder & Backup Modals
       ===================================================================== */
    function openSplitModal(doc) {
        const checklist = doc.pages
            .map(
                (p, i) => `<label class="checklist-item">
                    <input type="checkbox" class="split-page-check" value="${p.id}">
                    <span>Page ${i + 1}</span>
                </label>`
            )
            .join('');

        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.scissors}<span>Extract / Split Pages</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label" for="splitNewName">New Document Name</label>
                    <input type="text" id="splitNewName" class="form-input" value="${escapeHtml(doc.name + ' (Extracted)')}">
                </div>
                <div class="form-group">
                    <label class="form-label">Select Pages to Extract</label>
                    <div class="checklist-box">${checklist}</div>
                </div>
                <label class="checklist-item" style="padding:4px 0;">
                    <input type="checkbox" id="splitRemoveSource">
                    <span>Remove extracted pages from original document</span>
                </label>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmSplit" class="btn btn-primary">Extract Pages</button>
            </div>
        `);

        $('btnConfirmSplit').addEventListener('click', async () => {
            const pageIds = Array.from(document.querySelectorAll('.split-page-check:checked')).map((el) => el.value);
            if (pageIds.length === 0) {
                showToast('Select at least one page.', 'error');
                return;
            }
            try {
                await apiRequest('split_document', {
                    docId: doc.id,
                    pageIds,
                    newName: $('splitNewName').value.trim(),
                    removeFromSource: $('splitRemoveSource').checked,
                });
                closeModal();
                renderDocumentDetail();
                showToast('Pages extracted into new document.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    function openMergeModal(preselectedIds = []) {
        if (state.documents.length < 2) {
            showToast('You need at least 2 documents to merge.', 'error');
            return;
        }
        const checklist = state.documents
            .map(
                (d) => `<label class="checklist-item">
                    <input type="checkbox" class="merge-doc-check" value="${d.id}" ${preselectedIds.includes(d.id) ? 'checked' : ''}>
                    <span>${escapeHtml(d.name)} <small style="color:var(--text-muted)">(${d.pages.length} pg)</small></span>
                </label>`
            )
            .join('');

        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.merge}<span>Merge Documents</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label" for="mergeNewName">Merged Document Name</label>
                    <input type="text" id="mergeNewName" class="form-input" value="Merged ${escapeHtml(defaultScanName())}">
                </div>
                <div class="form-group">
                    <label class="form-label">Select 2 or more documents</label>
                    <div class="checklist-box">${checklist}</div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmMerge" class="btn btn-primary">Merge Documents</button>
            </div>
        `);

        $('btnConfirmMerge').addEventListener('click', async () => {
            const docIds = Array.from(document.querySelectorAll('.merge-doc-check:checked')).map((el) => el.value);
            if (docIds.length < 2) {
                showToast('Select at least 2 documents.', 'error');
                return;
            }
            try {
                await apiRequest('merge_documents', {
                    docIds,
                    newName: $('mergeNewName').value.trim(),
                    folderId: state.currentFolderId,
                });
                state.multiSelectMode = false;
                state.selectedDocIds.clear();
                closeModal();
                renderLibrary();
                showToast('Documents merged successfully.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    function openBackupRestoreModal() {
        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.backup}<span>Backup &amp; Restore</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="backup-section">
                    <h4>Create Backup</h4>
                    <p>Export all documents, pages, folder hierarchy, and OCR text into a portable ZIP archive.</p>
                    <div>
                        <a href="${API}?action=backup" class="btn btn-primary btn-sm" style="text-decoration:none;">
                            ${ICONS.download}<span>Download Backup (.zip)</span>
                        </a>
                    </div>
                </div>
                <div class="backup-section">
                    <h4>Restore from Backup</h4>
                    <p>Select a previously exported Clear Scanner backup ZIP file.</p>
                    <input type="file" id="restoreZipInput" accept=".zip" class="form-input" style="padding:7px;">
                    <select id="restoreMode" class="select-control" style="width:100%;height:38px;">
                        <option value="merge">Merge with existing documents</option>
                        <option value="replace">Replace all existing documents</option>
                    </select>
                    <div>
                        <button id="btnRunRestore" class="btn btn-success btn-sm">${ICONS.upload}<span>Restore Backup</span></button>
                    </div>
                </div>
            </div>
        `);

        $('btnRunRestore').addEventListener('click', async () => {
            const file = $('restoreZipInput').files[0];
            if (!file) {
                showToast('Please select a backup ZIP file.', 'error');
                return;
            }
            const fd = new FormData();
            fd.append('backup', file);
            fd.append('mode', $('restoreMode').value);
            try {
                const res = await fetch(`${API}?action=restore`, { method: 'POST', body: fd });
                const json = await res.json();
                if (!json.success) throw new Error(json.error || 'Restore failed');
                state.folders = json.data.folders || [];
                state.documents = json.data.documents || [];
                closeModal();
                renderLibrary();
                showToast('Backup restored successfully.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    function openMoveFolderModal(docIds) {
        const opts = [
            `<option value="">Root (No Folder)</option>`,
            ...state.folders.map((f) => `<option value="${f.id}">${escapeHtml(f.name)}</option>`),
        ].join('');

        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.folderSm}<span>Move to Folder</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label" for="moveFolderSelect">Destination Folder</label>
                    <select id="moveFolderSelect" class="select-control" style="width:100%;height:42px;">${opts}</select>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmMove" class="btn btn-primary">Move</button>
            </div>
        `);

        $('btnConfirmMove').addEventListener('click', async () => {
            try {
                await apiRequest('move_documents', { ids: docIds, folderId: $('moveFolderSelect').value || null });
                state.multiSelectMode = false;
                state.selectedDocIds.clear();
                closeModal();
                if (state.activeDocId) renderDocumentDetail();
                else renderLibrary();
                showToast('Document(s) moved.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    function promptCreateFolder() {
        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.folderPlus}<span>New Folder</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label" for="newFolderName">Folder Name</label>
                    <input type="text" id="newFolderName" class="form-input" placeholder="e.g. Receipts, Contracts, IDs">
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmFolder" class="btn btn-primary">Create</button>
            </div>
        `);
        $('newFolderName').focus();
        $('btnConfirmFolder').addEventListener('click', async () => {
            const name = $('newFolderName').value.trim();
            if (!name) return;
            try {
                await apiRequest('create_folder', { name });
                closeModal();
                renderLibrary();
                showToast('Folder created.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    function promptRenameFolder(folder) {
        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.edit}<span>Rename Folder</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <input type="text" id="renameFolderInput" class="form-input" value="${escapeHtml(folder.name)}">
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmRenameFolder" class="btn btn-primary">Save</button>
            </div>
        `);
        $('btnConfirmRenameFolder').addEventListener('click', async () => {
            const name = $('renameFolderInput').value.trim();
            if (!name) return;
            try {
                await apiRequest('rename_folder', { id: folder.id, name });
                closeModal();
                renderLibrary();
                showToast('Folder renamed.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    async function confirmDeleteFolder(folder) {
        if (!confirm(`Delete folder "${folder.name}"? Documents inside will be moved to All Documents.`)) return;
        try {
            await apiRequest('delete_folder', { id: folder.id });
            if (state.currentFolderId === folder.id) state.currentFolderId = null;
            renderLibrary();
            showToast('Folder deleted.');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    function promptRenameDocument(doc) {
        openModal(`
            <div class="modal-header">
                <div class="modal-title">${ICONS.edit}<span>Rename Document</span></div>
                <button class="icon-btn" data-close-modal>${ICONS.close}</button>
            </div>
            <div class="modal-body">
                <input type="text" id="renameDocInput" class="form-input" value="${escapeHtml(doc.name)}">
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" data-close-modal>Cancel</button>
                <button id="btnConfirmRenameDoc" class="btn btn-primary">Save</button>
            </div>
        `);
        $('btnConfirmRenameDoc').addEventListener('click', async () => {
            const name = $('renameDocInput').value.trim();
            if (!name) return;
            try {
                await apiRequest('rename_document', { id: doc.id, name });
                closeModal();
                if (state.activeDocId === doc.id) renderDocumentDetail();
                else renderLibrary();
                showToast('Document renamed.');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }

    async function confirmDeleteDocuments(ids) {
        if (!confirm(`Delete ${ids.length} document(s)? This cannot be undone.`)) return;
        try {
            await apiRequest('delete_documents', { ids });
            state.multiSelectMode = false;
            state.selectedDocIds.clear();
            if (state.activeDocId && ids.includes(state.activeDocId)) {
                closeDocumentDetail();
            } else {
                renderLibrary();
            }
            showToast('Document(s) deleted.');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* =====================================================================
       Event Bindings & Initialization
       ===================================================================== */
    function bindEvents() {
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#dropdownMenu')) closeDropdown();
        });

        els.modalBackdrop.addEventListener('click', (e) => {
            if (e.target === els.modalBackdrop) closeModal();
        });

        // Drawer
        $('btnOpenDrawer').addEventListener('click', openDrawer);
        $('btnCloseDrawer').addEventListener('click', closeDrawer);
        els.drawerBackdrop.addEventListener('click', closeDrawer);

        // Live Search
        els.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value.trim();
            renderLibrary();
        });

        // View toggle
        els.btnToggleView.addEventListener('click', () => {
            state.viewMode = state.viewMode === 'grid' ? 'list' : 'grid';
            els.btnToggleView.innerHTML = state.viewMode === 'grid' ? ICONS.grid : ICONS.list;
            renderLibrary();
        });

        // Sort & sidebar tools
        els.sortSelect.addEventListener('change', (e) => {
            state.sortBy = e.target.value;
            renderLibrary();
        });

        $('btnNewFolder').addEventListener('click', promptCreateFolder);
        $('btnSidebarMerge').addEventListener('click', () => {
            closeDrawer();
            openMergeModal();
        });
        $('btnSidebarBackup').addEventListener('click', () => {
            closeDrawer();
            openBackupRestoreModal();
        });

        $('btnToggleSelectMode').addEventListener('click', () => {
            state.multiSelectMode = !state.multiSelectMode;
            state.selectedDocIds.clear();
            $('btnToggleSelectMode').classList.toggle('active', state.multiSelectMode);
            renderLibrary();
        });

        // Detail action strip quick buttons
        $('btnDetailAddCamera').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) openCameraStudio(doc.id);
        });
        $('btnDetailAddImport').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) triggerImport(doc.id, false);
        });
        $('btnDetailExportJpg').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) openJpgExportModal(doc);
        });
        $('btnDetailSplit').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) openSplitModal(doc);
        });
        $('btnDetailMove').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) openMoveFolderModal([doc.id]);
        });

        // Multi-select bar actions
        $('btnCancelMultiselect').addEventListener('click', () => {
            state.multiSelectMode = false;
            state.selectedDocIds.clear();
            renderLibrary();
        });
        $('btnBulkMerge').addEventListener('click', () => openMergeModal(Array.from(state.selectedDocIds)));
        $('btnBulkMove').addEventListener('click', () => {
            const ids = Array.from(state.selectedDocIds);
            if (ids.length === 0) return showToast('Select at least one document.', 'error');
            openMoveFolderModal(ids);
        });
        $('btnBulkDelete').addEventListener('click', () => {
            const ids = Array.from(state.selectedDocIds);
            if (ids.length === 0) return showToast('Select at least one document.', 'error');
            confirmDeleteDocuments(ids);
        });

        // Scan & Import buttons
        $('btnEmptyScan').addEventListener('click', () => openCameraStudio(null));
        $('btnEmptyImport').addEventListener('click', () => triggerImport(null, false));
        $('fabScan').addEventListener('click', () => openCameraStudio(null));
        $('fabImport').addEventListener('click', () => triggerImport(null, false));

        els.importFileInput.addEventListener('change', (e) => handleFileImport(e.target.files));

        // Document Detail view buttons
        $('btnBackToLibrary').addEventListener('click', closeDocumentDetail);
        $('btnDetailRename').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) promptRenameDocument(doc);
        });
        $('btnDetailOcr').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) openOcrModal(doc);
        });
        $('btnDetailPdf').addEventListener('click', () => {
            const doc = getActiveDoc();
            if (doc) openPdfExportModal(doc);
        });
        $('btnDetailMenu').addEventListener('click', (e) => {
            e.stopPropagation();
            const doc = getActiveDoc();
            if (!doc) return;
            openDropdown(e.currentTarget, [
                { label: 'Add Page (Camera)', icon: ICONS.camera, onClick: () => openCameraStudio(doc.id) },
                { label: 'Add Page (Import)', icon: ICONS.upload, onClick: () => triggerImport(doc.id, false) },
                { divider: true },
                { label: 'Export JPG', icon: ICONS.image, onClick: () => openJpgExportModal(doc) },
                { label: 'Extract / Split Pages', icon: ICONS.scissors, onClick: () => openSplitModal(doc) },
                { label: 'Move to Folder', icon: ICONS.folderSm, onClick: () => openMoveFolderModal([doc.id]) },
                { label: 'Email Document', icon: ICONS.mail, onClick: () => openPdfExportModal(doc) },
                { label: 'Print PDF', icon: ICONS.printer, onClick: () => openPdfExportModal(doc) },
                { divider: true },
                { label: 'Delete Document', icon: ICONS.trash, danger: true, onClick: () => confirmDeleteDocuments([doc.id]) },
            ]);
        });

        // Camera Studio buttons
        $('btnCameraCancel').addEventListener('click', closeCameraStudio);
        $('btnSwitchCamera').addEventListener('click', () => {
            state.cameraFacing = state.cameraFacing === 'environment' ? 'user' : 'environment';
            startCameraStream();
        });
        $('btnCameraGallery').addEventListener('click', () => {
            const target = state.cameraTargetDocId;
            closeCameraStudio();
            triggerImport(target, false);
        });
        $('btnCameraShutter').addEventListener('click', captureCameraFrame);
        $('btnCameraNext').addEventListener('click', () => {
            if (state.cameraCaptures.length === 0) return;
            const captures = [...state.cameraCaptures];
            const target = state.cameraTargetDocId;
            closeCameraStudio();
            openEditorWithCanvases(captures, target);
        });

        // Editor Studio buttons
        $('btnEditorCancel').addEventListener('click', closeEditorStudio);
        $('btnEditorSave').addEventListener('click', handleEditorSave);
        $('btnEditorAddCamera').addEventListener('click', () => openCameraStudio(state.editorTargetDocId));
        $('btnEditorAddImport').addEventListener('click', () => triggerImport(state.editorTargetDocId, true));
        $('btnAutoDetect').addEventListener('click', () => {
            const p = currentEditorPage();
            if (!p) return;
            p.corners = ImageProcessor.autoDetectCorners(p.origCanvas);
            drawCropCanvas();
            showToast('Document edges detected.');
        });
        $('btnResetCorners').addEventListener('click', () => {
            const p = currentEditorPage();
            if (!p) return;
            p.corners = ImageProcessor.defaultCorners();
            drawCropCanvas();
        });
        $('btnCropRotateL').addEventListener('click', () => rotateCurrentEditorPage(-90));
        $('btnCropRotateR').addEventListener('click', () => rotateCurrentEditorPage(90));
        $('btnApplyCrop').addEventListener('click', applyCropAndEnterEnhance);
        $('btnBackToCrop').addEventListener('click', enterCropMode);
        $('btnEnhanceRotateL').addEventListener('click', () => rotateCurrentEditorPage(-90));
        $('btnEnhanceRotateR').addEventListener('click', () => rotateCurrentEditorPage(90));
        $('btnEnhanceDone').addEventListener('click', handleEditorSave);

        els.filterPills.querySelectorAll('.filter-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
                const p = currentEditorPage();
                if (!p) return;
                p.filter = btn.dataset.filter;
                updateFilterPills(p.filter);
                applyCurrentFilter();
            });
        });

        setupCropPointerEvents();
    }

    async function init() {
        bindEvents();
        try {
            await apiRequest('state');
            renderLibrary();
        } catch (err) {
            showToast('Failed to connect to backend API: ' + err.message, 'error');
            renderLibrary();
        }
    }

    init();
})();
