const expect = require('chai').expect;

const authPlugin = require('../src/plugins/auth');
const rulesPlugin = require('../src/plugins/rules');
const storagePlugin = require('../src/plugins/storage');
const dataService = require('../src/services/data');
const {
    AuthorizationError,
    CredentialError,
    RequestError
} = require('../src/common/errors');

const ownerId = 'cars-test-owner';
const otherOwnerId = 'cars-test-other-owner';
const accessToken = 'cars-validation-test-token';
const otherAccessToken = 'cars-validation-other-test-token';
const carId = 'cars-validation-test-car';
const partId = 'parts-validation-test-part';
const maxImageSize = 2 * 1024 * 1024;
const validImageDataUrls = {
    'image/png': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAANSURBVBhXY/jPwPAfAAUAAf+mXJtdAAAAAElFTkSuQmCC',
    'image/jpeg': 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDi6KKK+ZP3E//Z',
    'image/webp': 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89'
};
const requiredFields = [
    'brand',
    'model',
    'year',
    'price',
    'category',
    'fuel',
    'transmission',
    'mileage'
];
const textFields = ['brand', 'model', 'category', 'fuel', 'transmission'];

function validCar(overrides = {}) {
    return Object.assign({
        brand: ' Toyota ',
        model: ' Corolla ',
        year: 2022,
        price: 12000.5,
        category: ' Sedan ',
        fuel: ' Petrol ',
        transmission: ' Automatic ',
        mileage: 45000,
        description: ' Reliable car ',
        imageUrl: 'https://example.test/car.png'
    }, overrides);
}

function validPart(overrides = {}) {
    return Object.assign({
        title: ' Front bumper ',
        brand: ' Toyota ',
        category: ' Body parts ',
        compatibleVehicle: ' Corolla 2020-2024 ',
        price: 250,
        condition: 'used',
        description: ' Genuine part ',
        imageUrl: 'https://example.test/part.png'
    }, overrides);
}

function webpChunk(type, data, paddingByte = 0) {
    const header = Buffer.alloc(8);
    header.write(type, 0, 'ascii');
    header.writeUInt32LE(data.length, 4);
    return Buffer.concat([
        header,
        data,
        ...(data.length % 2 === 0 ? [] : [Buffer.from([paddingByte])])
    ]);
}

function webpDataUrl(chunks) {
    const payload = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...chunks]);
    const riffHeader = Buffer.alloc(8);
    riffHeader.write('RIFF', 0, 'ascii');
    riffHeader.writeUInt32LE(payload.length, 4);
    return `data:image/webp;base64,${Buffer.concat([riffHeader, payload]).toString('base64')}`;
}

function extendedWebpDataUrl(features, chunks) {
    const extendedHeader = Buffer.alloc(10);
    extendedHeader[0] = features;
    return webpDataUrl([
        webpChunk('VP8X', extendedHeader),
        ...chunks
    ]);
}

function lossyWebpFrame() {
    const imageData = Buffer.from(validImageDataUrls['image/webp'].split(',')[1], 'base64');
    const frameLength = imageData.readUInt32LE(16);
    return imageData.subarray(20, 20 + frameLength);
}

function losslessWebpFrame(alphaHint = false) {
    const frame = Buffer.alloc(6);
    frame[0] = 0x2f;
    frame.writeUInt32LE(alphaHint ? 0x10000000 : 0, 1);
    return frame;
}

function animatedWebpFrame(chunks) {
    return webpChunk('ANMF', Buffer.concat([Buffer.alloc(16), ...chunks]));
}

function seedCars(id = carId, recordOwnerId = ownerId) {
    return {
        [id]: Object.assign(validCar(), { _ownerId: recordOwnerId })
    };
}

function seedParts(id = partId, recordOwnerId = ownerId) {
    return {
        [id]: Object.assign(validPart(), { _ownerId: recordOwnerId })
    };
}

function seedListing(collection, id, recordOwnerId = ownerId) {
    return {
        cars: collection === 'cars' ? seedCars(id, recordOwnerId) : {},
        parts: collection === 'parts' ? seedParts(id, recordOwnerId) : {}
    };
}

