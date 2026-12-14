<?php
/**
 * Clear Scanner — Backend REST API & Storage Engine
 * Zero-configuration JSON + File Storage with ZIP Backup & Restore
 */

declare(strict_types=1);

error_reporting(E_ALL);
ini_set('display_errors', '0');

define('STORAGE_DIR', __DIR__ . DIRECTORY_SEPARATOR . 'storage');
define('PAGES_DIR', STORAGE_DIR . DIRECTORY_SEPARATOR . 'pages');
define('DATA_FILE', STORAGE_DIR . DIRECTORY_SEPARATOR . 'data.json');

ensureStorage();

$action = $_GET['action'] ?? '';

if ($action === 'backup') {
    handleBackup();
    exit;
}

header('Content-Type: application/json; charset=utf-8');

try {
    if ($action === 'state') {
        $data = loadData();
        jsonResponse(['success' => true, 'data' => $data]);
    }

    if ($action === 'restore') {
        handleRestore();
        exit;
    }

    $input = getJsonInput();

    switch ($action) {
        case 'create_folder':
            handleCreateFolder($input);
            break;
        case 'rename_folder':
            handleRenameFolder($input);
            break;
        case 'delete_folder':
            handleDeleteFolder($input);
            break;
        case 'save_document':
            handleSaveDocument($input);
            break;
        case 'rename_document':
            handleRenameDocument($input);
            break;
        case 'move_documents':
            handleMoveDocuments($input);
            break;
        case 'delete_documents':
            handleDeleteDocuments($input);
            break;
        case 'update_page':
            handleUpdatePage($input);
            break;
        case 'delete_page':
            handleDeletePage($input);
            break;
        case 'reorder_pages':
            handleReorderPages($input);
            break;
        case 'save_ocr':
            handleSaveOcr($input);
            break;
        case 'split_document':
            handleSplitDocument($input);
            break;
        case 'merge_documents':
            handleMergeDocuments($input);
            break;
        default:
            jsonResponse(['success' => false, 'error' => 'Unknown action'], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}

/* =========================================================================
 * Storage Helpers
 * ========================================================================= */

function ensureStorage(): void
{
    if (!is_dir(STORAGE_DIR)) {
        mkdir(STORAGE_DIR, 0775, true);
    }
    if (!is_dir(PAGES_DIR)) {
        mkdir(PAGES_DIR, 0775, true);
    }
    if (!file_exists(DATA_FILE)) {
        $initial = [
            'folders' => [],
            'documents' => [],
        ];
        file_put_contents(DATA_FILE, json_encode($initial, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
    }
}

function loadData(): array
{
    $raw = file_get_contents(DATA_FILE);
    $data = json_decode($raw ?: '', true);
    if (!is_array($data)) {
        $data = ['folders' => [], 'documents' => []];
    }
    if (!isset($data['folders']) || !is_array($data['folders'])) {
        $data['folders'] = [];
    }
    if (!isset($data['documents']) || !is_array($data['documents'])) {
        $data['documents'] = [];
    }
    return $data;
}

function saveData(array $data): void
{
    file_put_contents(
        DATA_FILE,
        json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
        LOCK_EX
    );
}

function getJsonInput(): array
{
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function jsonResponse(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function generateId(string $prefix = 'id'): string
{
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function saveBase64Image(string $dataUrl, string $filename): string
{
    $safeName = basename($filename);
    if (preg_match('/^data:image\/(\w+);base64,/', $dataUrl, $matches)) {
        $dataUrl = substr($dataUrl, strpos($dataUrl, ',') + 1);
    }
    $binary = base64_decode($dataUrl, true);
    if ($binary === false) {
        throw new RuntimeException('Invalid base64 image data.');
    }
    $fullPath = PAGES_DIR . DIRECTORY_SEPARATOR . $safeName;
    file_put_contents($fullPath, $binary, LOCK_EX);
    return 'storage/pages/' . $safeName;
}

function deletePageFiles(array $page): void
{
    foreach (['originalPath', 'processedPath'] as $key) {
        if (!empty($page[$key])) {
            $file = PAGES_DIR . DIRECTORY_SEPARATOR . basename($page[$key]);
            if (is_file($file)) {
                @unlink($file);
            }
        }
    }
}

/* =========================================================================
 * Folder Handlers
 * ========================================================================= */

function handleCreateFolder(array $input): void
{
    $name = trim((string)($input['name'] ?? ''));
    if ($name === '') {
        jsonResponse(['success' => false, 'error' => 'Folder name is required.'], 400);
    }
    $data = loadData();
    $folder = [
        'id' => generateId('fld'),
        'name' => $name,
        'createdAt' => date('c'),
    ];
    $data['folders'][] = $folder;
    saveData($data);
    jsonResponse(['success' => true, 'folder' => $folder, 'data' => $data]);
}

function handleRenameFolder(array $input): void
{
    $id = (string)($input['id'] ?? '');
    $name = trim((string)($input['name'] ?? ''));
    if ($id === '' || $name === '') {
        jsonResponse(['success' => false, 'error' => 'Folder ID and name are required.'], 400);
    }
    $data = loadData();
    foreach ($data['folders'] as &$folder) {
        if ($folder['id'] === $id) {
            $folder['name'] = $name;
            break;
        }
    }
    unset($folder);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleDeleteFolder(array $input): void
{
    $id = (string)($input['id'] ?? '');
    if ($id === '') {
        jsonResponse(['success' => false, 'error' => 'Folder ID is required.'], 400);
    }
    $data = loadData();
    $data['folders'] = array_values(array_filter(
        $data['folders'],
        fn($f) => $f['id'] !== $id
    ));
    foreach ($data['documents'] as &$doc) {
        if (($doc['folderId'] ?? null) === $id) {
            $doc['folderId'] = null;
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

/* =========================================================================
 * Document & Page Handlers
 * ========================================================================= */

function handleSaveDocument(array $input): void
{
    $docId = trim((string)($input['id'] ?? ''));
    $name = trim((string)($input['name'] ?? ''));
    $folderId = $input['folderId'] ?? null;
    if ($folderId === '' || $folderId === 'root') {
        $folderId = null;
    }
    $pagesInput = $input['pages'] ?? [];
    if (!is_array($pagesInput) || count($pagesInput) === 0) {
        jsonResponse(['success' => false, 'error' => 'At least one page is required.'], 400);
    }

    $data = loadData();
    $now = date('c');

    if ($docId !== '') {
        // Append or update existing document
        $foundIndex = null;
        foreach ($data['documents'] as $idx => $d) {
            if ($d['id'] === $docId) {
                $foundIndex = $idx;
                break;
            }
        }
        if ($foundIndex === null) {
            jsonResponse(['success' => false, 'error' => 'Document not found.'], 404);
        }

        $append = !empty($input['append']);
        $savedPages = $append ? $data['documents'][$foundIndex]['pages'] : [];

        foreach ($pagesInput as $p) {
            $pageId = !empty($p['id']) ? (string)$p['id'] : generateId('pg');
            $origPath = $p['originalPath'] ?? '';
            $procPath = $p['processedPath'] ?? '';

            if (!empty($p['originalData'])) {
                $origPath = saveBase64Image($p['originalData'], 'orig_' . $pageId . '.jpg');
            }
            if (!empty($p['processedData'])) {
                $procPath = saveBase64Image($p['processedData'], 'proc_' . $pageId . '.jpg');
            } elseif ($procPath === '' && $origPath !== '') {
                $procPath = $origPath;
            }

            $savedPages[] = [
                'id' => $pageId,
                'originalPath' => $origPath,
                'processedPath' => $procPath,
                'corners' => $p['corners'] ?? null,
                'filter' => $p['filter'] ?? 'clear',
                'rotation' => (int)($p['rotation'] ?? 0),
                'ocrText' => (string)($p['ocrText'] ?? ''),
                'updatedAt' => $now,
            ];
        }

        if ($name !== '') {
            $data['documents'][$foundIndex]['name'] = $name;
        }
        $data['documents'][$foundIndex]['pages'] = $savedPages;
        $data['documents'][$foundIndex]['updatedAt'] = $now;
        saveData($data);
        jsonResponse([
            'success' => true,
            'document' => $data['documents'][$foundIndex],
            'data' => $data,
        ]);
    }

    // Create new document
    if ($name === '') {
        $name = 'Scan ' . date('Y-m-d H:i');
    }

    $newDocId = generateId('doc');
    $savedPages = [];
    foreach ($pagesInput as $p) {
        $pageId = generateId('pg');
        $origPath = !empty($p['originalData'])
            ? saveBase64Image($p['originalData'], 'orig_' . $pageId . '.jpg')
            : '';
        $procPath = !empty($p['processedData'])
            ? saveBase64Image($p['processedData'], 'proc_' . $pageId . '.jpg')
            : $origPath;

        $savedPages[] = [
            'id' => $pageId,
            'originalPath' => $origPath,
            'processedPath' => $procPath,
            'corners' => $p['corners'] ?? null,
            'filter' => $p['filter'] ?? 'clear',
            'rotation' => (int)($p['rotation'] ?? 0),
            'ocrText' => (string)($p['ocrText'] ?? ''),
            'updatedAt' => $now,
        ];
    }

    $doc = [
        'id' => $newDocId,
        'name' => $name,
        'folderId' => $folderId,
        'createdAt' => $now,
        'updatedAt' => $now,
        'pages' => $savedPages,
    ];

    array_unshift($data['documents'], $doc);
    saveData($data);
    jsonResponse(['success' => true, 'document' => $doc, 'data' => $data]);
}

function handleRenameDocument(array $input): void
{
    $id = (string)($input['id'] ?? '');
    $name = trim((string)($input['name'] ?? ''));
    if ($id === '' || $name === '') {
        jsonResponse(['success' => false, 'error' => 'Document ID and name are required.'], 400);
    }
    $data = loadData();
    foreach ($data['documents'] as &$doc) {
        if ($doc['id'] === $id) {
            $doc['name'] = $name;
            $doc['updatedAt'] = date('c');
            break;
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleMoveDocuments(array $input): void
{
    $ids = $input['ids'] ?? [];
    $folderId = $input['folderId'] ?? null;
    if ($folderId === '' || $folderId === 'root') {
        $folderId = null;
    }
    if (!is_array($ids) || count($ids) === 0) {
        jsonResponse(['success' => false, 'error' => 'Document IDs are required.'], 400);
    }
    $data = loadData();
    foreach ($data['documents'] as &$doc) {
        if (in_array($doc['id'], $ids, true)) {
            $doc['folderId'] = $folderId;
            $doc['updatedAt'] = date('c');
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleDeleteDocuments(array $input): void
{
    $ids = $input['ids'] ?? [];
    if (!is_array($ids) || count($ids) === 0) {
        jsonResponse(['success' => false, 'error' => 'Document IDs are required.'], 400);
    }
    $data = loadData();
    $remaining = [];
    foreach ($data['documents'] as $doc) {
        if (in_array($doc['id'], $ids, true)) {
            foreach ($doc['pages'] as $page) {
                deletePageFiles($page);
            }
        } else {
            $remaining[] = $doc;
        }
    }
    $data['documents'] = $remaining;
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleUpdatePage(array $input): void
{
    $docId = (string)($input['docId'] ?? '');
    $pageId = (string)($input['pageId'] ?? '');
    if ($docId === '' || $pageId === '') {
        jsonResponse(['success' => false, 'error' => 'docId and pageId are required.'], 400);
    }
    $data = loadData();
    $now = date('c');
    foreach ($data['documents'] as &$doc) {
        if ($doc['id'] === $docId) {
            foreach ($doc['pages'] as &$page) {
                if ($page['id'] === $pageId) {
                    if (!empty($input['processedData'])) {
                        $page['processedPath'] = saveBase64Image($input['processedData'], 'proc_' . $pageId . '.jpg');
                    }
                    if (!empty($input['originalData'])) {
                        $page['originalPath'] = saveBase64Image($input['originalData'], 'orig_' . $pageId . '.jpg');
                    }
                    if (array_key_exists('corners', $input)) {
                        $page['corners'] = $input['corners'];
                    }
                    if (isset($input['filter'])) {
                        $page['filter'] = (string)$input['filter'];
                    }
                    if (isset($input['rotation'])) {
                        $page['rotation'] = (int)$input['rotation'];
                    }
                    $page['updatedAt'] = $now;
                    $doc['updatedAt'] = $now;
                    break 2;
                }
            }
            unset($page);
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleDeletePage(array $input): void
{
    $docId = (string)($input['docId'] ?? '');
    $pageId = (string)($input['pageId'] ?? '');
    $data = loadData();
    foreach ($data['documents'] as $dIdx => &$doc) {
        if ($doc['id'] === $docId) {
            $newPages = [];
            foreach ($doc['pages'] as $page) {
                if ($page['id'] === $pageId) {
                    deletePageFiles($page);
                } else {
                    $newPages[] = $page;
                }
            }
            if (count($newPages) === 0) {
                array_splice($data['documents'], $dIdx, 1);
            } else {
                $doc['pages'] = $newPages;
                $doc['updatedAt'] = date('c');
            }
            break;
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleReorderPages(array $input): void
{
    $docId = (string)($input['docId'] ?? '');
    $pageIds = $input['pageIds'] ?? [];
    if ($docId === '' || !is_array($pageIds)) {
        jsonResponse(['success' => false, 'error' => 'Invalid reorder parameters.'], 400);
    }
    $data = loadData();
    foreach ($data['documents'] as &$doc) {
        if ($doc['id'] === $docId) {
            $map = [];
            foreach ($doc['pages'] as $p) {
                $map[$p['id']] = $p;
            }
            $ordered = [];
            foreach ($pageIds as $pid) {
                if (isset($map[$pid])) {
                    $ordered[] = $map[$pid];
                    unset($map[$pid]);
                }
            }
            foreach ($map as $leftover) {
                $ordered[] = $leftover;
            }
            $doc['pages'] = $ordered;
            $doc['updatedAt'] = date('c');
            break;
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleSaveOcr(array $input): void
{
    $docId = (string)($input['docId'] ?? '');
    $pageId = (string)($input['pageId'] ?? '');
    $text = (string)($input['text'] ?? '');
    $data = loadData();
    foreach ($data['documents'] as &$doc) {
        if ($doc['id'] === $docId) {
            foreach ($doc['pages'] as &$page) {
                if ($page['id'] === $pageId) {
                    $page['ocrText'] = $text;
                    $page['updatedAt'] = date('c');
                    $doc['updatedAt'] = date('c');
                    break 2;
                }
            }
            unset($page);
        }
    }
    unset($doc);
    saveData($data);
    jsonResponse(['success' => true, 'data' => $data]);
}

function handleSplitDocument(array $input): void
{
    $docId = (string)($input['docId'] ?? '');
    $pageIds = $input['pageIds'] ?? [];
    $newName = trim((string)($input['newName'] ?? ''));
    $removeFromSource = !empty($input['removeFromSource']);

    if ($docId === '' || !is_array($pageIds) || count($pageIds) === 0) {
        jsonResponse(['success' => false, 'error' => 'Please select at least one page to extract.'], 400);
    }

    $data = loadData();
    $now = date('c');
    $sourceIdx = null;
    foreach ($data['documents'] as $i => $d) {
        if ($d['id'] === $docId) {
            $sourceIdx = $i;
            break;
        }
    }
    if ($sourceIdx === null) {
        jsonResponse(['success' => false, 'error' => 'Source document not found.'], 404);
    }

    $sourceDoc = $data['documents'][$sourceIdx];
    if ($newName === '') {
        $newName = $sourceDoc['name'] . ' (Extracted)';
    }

    $extractedPages = [];
    $remainingPages = [];

    foreach ($sourceDoc['pages'] as $page) {
        if (in_array($page['id'], $pageIds, true)) {
            $newPid = generateId('pg');
            $newOrig = copyPageImage($page['originalPath'] ?? '', 'orig_' . $newPid . '.jpg');
            $newProc = copyPageImage($page['processedPath'] ?? '', 'proc_' . $newPid . '.jpg');
            $extractedPages[] = [
                'id' => $newPid,
                'originalPath' => $newOrig,
                'processedPath' => $newProc ?: $newOrig,
                'corners' => $page['corners'] ?? null,
                'filter' => $page['filter'] ?? 'clear',
                'rotation' => (int)($page['rotation'] ?? 0),
                'ocrText' => (string)($page['ocrText'] ?? ''),
                'updatedAt' => $now,
            ];
            if ($removeFromSource) {
                deletePageFiles($page);
            } else {
                $remainingPages[] = $page;
            }
        } else {
            $remainingPages[] = $page;
        }
    }

    if ($removeFromSource) {
        if (count($remainingPages) === 0) {
            array_splice($data['documents'], $sourceIdx, 1);
        } else {
            $data['documents'][$sourceIdx]['pages'] = $remainingPages;
            $data['documents'][$sourceIdx]['updatedAt'] = $now;
        }
    }

    $newDoc = [
        'id' => generateId('doc'),
        'name' => $newName,
        'folderId' => $sourceDoc['folderId'] ?? null,
        'createdAt' => $now,
        'updatedAt' => $now,
        'pages' => $extractedPages,
    ];

    array_unshift($data['documents'], $newDoc);
    saveData($data);
    jsonResponse(['success' => true, 'document' => $newDoc, 'data' => $data]);
}

function handleMergeDocuments(array $input): void
{
    $docIds = $input['docIds'] ?? [];
    $newName = trim((string)($input['newName'] ?? ''));
    $folderId = $input['folderId'] ?? null;
    if ($folderId === '' || $folderId === 'root') {
        $folderId = null;
    }

    if (!is_array($docIds) || count($docIds) < 2) {
        jsonResponse(['success' => false, 'error' => 'Select at least 2 documents to merge.'], 400);
    }

    $data = loadData();
    $now = date('c');
    $docMap = [];
    foreach ($data['documents'] as $d) {
        $docMap[$d['id']] = $d;
    }

    $mergedPages = [];
    foreach ($docIds as $did) {
        if (!isset($docMap[$did])) {
            continue;
        }
        foreach ($docMap[$did]['pages'] as $page) {
            $newPid = generateId('pg');
            $newOrig = copyPageImage($page['originalPath'] ?? '', 'orig_' . $newPid . '.jpg');
            $newProc = copyPageImage($page['processedPath'] ?? '', 'proc_' . $newPid . '.jpg');
            $mergedPages[] = [
                'id' => $newPid,
                'originalPath' => $newOrig,
                'processedPath' => $newProc ?: $newOrig,
                'corners' => $page['corners'] ?? null,
                'filter' => $page['filter'] ?? 'clear',
                'rotation' => (int)($page['rotation'] ?? 0),
                'ocrText' => (string)($page['ocrText'] ?? ''),
                'updatedAt' => $now,
            ];
        }
    }

    if (count($mergedPages) === 0) {
        jsonResponse(['success' => false, 'error' => 'No pages found in selected documents.'], 400);
    }

    if ($newName === '') {
        $newName = 'Merged ' . date('Y-m-d H:i');
    }

    $newDoc = [
        'id' => generateId('doc'),
        'name' => $newName,
        'folderId' => $folderId,
        'createdAt' => $now,
        'updatedAt' => $now,
        'pages' => $mergedPages,
    ];

    array_unshift($data['documents'], $newDoc);
    saveData($data);
    jsonResponse(['success' => true, 'document' => $newDoc, 'data' => $data]);
}

function copyPageImage(string $relativePath, string $newFilename): string
{
    if ($relativePath === '') {
        return '';
    }
    $src = PAGES_DIR . DIRECTORY_SEPARATOR . basename($relativePath);
    if (!is_file($src)) {
        return '';
    }
    $dest = PAGES_DIR . DIRECTORY_SEPARATOR . basename($newFilename);
    copy($src, $dest);
    return 'storage/pages/' . basename($newFilename);
}

/* =========================================================================
 * Backup & Restore (ZIP)
 * ========================================================================= */

function handleBackup(): void
{
    if (!class_exists('ZipArchive')) {
        header('Content-Type: application/json');
        jsonResponse(['success' => false, 'error' => 'PHP ZipArchive extension is not enabled.'], 500);
    }

    $tmpZip = tempnam(sys_get_temp_dir(), 'cs_backup_') . '.zip';
    $zip = new ZipArchive();
    if ($zip->open($tmpZip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
        header('Content-Type: application/json');
        jsonResponse(['success' => false, 'error' => 'Could not create backup archive.'], 500);
    }

    $zip->addFile(DATA_FILE, 'data.json');

    $files = glob(PAGES_DIR . DIRECTORY_SEPARATOR . '*');
    if ($files) {
        foreach ($files as $file) {
            if (is_file($file)) {
                $zip->addFile($file, 'pages/' . basename($file));
            }
        }
    }

    $zip->close();

    $downloadName = 'ClearScanner_Backup_' . date('Y-m-d_Hi') . '.zip';
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . $downloadName . '"');
    header('Content-Length: ' . filesize($tmpZip));
    readfile($tmpZip);
    @unlink($tmpZip);
    exit;
}

function handleRestore(): void
{
    if (!class_exists('ZipArchive')) {
        jsonResponse(['success' => false, 'error' => 'PHP ZipArchive extension is not enabled.'], 500);
    }

    if (empty($_FILES['backup']['tmp_name'])) {
        jsonResponse(['success' => false, 'error' => 'Please select a backup ZIP file.'], 400);
    }

    $mode = $_POST['mode'] ?? 'merge'; // 'merge' or 'replace'
    $zip = new ZipArchive();
    if ($zip->open($_FILES['backup']['tmp_name']) !== true) {
        jsonResponse(['success' => false, 'error' => 'Invalid or corrupted ZIP archive.'], 400);
    }

    $rawJson = $zip->getFromName('data.json');
    if ($rawJson === false) {
        $zip->close();
        jsonResponse(['success' => false, 'error' => 'Backup archive is missing data.json.'], 400);
    }

    $incoming = json_decode($rawJson, true);
    if (!is_array($incoming)) {
        $zip->close();
        jsonResponse(['success' => false, 'error' => 'Invalid data.json inside backup archive.'], 400);
    }

    if ($mode === 'replace') {
        // Clear existing page files
        $existingFiles = glob(PAGES_DIR . DIRECTORY_SEPARATOR . '*');
        if ($existingFiles) {
            foreach ($existingFiles as $f) {
                if (is_file($f)) {
                    @unlink($f);
                }
            }
        }
        $current = ['folders' => [], 'documents' => []];
    } else {
        $current = loadData();
    }

    // Extract page files safely
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $entry = $zip->getNameIndex($i);
        if (str_starts_with($entry, 'pages/') && !str_ends_with($entry, '/')) {
            $base = basename($entry);
            if ($base !== '' && $base !== '.' && $base !== '..') {
                $content = $zip->getFromIndex($i);
                if ($content !== false) {
                    file_put_contents(PAGES_DIR . DIRECTORY_SEPARATOR . $base, $content, LOCK_EX);
                }
            }
        }
    }
    $zip->close();

    // Merge folders
    $existingFolderIds = array_column($current['folders'], 'id');
    foreach (($incoming['folders'] ?? []) as $folder) {
        if (!in_array($folder['id'], $existingFolderIds, true)) {
            $current['folders'][] = $folder;
            $existingFolderIds[] = $folder['id'];
        }
    }

    // Merge documents
    $existingDocIds = array_column($current['documents'], 'id');
    foreach (($incoming['documents'] ?? []) as $doc) {
        if (!in_array($doc['id'], $existingDocIds, true)) {
            $current['documents'][] = $doc;
            $existingDocIds[] = $doc['id'];
        }
    }

    saveData($current);
    jsonResponse(['success' => true, 'data' => $current]);
}
