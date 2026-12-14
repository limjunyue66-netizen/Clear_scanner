/**
 * Clear Scanner — Canvas 2D Image Processing & Perspective Warp Engine
 * Implements Homography 4-point perspective correction, auto edge detection,
 * rotation, and 6 document enhancement filters (Original, Photo, Document, Clear, Color, B&W).
 */

const ImageProcessor = (() => {
    const MAX_EXPORT_DIM = 1650;

    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = (err) => reject(err);
            img.src = src;
        });
    }

    function imageToCanvas(img, maxDim = MAX_EXPORT_DIM) {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (maxDim && (w > maxDim || h > maxDim)) {
            const scale = maxDim / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        return canvas;
    }

    function rotateCanvas(srcCanvas, angleDeg) {
        const norm = ((angleDeg % 360) + 360) % 360;
        if (norm === 0) {
            const copy = document.createElement('canvas');
            copy.width = srcCanvas.width;
            copy.height = srcCanvas.height;
            copy.getContext('2d').drawImage(srcCanvas, 0, 0);
            return copy;
        }
        const rad = (norm * Math.PI) / 180;
        const swap = norm === 90 || norm === 270;
        const dst = document.createElement('canvas');
        dst.width = swap ? srcCanvas.height : srcCanvas.width;
        dst.height = swap ? srcCanvas.width : srcCanvas.height;
        const ctx = dst.getContext('2d');
        ctx.translate(dst.width / 2, dst.height / 2);
        ctx.rotate(rad);
        ctx.drawImage(srcCanvas, -srcCanvas.width / 2, -srcCanvas.height / 2);
        return dst;
    }

    function defaultCorners() {
        return [
            { x: 0.06, y: 0.06 },
            { x: 0.94, y: 0.06 },
            { x: 0.94, y: 0.94 },
            { x: 0.06, y: 0.94 },
        ];
    }

    /**
     * Heuristic document boundary detection on a downscaled canvas.
     * Finds the brightest/highest-contrast paper region and returns 4 normalized corners.
     */
    function autoDetectCorners(srcCanvas) {
        const scale = Math.min(1, 240 / Math.max(srcCanvas.width, srcCanvas.height));
        const w = Math.max(32, Math.round(srcCanvas.width * scale));
        const h = Math.max(32, Math.round(srcCanvas.height * scale));
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        const ctx = tmp.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(srcCanvas, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);

        // Compute luminance & mean
        const lum = new Uint8Array(w * h);
        let sum = 0;
        for (let i = 0; i < w * h; i++) {
            const r = data[i * 4];
            const g = data[i * 4 + 1];
            const b = data[i * 4 + 2];
            const v = (r * 77 + g * 150 + b * 29) >> 8;
            lum[i] = v;
            sum += v;
        }
        const mean = sum / (w * h);
        const thresh = Math.min(220, Math.max(90, mean * 1.08));

        // Find bounding extremes of bright paper pixels
        let tl = { x: w, y: h, score: Infinity };
        let tr = { x: 0, y: h, score: -Infinity };
        let br = { x: 0, y: 0, score: -Infinity };
        let bl = { x: w, y: 0, score: -Infinity };
        let count = 0;

        for (let y = 2; y < h - 2; y++) {
            for (let x = 2; x < w - 2; x++) {
                if (lum[y * w + x] >= thresh) {
                    count++;
                    const sTL = x + y;
                    if (sTL < tl.score) tl = { x, y, score: sTL };
                    const sTR = x - y;
                    if (sTR > tr.score) tr = { x, y, score: sTR };
                    const sBR = x + y;
                    if (sBR > br.score) br = { x, y, score: sBR };
                    const sBL = y - x;
                    if (sBL > bl.score) bl = { x, y, score: sBL };
                }
            }
        }

        // Validate detected area is reasonable (between 15% and 98% of image)
        const ratio = count / (w * h);
        if (ratio < 0.12 || ratio > 0.98) {
            return defaultCorners();
        }

        const clamp = (v) => Math.max(0.01, Math.min(0.99, v));
        const corners = [
            { x: clamp(tl.x / w), y: clamp(tl.y / h) },
            { x: clamp(tr.x / w), y: clamp(tr.y / h) },
            { x: clamp(br.x / w), y: clamp(br.y / h) },
            { x: clamp(bl.x / w), y: clamp(bl.y / h) },
        ];

        // Ensure corners are not collapsed
        const minW = Math.min(corners[1].x - corners[0].x, corners[2].x - corners[3].x);
        const minH = Math.min(corners[3].y - corners[0].y, corners[2].y - corners[1].y);
        if (minW < 0.15 || minH < 0.15) {
            return defaultCorners();
        }
        return corners;
    }

    /**
     * Solve 8x8 linear system Ax = b using Gaussian elimination with partial pivoting
     */
    function solveLinearSystem(A, b) {
        const n = b.length;
        for (let i = 0; i < n; i++) {
            let maxRow = i;
            for (let k = i + 1; k < n; k++) {
                if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
            }
            [A[i], A[maxRow]] = [A[maxRow], A[i]];
            [b[i], b[maxRow]] = [b[maxRow], b[i]];

            const pivot = A[i][i];
            if (Math.abs(pivot) < 1e-12) return null;

            for (let k = i + 1; k < n; k++) {
                const factor = A[k][i] / pivot;
                b[k] -= factor * b[i];
                for (let j = i; j < n; j++) {
                    A[k][j] -= factor * A[i][j];
                }
            }
        }
        const x = new Array(n).fill(0);
        for (let i = n - 1; i >= 0; i--) {
            let sum = b[i];
            for (let j = i + 1; j < n; j++) {
                sum -= A[i][j] * x[j];
            }
            x[i] = sum / A[i][i];
        }
        return x;
    }

    /**
     * Compute 3x3 homography mapping dst (rect) -> src (quad)
     */
    function computeHomography(dstPts, srcPts) {
        const A = [];
        const b = [];
        for (let i = 0; i < 4; i++) {
            const dx = dstPts[i].x;
            const dy = dstPts[i].y;
            const sx = srcPts[i].x;
            const sy = srcPts[i].y;
            A.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx]);
            b.push(sx);
            A.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy]);
            b.push(sy);
        }
        const h = solveLinearSystem(A, b);
        if (!h) return null;
        return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
    }

    /**
     * Perform 4-point perspective warp with bilinear interpolation
     */
    function perspectiveWarp(srcCanvas, normCorners) {
        const sw = srcCanvas.width;
        const sh = srcCanvas.height;
        const pts = (normCorners || defaultCorners()).map((p) => ({
            x: p.x * sw,
            y: p.y * sh,
        }));

        const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
        const topW = dist(pts[0], pts[1]);
        const botW = dist(pts[3], pts[2]);
        const leftH = dist(pts[0], pts[3]);
        const rightH = dist(pts[1], pts[2]);

        let outW = Math.max(64, Math.round(Math.max(topW, botW)));
        let outH = Math.max(64, Math.round(Math.max(leftH, rightH)));

        if (outW > MAX_EXPORT_DIM || outH > MAX_EXPORT_DIM) {
            const scale = MAX_EXPORT_DIM / Math.max(outW, outH);
            outW = Math.round(outW * scale);
            outH = Math.round(outH * scale);
        }

        const dstPts = [
            { x: 0, y: 0 },
            { x: outW - 1, y: 0 },
            { x: outW - 1, y: outH - 1 },
            { x: 0, y: outH - 1 },
        ];

        const H = computeHomography(dstPts, pts);
        if (!H) {
            const fallback = document.createElement('canvas');
            fallback.width = sw;
            fallback.height = sh;
            fallback.getContext('2d').drawImage(srcCanvas, 0, 0);
            return fallback;
        }

        const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
        const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const outCtx = outCanvas.getContext('2d');
        const outImg = outCtx.createImageData(outW, outH);
        const outData = outImg.data;

        const h0 = H[0], h1 = H[1], h2 = H[2];
        const h3 = H[3], h4 = H[4], h5 = H[5];
        const h6 = H[6], h7 = H[7], h8 = H[8];

        for (let y = 0; y < outH; y++) {
            const rowOffset = y * outW * 4;
            for (let x = 0; x < outW; x++) {
                const denom = h6 * x + h7 * y + h8;
                const sx = (h0 * x + h1 * y + h2) / denom;
                const sy = (h3 * x + h4 * y + h5) / denom;

                const idx = rowOffset + x * 4;
                if (sx >= 0 && sx < sw - 1 && sy >= 0 && sy < sh - 1) {
                    const x0 = sx | 0;
                    const y0 = sy | 0;
                    const fx = sx - x0;
                    const fy = sy - y0;
                    const ifx = 1 - fx;
                    const ify = 1 - fy;

                    const i00 = (y0 * sw + x0) * 4;
                    const i10 = i00 + 4;
                    const i01 = i00 + sw * 4;
                    const i11 = i01 + 4;

                    const w00 = ifx * ify;
                    const w10 = fx * ify;
                    const w01 = ifx * fy;
                    const w11 = fx * fy;

                    outData[idx] = (srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11) | 0;
                    outData[idx + 1] = (srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11) | 0;
                    outData[idx + 2] = (srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11) | 0;
                    outData[idx + 3] = 255;
                } else {
                    outData[idx] = 255;
                    outData[idx + 1] = 255;
                    outData[idx + 2] = 255;
                    outData[idx + 3] = 255;
                }
            }
        }

        outCtx.putImageData(outImg, 0, 0);
        return outCanvas;
    }

    /**
     * Build 2D Integral Image for fast local background estimation
     */
    function buildIntegralImage(gray, w, h) {
        const integral = new Float64Array((w + 1) * (h + 1));
        for (let y = 1; y <= h; y++) {
            let rowSum = 0;
            const gRow = (y - 1) * w;
            const iRow = y * (w + 1);
            const prevRow = (y - 1) * (w + 1);
            for (let x = 1; x <= w; x++) {
                rowSum += gray[gRow + x - 1];
                integral[iRow + x] = integral[prevRow + x] + rowSum;
            }
        }
        return integral;
    }

    function localMean(integral, w, h, x, y, radius) {
        const x1 = Math.max(0, x - radius);
        const y1 = Math.max(0, y - radius);
        const x2 = Math.min(w, x + radius + 1);
        const y2 = Math.min(h, y + radius + 1);
        const stride = w + 1;
        const sum =
            integral[y2 * stride + x2] -
            integral[y1 * stride + x2] -
            integral[y2 * stride + x1] +
            integral[y1 * stride + x1];
        return sum / ((x2 - x1) * (y2 - y1));
    }

    /**
     * Apply one of 6 scan filters:
     * original | photo | document | clear | color | bw
     */
    function applyFilter(srcCanvas, filterName = 'clear') {
        const w = srcCanvas.width;
        const h = srcCanvas.height;
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const ctx = out.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(srcCanvas, 0, 0);

        if (filterName === 'original') {
            return out;
        }

        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const n = w * h;

        if (filterName === 'photo') {
            const contrast = 1.16;
            const sat = 1.15;
            for (let i = 0; i < d.length; i += 4) {
                let r = (d[i] - 128) * contrast + 132;
                let g = (d[i + 1] - 128) * contrast + 132;
                let b = (d[i + 2] - 128) * contrast + 132;
                const avg = (r + g + b) / 3;
                r = avg + (r - avg) * sat;
                g = avg + (g - avg) * sat;
                b = avg + (b - avg) * sat;
                d[i] = Math.max(0, Math.min(255, r));
                d[i + 1] = Math.max(0, Math.min(255, g));
                d[i + 2] = Math.max(0, Math.min(255, b));
            }
            ctx.putImageData(imgData, 0, 0);
            return out;
        }

        // Compute luminance channel & integral image for local adaptive filters
        const gray = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
            const idx = i * 4;
            gray[i] = (d[idx] * 77 + d[idx + 1] * 150 + d[idx + 2] * 29) >> 8;
        }
        const integral = buildIntegralImage(gray, w, h);
        const radius = Math.max(14, Math.min(48, Math.round(Math.min(w, h) * 0.035)));

        if (filterName === 'bw') {
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const p = y * w + x;
                    const bg = localMean(integral, w, h, x, y, radius);
                    const val = gray[p] < bg * 0.86 ? 0 : 255;
                    const idx = p * 4;
                    d[idx] = val;
                    d[idx + 1] = val;
                    d[idx + 2] = val;
                }
            }
            ctx.putImageData(imgData, 0, 0);
            return out;
        }

        if (filterName === 'clear') {
            // Adaptive background whitening: bleaches uneven gray/yellow paper to pure white
            // while keeping dark text crisp and preserving colored stamps/signatures
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const p = y * w + x;
                    const bg = Math.max(60, localMean(integral, w, h, x, y, radius));
                    const idx = p * 4;
                    const factor = 255 / (bg * 0.96);

                    let r = d[idx] * factor;
                    let g = d[idx + 1] * factor;
                    let b = d[idx + 2] * factor;

                    // Soft white-point snap & ink darkening
                    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                    if (lum > 224) {
                        r = g = b = 255;
                    } else if (lum < 170) {
                        // Crisp dark ink
                        const darken = 0.72;
                        r *= darken;
                        g *= darken;
                        b *= darken;
                    } else {
                        // Smooth transition
                        const t = (lum - 170) / 54;
                        r = r + (255 - r) * t * 0.75;
                        g = g + (255 - g) * t * 0.75;
                        b = b + (255 - b) * t * 0.75;
                    }

                    d[idx] = Math.max(0, Math.min(255, r));
                    d[idx + 1] = Math.max(0, Math.min(255, g));
                    d[idx + 2] = Math.max(0, Math.min(255, b));
                }
            }
            ctx.putImageData(imgData, 0, 0);
            return out;
        }

        if (filterName === 'document') {
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const p = y * w + x;
                    const bg = Math.max(65, localMean(integral, w, h, x, y, radius));
                    const idx = p * 4;
                    const factor = 248 / bg;
                    let r = d[idx] * factor;
                    let g = d[idx + 1] * factor;
                    let b = d[idx + 2] * factor;
                    // Gentle contrast stretch
                    r = (r - 128) * 1.28 + 136;
                    g = (g - 128) * 1.28 + 136;
                    b = (b - 128) * 1.28 + 136;
                    d[idx] = Math.max(0, Math.min(255, r));
                    d[idx + 1] = Math.max(0, Math.min(255, g));
                    d[idx + 2] = Math.max(0, Math.min(255, b));
                }
            }
            ctx.putImageData(imgData, 0, 0);
            return out;
        }

        if (filterName === 'color') {
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const p = y * w + x;
                    const bg = Math.max(70, localMean(integral, w, h, x, y, radius));
                    const idx = p * 4;
                    const factor = 252 / bg;
                    let r = d[idx] * factor;
                    let g = d[idx + 1] * factor;
                    let b = d[idx + 2] * factor;
                    const avg = (r + g + b) / 3;
                    r = avg + (r - avg) * 1.45;
                    g = avg + (g - avg) * 1.45;
                    b = avg + (b - avg) * 1.45;
                    if (avg > 232) {
                        r = g = b = 255;
                    }
                    d[idx] = Math.max(0, Math.min(255, r));
                    d[idx + 1] = Math.max(0, Math.min(255, g));
                    d[idx + 2] = Math.max(0, Math.min(255, b));
                }
            }
            ctx.putImageData(imgData, 0, 0);
            return out;
        }

        return out;
    }

    return {
        loadImage,
        imageToCanvas,
        rotateCanvas,
        defaultCorners,
        autoDetectCorners,
        perspectiveWarp,
        applyFilter,
    };
})();
