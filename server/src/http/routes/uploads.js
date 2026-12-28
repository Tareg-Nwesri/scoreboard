// Image uploads: PNG, JPEG or WebP by content, at most 2 MB, re-encoded by sharp with a random name.
// /logo makes a 256x256 PNG; /image (sponsors, feature cards) keeps the shape, up to 1600x900, as WebP. Nothing here runs inside a match lock.
import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { AppError } from '../errors.js';
import { requireRole } from '../auth.js';
import { config } from '../../config.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

async function saveImage(req, res, ext, shape) {
  if (!req.file) throw new AppError('UPLOAD_INVALID');
  let meta;
  try {
    meta = await sharp(req.file.buffer).metadata();
  } catch {
    throw new AppError('UPLOAD_INVALID');
  }
  if (!['png', 'jpeg', 'webp'].includes(meta.format)) throw new AppError('UPLOAD_INVALID');
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
  await shape(sharp(req.file.buffer).rotate()).toFile(path.join(config.UPLOAD_DIR, name));
  res.status(201).json({ path: name, url: `/uploads/${name}` });
}

router.post('/logo', requireRole('admin'), upload.single('file'), (req, res) =>
  saveImage(req, res, 'png', (img) => img.resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png()));
router.post('/image', requireRole('admin'), upload.single('file'), (req, res) =>
  saveImage(req, res, 'webp', (img) => img.resize(1600, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 })));

export default router;
