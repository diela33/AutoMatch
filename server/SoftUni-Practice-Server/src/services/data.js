/*
 * This service requires storage and auth plugins
 */
const Service = require('./Service');
const crud = require('../common/crud');
const { RequestError } = require('../common/errors');


const dataService = new Service();
dataService.get(':collection', crud.get);
dataService.post(':collection', post);
dataService.put(':collection', put);
dataService.patch(':collection', patch);
dataService.delete(':collection', crud.delete);

const partFields = [
    'title',
    'brand',
    'category',
    'compatibleVehicle',
    'price',
    'condition',
    'description',
    'imageUrl'
];
const carFields = [
    'brand',
    'model',
    'year',
    'price',
    'category',
    'fuel',
    'transmission',
    'mileage',
    'description',
    'imageUrl'
];
const carTextFields = ['brand', 'model', 'category', 'fuel', 'transmission'];
const maxImageSize = 2 * 1024 * 1024;
const pngCrcTable = new Uint32Array(256);
for (let index = 0; index < pngCrcTable.length; index++) {
    let crc = index;
    for (let bit = 0; bit < 8; bit++) {
        crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    pngCrcTable[index] = crc >>> 0;
}

function post(context, tokens, query, body) {
    if (context.params.collection === 'parts') {
        body = validatePart(body);
    } else if (context.params.collection === 'cars') {
        body = validateCar(body);
    }

    return crud.post(context, tokens, query, body);
}

function put(context, tokens, query, body) {
    if (context.params.collection === 'parts') {
        body = validatePart(body);
    } else if (context.params.collection === 'cars') {
        body = validateCar(body);
    }

    return crud.put(context, tokens, query, body);
}

function patch(context, tokens, query, body) {
    if (context.params.collection === 'parts' && tokens.length === 1) {
        body = validatePart(body, true);
    } else if (context.params.collection === 'cars' && tokens.length === 1) {
        body = validateCar(body, true);
    }

    return crud.patch(context, tokens, query, body);
}

function validatePart(data, partial = false) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new RequestError('Invalid parts data');
    }

    const fields = Object.keys(data);
    if (
        fields.length === 0 ||
        fields.some(field => !partFields.includes(field))
    ) {
        throw new RequestError('Invalid parts fields');
    }

    const result = {};
    for (const field of ['title', 'brand', 'category', 'description']) {
        const hasField = Object.prototype.hasOwnProperty.call(data, field);
        if (!hasField && partial) {
            continue;
        }

        if (typeof data[field] !== 'string' || !data[field].trim()) {
            throw new RequestError(`${field} must be a non-empty string`);
        }
        result[field] = data[field].trim();
    }

    if (Object.prototype.hasOwnProperty.call(data, 'compatibleVehicle')) {
        if (typeof data.compatibleVehicle !== 'string') {
            throw new RequestError('compatibleVehicle must be a string');
        }
        result.compatibleVehicle = data.compatibleVehicle.trim();
    } else if (!partial) {
        result.compatibleVehicle = '';
    }

    if (Object.prototype.hasOwnProperty.call(data, 'price')) {
        if (
            typeof data.price !== 'number' ||
            !Number.isFinite(data.price) ||
            data.price < 0
        ) {
            throw new RequestError('price must be a non-negative number');
        }
        result.price = data.price;
    } else if (!partial) {
        throw new RequestError('price is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'condition')) {
        if (!['new', 'used'].includes(data.condition)) {
            throw new RequestError('condition must be new or used');
        }
        result.condition = data.condition;
    } else if (!partial) {
        throw new RequestError('condition is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'imageUrl')) {
        result.imageUrl = validateImageUrl(data.imageUrl);
    } else if (!partial) {
        result.imageUrl = '';
    }

    return result;
}

function validateCar(data, partial = false) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new RequestError('Invalid cars data');
    }

    const fields = Object.keys(data);
    if (
        fields.length === 0 ||
        fields.some(field => !carFields.includes(field))
    ) {
        throw new RequestError('Invalid cars fields');
    }

    const result = {};
    for (const field of carTextFields) {
        const hasField = Object.prototype.hasOwnProperty.call(data, field);
        if (!hasField && partial) {
            continue;
        }

        if (typeof data[field] !== 'string' || !data[field].trim()) {
            throw new RequestError(`${field} must be a non-empty string`);
        }
        result[field] = data[field].trim();
    }

    const yearMax = new Date().getFullYear() + 1;
    if (Object.prototype.hasOwnProperty.call(data, 'year')) {
        if (
            typeof data.year !== 'number' ||
            !Number.isInteger(data.year) ||
            data.year < 1886 ||
            data.year > yearMax
        ) {
            throw new RequestError(`year must be an integer between 1886 and ${yearMax}`);
        }
        result.year = data.year;
    } else if (!partial) {
        throw new RequestError('year is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'price')) {
        if (
            typeof data.price !== 'number' ||
            !Number.isFinite(data.price) ||
            data.price <= 0
        ) {
            throw new RequestError('price must be a positive number');
        }
        result.price = data.price;
    } else if (!partial) {
        throw new RequestError('price is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'mileage')) {
        if (
            typeof data.mileage !== 'number' ||
            !Number.isInteger(data.mileage) ||
            data.mileage < 0
        ) {
            throw new RequestError('mileage must be a non-negative integer');
        }
        result.mileage = data.mileage;
    } else if (!partial) {
        throw new RequestError('mileage is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'description')) {
        if (typeof data.description !== 'string') {
            throw new RequestError('description must be a string');
        }
        result.description = data.description.trim();
    } else if (!partial) {
        result.description = '';
    }

    if (Object.prototype.hasOwnProperty.call(data, 'imageUrl')) {
        result.imageUrl = validateCarImageUrl(data.imageUrl);
    } else if (!partial) {
        result.imageUrl = '';
    }

    return result;
}

function validateImageUrl(value) {
    if (typeof value !== 'string') {
        throw new RequestError('imageUrl must be a string');
    }

    const imageUrl = value.trim();
    if (!imageUrl) {
        return '';
    }

    if (/^data:/i.test(imageUrl)) {
        const match = /^data:image\/[a-z0-9.+-]+;base64,([a-z0-9+/]+={0,2})$/i.exec(imageUrl);
        if (!match) {
            throw new RequestError('imageUrl must be an HTTP(S) URL or a base64 image');
        }

        const imageData = Buffer.from(match[1], 'base64');
        const normalizedBase64 = imageData.toString('base64').replace(/=+$/, '');
        if (
            imageData.length > maxImageSize ||
            normalizedBase64 !== match[1].replace(/=+$/, '')
        ) {
            throw new RequestError('imageUrl contains an invalid or oversized image');
        }

        return imageUrl;
    }

    let url;
    try {
        url = new URL(imageUrl);
    } catch {
        throw new RequestError('imageUrl must be an HTTP(S) URL or a base64 image');
    }

    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
        throw new RequestError('imageUrl must be an HTTP(S) URL or a base64 image');
    }

    return imageUrl;
}

function validateCarImageUrl(value) {
    if (typeof value !== 'string') {
        return validateImageUrl(value);
    }

    const imageUrl = value.trim();
    if (!/^data:/i.test(imageUrl)) {
        return validateImageUrl(imageUrl);
    }

    const match = /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/]+={0,2})$/i.exec(imageUrl);
    if (!match) {
        throw new RequestError('Cars imageUrl data URL must use PNG, JPEG, or WebP');
    }

    if (match[2].length % 4 !== 0) {
        throw new RequestError('Cars imageUrl must use canonical Base64');
    }

    const paddingLength = match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0;
    const decodedLength = (match[2].length / 4) * 3 - paddingLength;
    if (decodedLength > maxImageSize) {
        throw new RequestError('imageUrl contains an invalid or oversized image');
    }

    validateImageUrl(imageUrl);
    const declaredMimeType = match[1].toLowerCase();
    const detectedMimeType = detectImageMimeType(Buffer.from(match[2], 'base64'));
    if (detectedMimeType !== declaredMimeType) {
        throw new RequestError('Cars imageUrl MIME type does not match image content');
    }

    return imageUrl;
}

