const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const { HttpError } = require('./errors');

const uploadRoot = path.resolve(__dirname, '..', '..', 'uploads');
const uploadFolders = {
  products: path.join(uploadRoot, 'products'),
  payments: path.join(uploadRoot, 'payments')
};

for (const folder of Object.values(uploadFolders)) {
  fs.mkdirSync(folder, { recursive: true });
}

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function createImageUploader(kind) {
  const destination = uploadFolders[kind];
  if (!destination) throw new Error(`Unknown upload destination: ${kind}`);

  return multer({
    storage: multer.diskStorage({
      destination,
      filename(req, file, callback) {
        const extension = file.mimetype === 'image/jpeg' ? '.jpg'
          : file.mimetype === 'image/png' ? '.png'
            : '.webp';
        callback(null, `${crypto.randomUUID()}${extension}`);
      }
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, parts: 12 },
    fileFilter(req, file, callback) {
      if (!allowedTypes.has(file.mimetype)) {
        return callback(new HttpError(400, 'File harus berupa gambar JPG, PNG, atau WEBP.', 'INVALID_IMAGE_TYPE'));
      }
      return callback(null, true);
    }
  });
}

function imagePublicPath(kind, file) {
  return `/uploads/${kind}/${file.filename}`;
}

async function validateImageFile(file) {
  if (!file) return;
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    const isJpeg = bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isPng = bytesRead >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isWebp = bytesRead >= 12 && header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP';
    const matchesMime = (file.mimetype === 'image/jpeg' && isJpeg)
      || (file.mimetype === 'image/png' && isPng)
      || (file.mimetype === 'image/webp' && isWebp);
    if (!matchesMime) {
      throw new HttpError(400, 'Isi file tidak sesuai dengan format gambar JPG, PNG, atau WEBP.', 'INVALID_IMAGE_CONTENT');
    }
  } finally {
    await handle.close();
  }
}

async function removeUpload(filePath) {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function removeStoredUpload(publicPath, kind) {
  if (typeof publicPath !== 'string' || !publicPath.startsWith(`/uploads/${kind}/`)) return;
  const filename = path.basename(publicPath);
  if (filename !== publicPath.slice(`/uploads/${kind}/`.length)) return;
  await removeUpload(path.join(uploadFolders[kind], filename));
}

function uploadFoldersForStatic() {
  return { ...uploadFolders, root: uploadRoot };
}

module.exports = {
  createImageUploader,
  imagePublicPath,
  removeStoredUpload,
  removeUpload,
  uploadFoldersForStatic,
  validateImageFile
};
