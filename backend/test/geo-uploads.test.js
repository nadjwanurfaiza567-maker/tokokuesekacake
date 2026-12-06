const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { isInsideBangkaBounds } = require('../src/utils/geo');
const { validateImageFile } = require('../src/utils/uploads');

test('accepts points inside the Bangka bounds and rejects points outside them', () => {
  assert.equal(isInsideBangkaBounds({ lat: -3.0118, lng: 106.4572 }), true);
  assert.equal(isInsideBangkaBounds({ lat: -1.45, lng: 105.1 }), true);
  assert.equal(isInsideBangkaBounds({ lat: -1.4499, lng: 106 }), false);
  assert.equal(isInsideBangkaBounds({ lat: -2, lng: 106.9001 }), false);
});

test('validates uploaded image contents against the declared MIME type', async (context) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'seka-cake-image-test-'));
  context.after(() => fs.rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'sample.png');
  await fs.writeFile(filePath, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]));

  await assert.doesNotReject(validateImageFile({ path: filePath, mimetype: 'image/png' }));
  await assert.rejects(
    validateImageFile({ path: filePath, mimetype: 'image/jpeg' }),
    { code: 'INVALID_IMAGE_CONTENT' }
  );
});