function detectImageMimeType(imageData) {
    if (isValidPngStructure(imageData)) {
        return 'image/png';
    }

    if (isValidJpegStructure(imageData)) {
        return 'image/jpeg';
    }

    if (isValidWebpStructure(imageData)) {
        return 'image/webp';
    }

    return null;
}

// These checks validate container and frame structure, not full image decoding.
function isValidPngStructure(imageData) {
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (imageData.length < signature.length || !imageData.subarray(0, 8).equals(signature)) {
        return false;
    }

    let offset = 8;
    let bitDepth;
    let colorType;
    let hasHeader = false;
    let hasPalette = false;
    let hasImageData = false;
    let imageDataEnded = false;
    let imageDataLength = 0;

    while (offset < imageData.length) {
        if (imageData.length - offset < 12) {
            return false;
        }

        const chunkLength = imageData.readUInt32BE(offset);
        if (chunkLength > imageData.length - offset - 12) {
            return false;
        }

        const chunkType = imageData.toString('ascii', offset + 4, offset + 8);
        const dataStart = offset + 8;
        const crcOffset = dataStart + chunkLength;
        const nextOffset = crcOffset + 4;
        if (
            !/^[A-Za-z]{4}$/.test(chunkType) ||
            chunkType[2] !== chunkType[2].toUpperCase() ||
            calculatePngCrc(imageData, offset + 4, crcOffset) !== imageData.readUInt32BE(crcOffset)
        ) {
            return false;
        }

        if (!hasHeader && chunkType !== 'IHDR') {
            return false;
        }
        if (hasImageData && chunkType !== 'IDAT') {
            imageDataEnded = true;
        }

        if (chunkType === 'IHDR') {
            if (hasHeader || offset !== 8 || chunkLength !== 13) {
                return false;
            }

            const width = imageData.readUInt32BE(dataStart);
            const height = imageData.readUInt32BE(dataStart + 4);
            bitDepth = imageData[dataStart + 8];
            colorType = imageData[dataStart + 9];
            const compressionMethod = imageData[dataStart + 10];
            const filterMethod = imageData[dataStart + 11];
            const interlaceMethod = imageData[dataStart + 12];
            const allowedBitDepths = {
                0: [1, 2, 4, 8, 16],
                2: [8, 16],
                3: [1, 2, 4, 8],
                4: [8, 16],
                6: [8, 16]
            };

            if (
                width === 0 ||
                width > 0x7fffffff ||
                height === 0 ||
                height > 0x7fffffff ||
                !allowedBitDepths[colorType] ||
                !allowedBitDepths[colorType].includes(bitDepth) ||
                compressionMethod !== 0 ||
                filterMethod !== 0 ||
                ![0, 1].includes(interlaceMethod)
            ) {
                return false;
            }
            hasHeader = true;
        } else if (chunkType === 'PLTE') {
            if (
                hasPalette ||
                hasImageData ||
                colorType === 0 ||
                colorType === 4 ||
                chunkLength < 3 ||
                chunkLength > 768 ||
                chunkLength % 3 !== 0 ||
                (colorType === 3 && chunkLength / 3 > 2 ** bitDepth)
            ) {
                return false;
            }
            hasPalette = true;
        } else if (chunkType === 'IDAT') {
            if (
                imageDataEnded ||
                (colorType === 3 && !hasPalette)
            ) {
                return false;
            }
            hasImageData = true;
            imageDataLength += chunkLength;
        } else if (chunkType === 'IEND') {
            return chunkLength === 0 &&
                hasImageData &&
                imageDataLength > 0 &&
                nextOffset === imageData.length;
        } else if (chunkType[0] === chunkType[0].toUpperCase()) {
            return false;
        }

        offset = nextOffset;
    }

    return false;
}