function validListing(collection, overrides = {}) {
    return collection === 'cars' ? validCar(overrides) : validPart(overrides);
}

function operationData(collection, method) {
    if (method === 'PATCH') {
        return collection === 'cars' ? { price: 13000 } : { price: 300 };
    }

    const price = collection === 'cars' ? 13000 : 300;
    return validListing(collection, { price });
}

function expectSyncError(action, ErrorType) {
    let error;
    try {
        action();
    } catch (caught) {
        error = caught;
    }

    expect(error).to.be.instanceOf(ErrorType);
    return error;
}

function createContext(method, { cars = {}, parts = {}, user, token } = {}) {
    const context = { params: {} };
    const request = { method, headers: {} };
    const protectedData = {
        users: {
            [ownerId]: { email: 'cars-owner@example.test' },
            [otherOwnerId]: { email: 'cars-other-owner@example.test' }
        },
        sessions: {
            'cars-test-session': { userId: ownerId, accessToken },
            'cars-other-test-session': {
                userId: otherOwnerId,
                accessToken: otherAccessToken
            }
        }
    };

    storagePlugin({ seedData: { cars, parts }, protectedData })(context, request);
    if (token !== undefined) {
        request.headers['x-authorization'] = token;
        authPlugin({ identity: 'email' })(context, request);
    } else if (user !== undefined) {
        context.user = user;
    }
    rulesPlugin({})(context, request);

    return context;
}

function send(context, method, data, id, collection = 'cars') {
    const tokens = [collection];
    if (id !== undefined) {
        tokens.push(id);
    }

    return dataService(context, {
        method,
        tokens,
        query: {},
        body: data
    });
}

async function expectError(action, ErrorType, status) {
    let error;
    try {
        await action();
    } catch (caught) {
        error = caught;
    }
    expect(error).to.be.instanceOf(ErrorType);
    if (status !== undefined) {
        expect(error.status).to.equal(status);
    }
    return error;
}

