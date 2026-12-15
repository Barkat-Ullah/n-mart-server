import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import {
  jobApplicationParamsSchema,
  jobIdOrSlugParamsSchema,
  jobIdParamsSchema,
  listJobApplicationsQuerySchema,
  listJobsQuerySchema,
  listMyApplicationsQuerySchema,
  listMyPostedQuerySchema,
  type ApplyJobInput,
  type CreateJobInput,
  type UpdateApplicationInput,
  type UpdateJobInput,
} from './job.schema';
import { jobService, type JobActor } from './job.service';

function requireActor(user: { id: string; role: 'admin' | 'user' } | undefined): JobActor {
  if (!user) {
    throw ApiError.unauthorized('Authentication required');
  }
  return { id: user.id, role: user.role };
}

export const jobController = {
  create: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const input = req.body as CreateJobInput;
    const job = await jobService.createJob(input, actor);
    sendSuccess(res, 201, 'Job posting created successfully', { job });
  }),

  listPublic: asyncHandler(async (req, res) => {
    const query = listJobsQuerySchema.parse(req.query);
    const viewer = req.user ? { id: req.user.id, role: req.user.role } : null;
    const { jobs, departments, meta } = await jobService.listPublicJobs(query, viewer);
    sendSuccess(res, 200, 'Jobs retrieved successfully', { jobs, departments }, meta);
  }),

  listMyPosted: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const query = listMyPostedQuerySchema.parse(req.query);
    const { jobs, stats, meta } = await jobService.listManagedJobs(query, actor);
    sendSuccess(res, 200, 'Posted jobs retrieved successfully', { jobs, stats }, meta);
  }),

  listMyApplications: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const query = listMyApplicationsQuerySchema.parse(req.query);
    const { applications, meta } = await jobService.listMyApplications(query, actor);
    sendSuccess(res, 200, 'Your job applications retrieved successfully', { applications }, meta);
  }),

  listSaved: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const jobs = await jobService.listSavedJobs(actor);
    sendSuccess(res, 200, 'Saved jobs retrieved successfully', {
      jobs,
      jobIds: jobs.map((j) => j.id),
    });
  }),

  getByIdOrSlug: asyncHandler(async (req, res) => {
    const { idOrSlug } = jobIdOrSlugParamsSchema.parse(req.params);
    const viewer = req.user ? { id: req.user.id, role: req.user.role } : null;
    const job = await jobService.getJobByIdOrSlug(idOrSlug, viewer);
    sendSuccess(res, 200, 'Job details retrieved successfully', { job });
  }),

  update: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const { id } = jobIdParamsSchema.parse(req.params);
    const input = req.body as UpdateJobInput;
    const job = await jobService.updateJob(id, input, actor);
    sendSuccess(res, 200, 'Job posting updated successfully', { job });
  }),

  remove: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const { id } = jobIdParamsSchema.parse(req.params);
    await jobService.deleteJob(id, actor);
    sendSuccess(res, 200, 'Job posting deleted successfully', { id });
  }),

  toggleSave: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const { id } = jobIdParamsSchema.parse(req.params);
    const result = await jobService.toggleSaveJob(id, actor);
    sendSuccess(
      res,
      200,
      result.saved ? 'Job saved to your bookmarks' : 'Job removed from bookmarks',
      result,
    );
  }),

  apply: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const { id } = jobIdParamsSchema.parse(req.params);
    const input = req.body as ApplyJobInput;
    const application = await jobService.applyToJob(id, input, actor);
    sendSuccess(res, 201, 'Your application has been submitted successfully', { application });
  }),

  listJobApplications: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const { id } = jobIdParamsSchema.parse(req.params);
    const query = listJobApplicationsQuerySchema.parse(req.query);
    const { job, applications, stats, meta } = await jobService.listJobApplications(
      id,
      query,
      actor,
    );
    sendSuccess(
      res,
      200,
      'Job applications retrieved successfully',
      { job, applications, stats },
      meta,
    );
  }),

  updateApplication: asyncHandler(async (req, res) => {
    const actor = requireActor(req.user);
    const { id, applicationId } = jobApplicationParamsSchema.parse(req.params);
    const input = req.body as UpdateApplicationInput;
    const application = await jobService.updateJobApplication(id, applicationId, input, actor);
    sendSuccess(res, 200, 'Application updated successfully', { application });
  }),
};
