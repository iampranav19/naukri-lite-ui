import httpClient from "../config/httpClient";
import { API_ENDPOINTS } from "../config/api";
import { transformJob } from "./jobService";

/**
 * Normalize company locations.
 * The naukri-poc backend (CompanyDto) returns locations as a JSON array;
 * a comma-separated string is still accepted for older backends.
 */
const toLocationList = (locations) => {
  if (Array.isArray(locations)) return locations;
  if (typeof locations === "string") {
    return locations
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return [];
};

/**
 * Fetch all companies from the backend
 * Uses default API version (1.0) via Accept header in httpClient interceptor
 * Accept: application/vnd.saharawat+json;v=1.0
 */
export const fetchCompanies = async () => {
  try {
    const response = await httpClient.get(API_ENDPOINTS.COMPANIES);
    const data = response.data;

    // Transform the backend data to match frontend structure
    return data.map((company) => ({
      id: company.id,
      name: company.name,
      logo: company.logo,
      industry: company.industry,
      size: company.size,
      rating: company.rating,
      locations: toLocationList(company.locations),
      founded: company.founded,
      description: company.description,
      employees: company.employees,
      website: company.website,
      jobs: company.jobs
        ? company.jobs.map((job) => transformJob(job, company))
        : [],
    }));
  } catch (error) {
    console.error("Error fetching companies:", error);
    throw error;
  }
};

/**
 * Fetch a single company by ID
 * Uses default API version (1.0) via Accept header in httpClient interceptor
 * Accept: application/vnd.saharawat+json;v=1.0
 */
export const fetchCompanyById = async (id) => {
  try {
    const response = await httpClient.get(API_ENDPOINTS.COMPANY_BY_ID(id));
    const company = response.data;

    // Transform the backend data to match frontend structure
    return {
      id: company.id,
      name: company.name,
      logo: company.logo,
      industry: company.industry,
      size: company.size,
      rating: company.rating,
      locations: toLocationList(company.locations),
      founded: company.founded,
      description: company.description,
      employees: company.employees,
      website: company.website,
    };
  } catch (error) {
    console.error("Error fetching company:", error);
    throw error;
  }
};

/**
 * Fetch a company by name (for detail pages that use company name in URL)
 */
export const fetchCompanyByName = async (name) => {
  try {
    const companies = await fetchCompanies();
    const company = companies.find(
      (c) =>
        c.name.toLowerCase().replace(/[^a-z0-9]/g, "") ===
        name.toLowerCase().replace(/[^a-z0-9]/g, "")
    );
    return company || null;
  } catch (error) {
    console.error("Error fetching company by name:", error);
    throw error;
  }
};
