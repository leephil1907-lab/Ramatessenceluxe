const sharp = require('sharp');
const { HttpError, text } = require('./util');

const MAX_INPUT_BYTES = 4.5 * 1024 * 1024;

async function processAndStoreImage(db, { dataBase64, fileName = 'image', kind = 'product', orderId = null }) {
  const rawStr = String(dataBase64 || '').replace(/^data:[a-zA-Z0-9/+.-]+;base64,/, '').trim();
  if (!rawStr || rawStr.length < 40) {
    throw new HttpError(400, 'Please choose an image file to upload.');
  }
  if (rawStr.length > 7_500_000) {
    throw new HttpError(400, 'Please upload an image smaller than 4.5 MB.');
  }
  const buffer = Buffer.from(rawStr, 'base64');
  if (buffer.length > MAX_INPUT_BYTES) {
    throw new HttpError(400, 'Please upload an image smaller than 4.5 MB.');
  }

  const maxSide = kind === 'receipt' ? 1800 : 1400;
  let out;
  try {
    out = await sharp(buffer, { limitInputPixels: 40_000_000, failOn: 'error' })
      .rotate()
      .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: kind === 'receipt' ? 80 : 84 })
      .toBuffer({ resolveWithObject: true });
  } catch (err) {
    void err;
    throw new HttpError(400, 'That file could not be read as an image. Please upload a real JPG, PNG, or WebP photo.');
  }

  const safeName = text(fileName || 'image', 120).replace(/\.[^.]+$/, '') + '.webp';
  const idRes = await db.query(
    `INSERT INTO media_assets(filename, mime_type, width, height, byte_size, data, kind, order_id)
     VALUES ($1, 'image/webp', $2, $3, $4, $5, $6, $7) RETURNING id`,
    [safeName, out.info.width, out.info.height, out.info.size, out.data, kind, orderId]
  );
  const id = idRes.rows[0].id;
  return { id, url: `/media/${id}`, width: out.info.width, height: out.info.height, byteSize: out.info.size };
}

module.exports = { processAndStoreImage };
