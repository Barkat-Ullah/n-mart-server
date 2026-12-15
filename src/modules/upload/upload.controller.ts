import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  deleteImageFromCloudinary,
  uploadImageBuffer,
  type UploadFolder,
} from '../../utils/cloudinary';
import {
  buildPublicFileUrl,
  resolveResumeFilePath,
  saveResumeBuffer,
} from '../../utils/resumeStorage';
import { sendSuccess } from '../../utils/response';
import { uploadFolderSchema, type DeleteImageInput } from './upload.schema';

function resolveFolder(rawFolder: unknown): UploadFolder {
  const parsed = uploadFolderSchema.safeParse(rawFolder);
  return parsed.success ? parsed.data : 'general';
}

export const uploadController = {
  uploadSingle: asyncHandler(async (req, res) => {
    if (!req.file) {
      throw ApiError.badRequest('Image file is required in the "image" field');
    }

    const folder = resolveFolder(req.query.folder ?? (req.body as { folder?: unknown })?.folder);
    const image = await uploadImageBuffer(req.file.buffer, { folder });

    sendSuccess(res, 201, 'Image uploaded successfully', { image });
  }),

  uploadMultiple: asyncHandler(async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      throw ApiError.badRequest('At least one image file is required in the "images" field');
    }

    const folder = resolveFolder(req.query.folder ?? (req.body as { folder?: unknown })?.folder);
    const images = await Promise.all(
      files.map((file) => uploadImageBuffer(file.buffer, { folder })),
    );

    sendSuccess(res, 201, 'Images uploaded successfully', { images });
  }),

  deleteImage: asyncHandler(async (req, res) => {
    const { publicId } = req.body as DeleteImageInput;
    const deleted = await deleteImageFromCloudinary(publicId);

    if (!deleted) {
      throw ApiError.notFound('Image not found on Cloudinary');
    }

    sendSuccess(res, 200, 'Image deleted successfully', { publicId });
  }),

  uploadResume: asyncHandler(async (req, res) => {
    if (!req.file) {
      throw ApiError.badRequest('Resume file is required in the "resume" field');
    }

    const saved = await saveResumeBuffer(req.file.buffer, req.file.originalname, req.file.mimetype);

    sendSuccess(res, 201, 'Resume uploaded successfully', {
      file: {
        url: buildPublicFileUrl(req, saved.relativeUrl),
        relativeUrl: saved.relativeUrl,
        filename: saved.filename,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        bytes: saved.bytes,
      },
    });
  }),

  serveResume: asyncHandler(async (req, res) => {
    const rawFilename = req.params.filename;
    const filename = Array.isArray(rawFilename) ? rawFilename[0] : rawFilename;
    if (!filename) {
      throw ApiError.notFound('Resume file not found');
    }

    const resolved = await resolveResumeFilePath(filename);
    if (!resolved) {
      throw ApiError.notFound('Resume file not found');
    }

    const asDownload = req.query.download === '1' || req.query.download === 'true';
    res.setHeader('Content-Type', resolved.contentType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader(
      'Content-Disposition',
      `${asDownload ? 'attachment' : 'inline'}; filename="${resolved.filename}"`,
    );
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(resolved.absolutePath);
  }),
};
