import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/auth.middleware';
import {
  optionalCloudImageUpload,
  optionalResumeFileUpload,
} from '../../middlewares/upload.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { jobController } from './job.controller';
import {
  applyJobSchema,
  createJobSchema,
  jobIdOrSlugSchema,
  jobIdSchema,
  listJobApplicationsSchema,
  listJobsSchema,
  listMyApplicationsSchema,
  listMyPostedSchema,
  updateApplicationSchema,
  updateJobSchema,
} from './job.schema';

const jobRouter = Router();

// Public job board list (with optional viewer auth for hasApplied / isSaved)
jobRouter.get('/', optionalAuth, validate(listJobsSchema), jobController.listPublic);

// Authenticated user / admin personal job routes (declared BEFORE /:idOrSlug)
jobRouter.get('/my-posted', requireAuth, validate(listMyPostedSchema), jobController.listMyPosted);
jobRouter.get(
  '/my-applications',
  requireAuth,
  validate(listMyApplicationsSchema),
  jobController.listMyApplications,
);
jobRouter.get('/saved', requireAuth, jobController.listSaved);

// Create a new job (both User and Admin)
jobRouter.post(
  '/',
  requireAuth,
  optionalCloudImageUpload('companyLogo', 'companies'),
  validate(createJobSchema),
  jobController.create,
);

// Job details by UUID or slug
jobRouter.get('/:idOrSlug', optionalAuth, validate(jobIdOrSlugSchema), jobController.getByIdOrSlug);

// Update / Delete job (Job creator or Admin)
jobRouter.patch(
  '/:id',
  requireAuth,
  optionalCloudImageUpload('companyLogo', 'companies'),
  validate(updateJobSchema),
  jobController.update,
);
jobRouter.delete('/:id', requireAuth, validate(jobIdSchema), jobController.remove);

// Save / Bookmark toggle (Authenticated)
jobRouter.post('/:id/save', requireAuth, validate(jobIdSchema), jobController.toggleSave);

// Apply to a job (Login mandatory; supports JSON resumeUrl or multipart resume file upload)
jobRouter.post(
  '/:id/apply',
  requireAuth,
  optionalResumeFileUpload('resume'),
  validate(applyJobSchema),
  jobController.apply,
);

// View and manage applicants for a job (Job creator or Admin)
jobRouter.get(
  '/:id/applications',
  requireAuth,
  validate(listJobApplicationsSchema),
  jobController.listJobApplications,
);
jobRouter.patch(
  '/:id/applications/:applicationId',
  requireAuth,
  validate(updateApplicationSchema),
  jobController.updateApplication,
);

export { jobRouter };
