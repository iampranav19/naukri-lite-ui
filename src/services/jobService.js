import httpClient from "../config/httpClient";
import { API_ENDPOINTS } from "../config/api";

/**
 * Job API (naukri-poc JobController, /naukri/api/jobs)
 *
 *   GET /jobs                       all jobs
 *   GET /jobs?companyId=1&status=ACTIVE   filtered (status: ACTIVE | CLOSED | DRAFT)
 *   GET /jobs/{id}                  single job
 *
 * JobDto carries companyId but not the company's name or logo, so those are
 * looked up from GET /companies when missing.
 */

/** Requirements/benefits arrive as arrays; older backends sent JSON strings. */
const toList = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const toNumber = (value) => {
  const n = parseFloat(value);
  return Number.isNaN(n) ? null : n;
};

/**
 * Map a backend JobDto to the shape the UI components use.
 * @param {Object} job - JobDto from the backend
 * @param {Object} [company] - Company the job belongs to ({ name, logo })
 */
export const transformJob = (job, company) => ({
  id: job.id,
  title: job.title,
  company: job.companyName || company?.name || "Unknown company",
  companyLogo: job.companyLogo || company?.logo || null,
  companyId: job.companyId,
  location: job.location || "",
  workType: job.workType,
  jobType: job.jobType,
  category: job.category,
  experienceLevel: job.experienceLevel,
  salary: {
    min: toNumber(job.salaryMin),
    max: toNumber(job.salaryMax),
    currency: job.salaryCurrency,
    period: job.salaryPeriod,
  },
  description: job.description,
  requirements: toList(job.requirements),
  benefits: toList(job.benefits),
  postedDate: job.postedDate,
  applicationDeadline: job.applicationDeadline,
  applicationsCount: job.applicationsCount || 0,
  featured: job.featured || false,
  urgent: job.urgent || false,
  remote: job.remote || false,
  status: job.status,
});

/** id -> { name, logo } for every company, used to label jobs. */
const fetchCompanyLookup = async () => {
  const response = await httpClient.get(API_ENDPOINTS.COMPANIES);
  return new Map(
    response.data.map((c) => [c.id, { name: c.name, logo: c.logo }])
  );
};

/** Turn backend errors ({ errorMessage, fieldErrors }) into readable Errors. */
const toFriendlyError = (error, fallback) => {
  const data = error.response?.data;
  if (data?.fieldErrors) {
    return new Error(Object.values(data.fieldErrors).join(", "));
  }
  if (data?.errorMessage) return new Error(data.errorMessage);
  if (error.request && !error.response) {
    return new Error("Unable to connect to the server. Please try again later.");
  }
  return new Error(fallback);
};

/**
 * Fetch jobs, optionally filtered.
 * @param {Object} [filters]
 * @param {number} [filters.companyId]
 * @param {"ACTIVE"|"CLOSED"|"DRAFT"} [filters.status]
 * @returns {Promise<Array>} Jobs in UI shape, labelled with company name/logo
 */
export const fetchJobs = async ({ companyId, status } = {}) => {
  try {
    const params = {};
    if (companyId != null) params.companyId = companyId;
    if (status) params.status = status;

    const response = await httpClient.get(API_ENDPOINTS.JOBS, { params });
    const jobs = response.data;

    // Only fetch companies if the backend didn't include company details
    const needsCompanies = jobs.some((j) => !j.companyName || !j.companyLogo);
    const companies = needsCompanies ? await fetchCompanyLookup() : new Map();

    return jobs.map((job) => transformJob(job, companies.get(job.companyId)));
  } catch (error) {
    console.error("[jobService] Error fetching jobs:", error);
    throw toFriendlyError(error, "Failed to load jobs.");
  }
};

/**
 * Fetch a single job by id.
 * @returns {Promise<Object|null>} The job in UI shape, or null if it doesn't exist
 */
export const fetchJobById = async (id) => {
  try {
    const response = await httpClient.get(API_ENDPOINTS.JOB_BY_ID(id));
    const job = response.data;

    let company;
    if (!job.companyName || !job.companyLogo) {
      try {
        const res = await httpClient.get(API_ENDPOINTS.COMPANY_BY_ID(job.companyId));
        company = res.data;
      } catch {
        // Job is still usable without company details
      }
    }
    return transformJob(job, company);
  } catch (error) {
    if (error.response?.status === 404) return null;
    console.error("[jobService] Error fetching job:", error);
    throw toFriendlyError(error, "Failed to load job.");
  }
};