function calculatePngCrc(data, start, end) {
    let crc = 0xffffffff;
    for (let index = start; index < end; index++) {
        crc = (crc >>> 8) ^ pngCrcTable[(crc ^ data[index]) & 0xff];
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function isValidJpegStructure(imageData) {
    if (
        imageData.length < 4 ||
        imageData[0] !== 0xff ||
        imageData[1] !== 0xd8
    ) {
        return false;
    }

    const frameMarkers = new Set([
        0xc0, 0xc1, 0xc2, 0xc3,
        0xc5, 0xc6, 0xc7,
        0xc9, 0xca, 0xcb,
        0xcd, 0xce, 0xcf
    ]);
    let offset = 2;
    let hasFrame = false;
    let scanCount = 0;

    while (offset < imageData.length) {
        if (imageData[offset] !== 0xff) {
            return false;
        }
        while (imageData[offset] === 0xff) {
            offset++;
        }
        if (offset >= imageData.length) {
            return false;
        }

        const marker = imageData[offset++];
        if (marker === 0xd9) {
            return hasFrame && scanCount > 0 && offset === imageData.length;
        }
        if (
            marker === 0x00 ||
            marker === 0xd8 ||
            (marker >= 0xd0 && marker <= 0xd7)
        ) {
            return false;
        }
        if (marker === 0x01) {
            continue;
        }
        if (offset + 2 > imageData.length) {
            return false;
        }

        const segmentLength = imageData.readUInt16BE(offset);
        if (segmentLength < 2 || segmentLength > imageData.length - offset) {
            return false;
        }
        const segmentStart = offset + 2;
        const segmentEnd = offset + segmentLength;

        if (frameMarkers.has(marker)) {
            if (hasFrame || segmentLength < 8) {
                return false;
            }
            const componentCount = imageData[segmentStart + 5];
            if (
                imageData.readUInt16BE(segmentStart + 1) === 0 ||
                imageData.readUInt16BE(segmentStart + 3) === 0 ||
                componentCount === 0 ||
                segmentLength !== 8 + componentCount * 3
            ) {
                return false;
            }
            hasFrame = true;
        }

        if (marker === 0xda) {
            const componentCount = imageData[segmentStart];
            if (
                !hasFrame ||
                segmentLength < 6 ||
                componentCount === 0 ||
                segmentLength !== 6 + componentCount * 2
            ) {
                return false;
            }

            scanCount++;
            offset = segmentEnd;
            let scanDataLength = 0;
            let foundFollowingMarker = false;
            while (offset < imageData.length) {
                if (imageData[offset] !== 0xff) {
                    offset++;
                    scanDataLength++;
                    continue;
                }

                const markerOffset = offset++;
                while (offset < imageData.length && imageData[offset] === 0xff) {
                    offset++;
                }
                if (offset >= imageData.length) {
                    return false;
                }

                const scanMarker = imageData[offset];
                if (scanMarker === 0x00 || (scanMarker >= 0xd0 && scanMarker <= 0xd7)) {
                    offset++;
                    scanDataLength++;
                    continue;
                }

                offset = markerOffset;
                foundFollowingMarker = true;
                break;
            }
            if (!foundFollowingMarker || scanDataLength === 0) {
                return false;
            }
            continue;
        }

        offset = segmentEnd;
    }

    return false;
}

function isValidWebpStructure(imageData) {
    if (
        imageData.length < 20 ||
        imageData.toString('ascii', 0, 4) !== 'RIFF' ||
        imageData.readUInt32LE(4) !== imageData.length - 8 ||
        imageData.toString('ascii', 8, 12) !== 'WEBP'
    ) {
        return false;
    }

    let offset = 12;
    let hasExtendedHeader = false;
    let isAnimated = false;
    let hasAlphaFlag = false;
    let hasAnimationInfo = false;
    let staticFrameCount = 0;
    let staticFrameType;
    let animationFrameCount = 0;
    let animationHasAlphaChunk = false;
    let animationHasLosslessFrame = false;
    let hasAlphaChunk = false;

    while (offset < imageData.length) {
        if (imageData.length - offset < 8) {
            return false;
        }

        const chunkType = imageData.toString('ascii', offset, offset + 4);
        const chunkLength = imageData.readUInt32LE(offset + 4);
        const dataStart = offset + 8;
        const dataEnd = dataStart + chunkLength;
        const nextOffset = dataEnd + (chunkLength % 2);
        if (
            nextOffset > imageData.length ||
            (chunkLength % 2 === 1 && imageData[dataEnd] !== 0)
        ) {
            return false;
        }

        if (chunkType === 'VP8X') {
            if (
                offset !== 12 ||
                hasExtendedHeader ||
                chunkLength !== 10 ||
                (imageData[dataStart] & 0xc1) !== 0 ||
                imageData[dataStart + 1] !== 0 ||
                imageData[dataStart + 2] !== 0 ||
                imageData[dataStart + 3] !== 0
            ) {
                return false;
            }
            hasExtendedHeader = true;
            isAnimated = (imageData[dataStart] & 0x02) !== 0;
            hasAlphaFlag = (imageData[dataStart] & 0x10) !== 0;
        } else if (chunkType === 'VP8 ') {
            if (
                isAnimated ||
                staticFrameCount > 0 ||
                !isValidVp8Frame(imageData.subarray(dataStart, dataEnd))
            ) {
                return false;
            }
            staticFrameCount++;
            staticFrameType = 'VP8 ';
        } else if (chunkType === 'VP8L') {
            const frameInfo = getVp8lFrameInfo(imageData.subarray(dataStart, dataEnd));
            if (
                isAnimated ||
                staticFrameCount > 0 ||
                hasAlphaChunk ||
                frameInfo === null
            ) {
                return false;
            }
            staticFrameCount++;
            staticFrameType = 'VP8L';
        } else if (chunkType === 'ALPH') {
            if (
                !hasExtendedHeader ||
                !hasAlphaFlag ||
                isAnimated ||
                hasAlphaChunk ||
                staticFrameCount > 0 ||
                !isValidAlphaChunk(imageData.subarray(dataStart, dataEnd))
            ) {
                return false;
            }
            hasAlphaChunk = true;
        } else if (chunkType === 'ANIM') {
            if (!hasExtendedHeader || !isAnimated || hasAnimationInfo || chunkLength !== 6) {
                return false;
            }
            hasAnimationInfo = true;
        } else if (chunkType === 'ANMF') {
            const frameInfo = isValidWebpAnimationFrame(imageData, dataStart, chunkLength);
            if (
                !hasExtendedHeader ||
                !isAnimated ||
                !hasAnimationInfo ||
                frameInfo === null
            ) {
                return false;
            }
            animationFrameCount++;
            animationHasAlphaChunk = animationHasAlphaChunk || frameInfo.hasAlphaChunk;
            animationHasLosslessFrame = animationHasLosslessFrame || frameInfo.isLossless;
        } else if (
            !hasExtendedHeader ||
            !['ICCP', 'EXIF', 'XMP '].includes(chunkType) ||
            chunkLength === 0
        ) {
            return false;
        }

        offset = nextOffset;
    }

    if (offset !== imageData.length) {
        return false;
    }
    if (!hasExtendedHeader) {
        return staticFrameCount === 1;
    }
    if (isAnimated) {
        return animationFrameCount > 0 &&
            staticFrameCount === 0 &&
            (!animationHasAlphaChunk || hasAlphaFlag) &&
            (!hasAlphaFlag || animationHasAlphaChunk || animationHasLosslessFrame);
    }
    return staticFrameCount === 1 &&
        (staticFrameType === 'VP8L' || hasAlphaFlag === hasAlphaChunk);
}

function isValidVp8Frame(frameData) {
    if (
        frameData.length < 10 ||
        (frameData[0] & 0x01) !== 0 ||
        frameData[3] !== 0x9d ||
        frameData[4] !== 0x01 ||
        frameData[5] !== 0x2a
    ) {
        return false;
    }

    const frameTag = frameData[0] | (frameData[1] << 8) | (frameData[2] << 16);
    const firstPartitionLength = frameTag >>> 5;
    const width = frameData.readUInt16LE(6) & 0x3fff;
    const height = frameData.readUInt16LE(8) & 0x3fff;
    return firstPartitionLength > 0 &&
        firstPartitionLength <= frameData.length - 10 &&
        width > 0 &&
        height > 0;
}

function getVp8lFrameInfo(frameData) {
    if (frameData.length < 6 || frameData[0] !== 0x2f) {
        return null;
    }

    const dimensions = frameData.readUInt32LE(1);
    const version = (dimensions >>> 29) & 0x07;
    if (version !== 0) {
        return null;
    }

    return { alphaHint: ((dimensions >>> 28) & 0x01) !== 0 };
}

function isValidAlphaChunk(alphaData) {
    if (alphaData.length < 2) {
        return false;
    }

    const flags = alphaData[0];
    const compressionMethod = flags & 0x03;
    const preprocessing = (flags >>> 4) & 0x03;
    return (flags & 0xc0) === 0 &&
        compressionMethod <= 1 &&
        preprocessing <= 1;
}

function isValidWebpAnimationFrame(imageData, dataStart, chunkLength) {
    const dataEnd = dataStart + chunkLength;
    if (
        chunkLength < 24 ||
        (imageData[dataStart + 15] & 0xfc) !== 0
    ) {
        return null;
    }

    let offset = dataStart + 16;
    let frameCount = 0;
    let hasAlpha = false;
    let frameHasAlpha = false;
    let frameIsLossless = false;
    while (offset < dataEnd) {
        if (dataEnd - offset < 8) {
            return null;
        }
        const chunkType = imageData.toString('ascii', offset, offset + 4);
        const chunkLength = imageData.readUInt32LE(offset + 4);
        const frameDataStart = offset + 8;
        const frameDataEnd = frameDataStart + chunkLength;
        const nextOffset = frameDataEnd + (chunkLength % 2);
        if (
            nextOffset > dataEnd ||
            (chunkLength % 2 === 1 && imageData[frameDataEnd] !== 0)
        ) {
            return null;
        }

        if (chunkType === 'ALPH') {
            if (
                hasAlpha ||
                frameCount > 0 ||
                !isValidAlphaChunk(imageData.subarray(frameDataStart, frameDataEnd))
            ) {
                return null;
            }
            hasAlpha = true;
        } else if (chunkType === 'VP8 ') {
            if (frameCount > 0 || !isValidVp8Frame(imageData.subarray(frameDataStart, frameDataEnd))) {
                return null;
            }
            frameCount++;
            frameHasAlpha = hasAlpha;
        } else if (chunkType === 'VP8L') {
            const frameInfo = getVp8lFrameInfo(imageData.subarray(frameDataStart, frameDataEnd));
            if (frameCount > 0 || hasAlpha || frameInfo === null) {
                return null;
            }
            frameCount++;
            frameHasAlpha = false;
            frameIsLossless = true;
        } else {
            return null;
        }
        offset = nextOffset;
    }

    return offset === dataEnd && frameCount === 1
        ? { hasAlphaChunk: frameHasAlpha, isLossless: frameIsLossless }
        : null;
}

module.exports = dataService.parseRequest;