describe('Cars data validation', () => {
    describe('POST /data/cars', () => {
        it('accepts valid Cars data, trims text, and assigns the session owner', async () => {
            const context = createContext('POST', { token: accessToken });
            const result = await send(context, 'POST', validCar());

            expect(result.brand).to.equal('Toyota');
            expect(result.model).to.equal('Corolla');
            expect(result.category).to.equal('Sedan');
            expect(result.fuel).to.equal('Petrol');
            expect(result.transmission).to.equal('Automatic');
            expect(result.description).to.equal('Reliable car');
            expect(result._ownerId).to.equal(ownerId);
        });

        it('allows optional description and imageUrl to be omitted', async () => {
            const data = validCar();
            delete data.description;
            delete data.imageUrl;

            const context = createContext('POST', {
                user: { _id: ownerId, email: 'cars-owner@example.test' }
            });
            const result = await send(context, 'POST', data);

            expect(result.description).to.equal('');
            expect(result.imageUrl).to.equal('');
        });

        it('accepts the inclusive year limits and zero mileage', async () => {
            const user = { _id: ownerId, email: 'cars-owner@example.test' };
            const yearLimits = [1886, new Date().getFullYear() + 1];

            for (const year of yearLimits) {
                const context = createContext('POST', { user });
                const result = await send(
                    context,
                    'POST',
                    validCar({ year, mileage: 0 })
                );
                expect(result.year).to.equal(year);
                expect(result.mileage).to.equal(0);
            }
        });

        requiredFields.forEach(field => {
            it(`rejects a missing required field: ${field}`, async () => {
                const data = validCar();
                delete data[field];
                const context = createContext('POST');

                await expectError(() => send(context, 'POST', data), RequestError);
            });
        });

        textFields.forEach(field => {
            it(`rejects a blank ${field}`, async () => {
                const context = createContext('POST');
                await expectError(
                    () => send(context, 'POST', validCar({ [field]: ' \t ' })),
                    RequestError
                );
            });
        });

        [
            ['string year', '2022'],
            ['fractional year', 2022.5],
            ['year before 1886', 1885],
            ['year beyond next year', new Date().getFullYear() + 2]
        ].forEach(([description, year]) => {
            it(`rejects a ${description}`, async () => {
                const context = createContext('POST');
                await expectError(
                    () => send(context, 'POST', validCar({ year })),
                    RequestError
                );
            });
        });

        [
            ['zero', 0],
            ['negative', -1],
            ['string', '12000'],
            ['non-finite', Infinity]
        ].forEach(([description, price]) => {
            it(`rejects a ${description} price`, async () => {
                const context = createContext('POST');
                await expectError(
                    () => send(context, 'POST', validCar({ price })),
                    RequestError
                );
            });
        });

        [
            ['negative', -1],
            ['fractional', 10.5],
            ['string', '45000']
        ].forEach(([description, mileage]) => {
            it(`rejects ${description} mileage`, async () => {
                const context = createContext('POST');
                await expectError(
                    () => send(context, 'POST', validCar({ mileage })),
                    RequestError
                );
            });
        });

        it('rejects a non-string description', async () => {
            const context = createContext('POST');
            await expectError(
                () => send(context, 'POST', validCar({ description: 123 })),
                RequestError
            );
        });

        it('accepts blank, HTTP(S), and valid base64 image URLs', async () => {
            const imageUrls = [
                '',
                'https://example.test/car.png',
                'http://example.test/car.png',
                ...Object.values(validImageDataUrls)
            ];

            for (const imageUrl of imageUrls) {
                const context = createContext('POST', {
                    user: { _id: ownerId, email: 'cars-owner@example.test' }
                });
                const result = await send(
                    context,
                    'POST',
                    validCar({ imageUrl })
                );
                expect(result.imageUrl).to.equal(imageUrl);
            }
        });

        ['image/png', 'image/jpeg', 'image/webp'].forEach(mimeType => {
            it(`rejects non-image bytes labeled as ${mimeType}`, async () => {
                const context = createContext('POST');
                const imageUrl = `data:${mimeType};base64,aGVsbG8=`;

                await expectError(
                    () => send(context, 'POST', validCar({ imageUrl })),
                    RequestError
                );
            });
        });

        it('rejects an image whose declared MIME type does not match its bytes', async () => {
            const context = createContext('POST');
            const imageUrl = validImageDataUrls['image/png']
                .replace('data:image/png;', 'data:image/jpeg;');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects a PNG with a valid IHDR but no IDAT or IEND', async () => {
            const pngBytes = Buffer.from(
                validImageDataUrls['image/png'].split(',')[1],
                'base64'
            );
            const truncatedPng = pngBytes.subarray(0, 33);
            const imageUrl = `data:image/png;base64,${truncatedPng.toString('base64')}`;
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects a PNG with an invalid chunk CRC', async () => {
            const pngBytes = Buffer.from(
                validImageDataUrls['image/png'].split(',')[1],
                'base64'
            );
            pngBytes[29] ^= 0xff;
            const imageUrl = `data:image/png;base64,${pngBytes.toString('base64')}`;
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects a JPEG containing only SOI and EOI markers', async () => {
            const imageUrl = `data:image/jpeg;base64,${Buffer.from([
                0xff, 0xd8, 0xff, 0xd9
            ]).toString('base64')}`;
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        [
            ['empty', 0],
            ['truncated', 10]
        ].forEach(([description, chunkLength]) => {
            it(`rejects a WebP with ${description} VP8 image chunk`, async () => {
                const webpBytes = Buffer.alloc(20);
                webpBytes.write('RIFF', 0, 'ascii');
                webpBytes.writeUInt32LE(12, 4);
                webpBytes.write('WEBP', 8, 'ascii');
                webpBytes.write('VP8 ', 12, 'ascii');
                webpBytes.writeUInt32LE(chunkLength, 16);
                const imageUrl = `data:image/webp;base64,${webpBytes.toString('base64')}`;
                const context = createContext('POST');

                await expectError(
                    () => send(context, 'POST', validCar({ imageUrl })),
                    RequestError
                );
            });
        });

        it('rejects a top-level WebP chunk with non-zero padding', async () => {
            const imageUrl = extendedWebpDataUrl(0x10, [
                webpChunk('ALPH', Buffer.from([0, 0, 0]), 0xff),
                webpChunk('VP8 ', lossyWebpFrame())
            ]);
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects an ANMF subchunk with non-zero padding', async () => {
            const imageUrl = extendedWebpDataUrl(0x12, [
                webpChunk('ANIM', Buffer.alloc(6)),
                animatedWebpFrame([
                    webpChunk('ALPH', Buffer.from([0, 0, 0]), 0xff),
                    webpChunk('VP8 ', lossyWebpFrame())
                ])
            ]);
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('accepts an extended lossy WebP with the alpha flag and ALPH chunk', async () => {
            const imageUrl = extendedWebpDataUrl(0x10, [
                webpChunk('ALPH', Buffer.from([0, 0])),
                webpChunk('VP8 ', lossyWebpFrame())
            ]);
            const context = createContext('POST', { token: accessToken });

            const result = await send(context, 'POST', validCar({ imageUrl }));
            expect(result.imageUrl).to.equal(imageUrl);
        });

        it('accepts an extended lossless WebP with the alpha feature flag', async () => {
            const imageUrl = extendedWebpDataUrl(0x10, [
                webpChunk('VP8L', losslessWebpFrame(true))
            ]);
            const context = createContext('POST', { token: accessToken });

            const result = await send(context, 'POST', validCar({ imageUrl }));
            expect(result.imageUrl).to.equal(imageUrl);
        });

        it('rejects an ALPH chunk when the VP8X alpha flag is unset', async () => {
            const imageUrl = extendedWebpDataUrl(0, [
                webpChunk('ALPH', Buffer.from([0, 0])),
                webpChunk('VP8 ', lossyWebpFrame())
            ]);
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects a VP8X alpha flag without ALPH for a lossy VP8 frame', async () => {
            const imageUrl = extendedWebpDataUrl(0x10, [
                webpChunk('VP8 ', lossyWebpFrame())
            ]);
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects an ALPH chunk paired with a VP8L frame', async () => {
            const imageUrl = extendedWebpDataUrl(0x10, [
                webpChunk('ALPH', Buffer.from([0, 0])),
                webpChunk('VP8L', losslessWebpFrame(true))
            ]);
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('accepts animation alpha when a lossy frame has an ALPH chunk', async () => {
            const imageUrl = extendedWebpDataUrl(0x12, [
                webpChunk('ANIM', Buffer.alloc(6)),
                animatedWebpFrame([
                    webpChunk('ALPH', Buffer.from([0, 0])),
                    webpChunk('VP8 ', lossyWebpFrame())
                ])
            ]);
            const context = createContext('POST', { token: accessToken });

            const result = await send(context, 'POST', validCar({ imageUrl }));
            expect(result.imageUrl).to.equal(imageUrl);
        });

        it('rejects animation ALPH data when the VP8X alpha flag is unset', async () => {
            const imageUrl = extendedWebpDataUrl(0x02, [
                webpChunk('ANIM', Buffer.alloc(6)),
                animatedWebpFrame([
                    webpChunk('ALPH', Buffer.from([0, 0])),
                    webpChunk('VP8 ', lossyWebpFrame())
                ])
            ]);
            const context = createContext('POST', { token: accessToken });

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects Base64 missing padding required by the frontend', async () => {
            const context = createContext('POST');
            const imageUrl = 'data:image/png;base64,aGVsbG8';

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        [
            ['unsupported protocol', 'ftp://example.test/car.png'],
            ['malformed data URL', 'data:image/png;base64,not base64']
        ].forEach(([description, imageUrl]) => {
            it(`rejects an image URL with ${description}`, async () => {
                const context = createContext('POST');
                await expectError(
                    () => send(context, 'POST', validCar({ imageUrl })),
                    RequestError
                );
            });
        });

        it('rejects a base64 image larger than 2 MiB', async () => {
            const imageUrl = `data:image/png;base64,${Buffer.alloc(maxImageSize + 1).toString('base64')}`;
            const context = createContext('POST');

            await expectError(
                () => send(context, 'POST', validCar({ imageUrl })),
                RequestError
            );
        });

        it('rejects unknown fields', async () => {
            const context = createContext('POST');
            await expectError(
                () => send(context, 'POST', validCar({ unexpected: true })),
                RequestError
            );
        });

        it('rejects a client-supplied _ownerId', async () => {
            const context = createContext('POST', { token: otherAccessToken });
            await expectError(
                () => send(context, 'POST', validCar({ _ownerId: ownerId })),
                RequestError,
                400
            );

            expect(context.storage.get('cars')).to.have.length(0);
        });

        it('denies Cars creation without an authenticated user', async () => {
            const context = createContext('POST');
            await expectError(
                () => send(context, 'POST', validCar()),
                AuthorizationError,
                401
            );
            expect(context.storage.get('cars')).to.have.length(0);
        });

        it('rejects an invalid session token before protected data operations', () => {
            const error = expectSyncError(
                () => createContext('POST', { token: 'invalid-token' }),
                CredentialError
            );

            expect(error.status).to.equal(403);
        });
    });

    describe('Cars image data URLs through the data service', () => {
        [
            ['POST', undefined],
            ['PUT', carId],
            ['PATCH', carId]
        ].forEach(([method, id]) => {
            it(`accepts a valid image data URL for ${method}`, async () => {
                const context = createContext(method, {
                    cars: method === 'POST' ? {} : seedCars(),
                    token: accessToken
                });
                const data = method === 'PATCH'
                    ? { imageUrl: validImageDataUrls['image/png'] }
                    : validCar({ imageUrl: validImageDataUrls['image/png'] });

                const result = await send(context, method, data, id);

                expect(result.imageUrl).to.equal(validImageDataUrls['image/png']);
                expect(result._ownerId).to.equal(ownerId);
            });

            it(`rejects an invalid image data URL for ${method}`, async () => {
                const context = createContext(method, {
                    cars: method === 'POST' ? {} : seedCars(),
                    token: accessToken
                });
                const invalidImageUrl = 'data:image/png;base64,aGVsbG8=';
                const data = method === 'PATCH'
                    ? { imageUrl: invalidImageUrl }
                    : validCar({ imageUrl: invalidImageUrl });

                await expectError(
                    () => send(context, method, data, id),
                    RequestError
                );

                if (method === 'POST') {
                    expect(context.storage.get('cars')).to.have.length(0);
                } else {
                    expect(context.storage.get('cars', carId).imageUrl)
                        .to.equal('https://example.test/car.png');
                }
            });
        });
    });

    describe('PUT /data/cars/:id', () => {
        it('validates the full replacement and preserves the existing owner', async () => {
            const context = createContext('PUT', {
                cars: seedCars(),
                token: accessToken
            });
            const result = await send(context, 'PUT', validCar({ price: 15000 }), carId);

            expect(result.price).to.equal(15000);
            expect(result._ownerId).to.equal(ownerId);
        });

        it('rejects invalid replacement data without changing the existing car', async () => {
            const context = createContext('PUT', {
                cars: seedCars(),
                user: { _id: ownerId, email: 'cars-owner@example.test' }
            });

            await expectError(
                () => send(context, 'PUT', validCar({ mileage: -1 }), carId),
                RequestError
            );

            expect(context.storage.get('cars', carId).mileage).to.equal(45000);
        });

        it('rejects partial replacement data', async () => {
            const data = validCar();
            delete data.brand;
            const context = createContext('PUT', {
                cars: seedCars(),
                user: { _id: ownerId, email: 'cars-owner@example.test' }
            });

            await expectError(
                () => send(context, 'PUT', data, carId),
                RequestError
            );
        });
    });

    describe('PATCH /data/cars/:id', () => {
        it('validates supplied fields while allowing a valid partial update', async () => {
            const context = createContext('PATCH', {
                cars: seedCars(),
                token: accessToken
            });
            const result = await send(context, 'PATCH', { price: 14000 }, carId);

            expect(result.price).to.equal(14000);
            expect(result._ownerId).to.equal(ownerId);
        });

        it('rejects invalid fields in a partial update', async () => {
            const context = createContext('PATCH', {
                cars: seedCars(),
                user: { _id: ownerId, email: 'cars-owner@example.test' }
            });

            await expectError(
                () => send(context, 'PATCH', { mileage: 1.5 }, carId),
                RequestError
            );
        });
    });

    describe('Parts ownership security', () => {
        it('assigns the authenticated creator as the Parts owner', async () => {
            const context = createContext('POST', { token: accessToken });
            const result = await send(
                context,
                'POST',
                validPart(),
                undefined,
                'parts'
            );

            expect(result._ownerId).to.equal(ownerId);
            expect(context.storage.get('parts')).to.have.length(1);
        });

        it('rejects a client-supplied Parts _ownerId', async () => {
            const context = createContext('POST', { token: otherAccessToken });
            await expectError(
                () => send(
                    context,
                    'POST',
                    validPart({ _ownerId: ownerId }),
                    undefined,
                    'parts'
                ),
                RequestError,
                400
            );

            expect(context.storage.get('parts')).to.have.length(0);
        });

        ['PUT', 'PATCH'].forEach(method => {
            it(`allows the owner to use ${method} on their Parts listing`, async () => {
                const id = `parts-owner-${method.toLowerCase()}-test`;
                const context = createContext(method, {
                    ...seedListing('parts', id),
                    token: accessToken
                });
                const result = await send(
                    context,
                    method,
                    operationData('parts', method),
                    id,
                    'parts'
                );

                expect(result.price).to.equal(300);
                expect(result._ownerId).to.equal(ownerId);
            });
        });

        it('denies a guest from creating a Parts listing', async () => {
            const context = createContext('POST');
            await expectError(
                () => send(context, 'POST', validPart(), undefined, 'parts'),
                AuthorizationError,
                401
            );

            expect(context.storage.get('parts')).to.have.length(0);
        });
    });

    describe('Cross-owner listing access', () => {
        ['cars', 'parts'].forEach(collection => {
            ['PUT', 'PATCH'].forEach(method => {
                it(`denies another user using ${method} on a ${collection} listing`, async () => {
                    const id = `other-user-${collection}-${method.toLowerCase()}-test`;
                    const context = createContext(method, {
                        ...seedListing(collection, id),
                        token: otherAccessToken
                    });
                    const originalListing = {
                        ...context.storage.get(collection, id)
                    };

                    await expectError(
                        () => send(
                            context,
                            method,
                            operationData(collection, method),
                            id,
                            collection
                        ),
                        CredentialError,
                        403
                    );

                    expect(context.storage.get(collection, id))
                        .to.deep.equal(originalListing);
                });
            });

            it(`allows the owner to delete their ${collection} listing`, async () => {
                const id = `owner-delete-${collection}-test`;
                const context = createContext('DELETE', {
                    ...seedListing(collection, id),
                    token: accessToken
                });
                const result = await send(
                    context,
                    'DELETE',
                    undefined,
                    id,
                    collection
                );

                expect(result).to.have.property('_deletedOn').that.is.a('number');
                expect(context.storage.get(collection)).to.have.length(0);
            });

            it(`denies another user from deleting a ${collection} listing`, async () => {
                const id = `other-user-delete-${collection}-test`;
                const context = createContext('DELETE', {
                    ...seedListing(collection, id),
                    token: otherAccessToken
                });
                const originalListing = {
                    ...context.storage.get(collection, id)
                };

                await expectError(
                    () => send(context, 'DELETE', undefined, id, collection),
                    CredentialError,
                    403
                );

                expect(context.storage.get(collection, id))
                    .to.deep.equal(originalListing);
            });
        });
    });

    describe('Unauthenticated listing writes', () => {
        ['cars', 'parts'].forEach(collection => {
            ['PUT', 'PATCH', 'DELETE'].forEach(method => {
                it(`denies a guest using ${method} on an existing ${collection} listing`, async () => {
                    const id = `guest-${collection}-${method.toLowerCase()}-test`;
                    const context = createContext(method, seedListing(collection, id));
                    const originalListing = {
                        ...context.storage.get(collection, id)
                    };

                    await expectError(
                        () => send(
                            context,
                            method,
                            method === 'DELETE'
                                ? undefined
                                : operationData(collection, method),
                            id,
                            collection
                        ),
                        AuthorizationError,
                        401
                    );

                    expect(context.storage.get(collection, id))
                        .to.deep.equal(originalListing);
                });
            });
        });
    });
});
