export const ONBOARDING_STEPS = [
  "cv",
  "profile",
  "market",
  "roles",
  "autonomy",
  "connect",
  "done",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export type Skill = { name: string; years: number | null };

export type Experience = {
  id: string;
  title: string;
  company: string;
  start: string; // YYYY-MM
  end: string | null; // null = present
  highlights: string[];
};

export type Education = {
  id: string;
  school: string;
  degree: string;
  start: string;
  end: string | null;
};

/** Structured profile (JSON Resume-compatible on the API side; SRS FR-ONB-2). */
export type Profile = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  countryCode: string;
  summary: string;
  links: { label: string; url: string }[];
  skills: Skill[];
  experience: Experience[];
  education: Education[];
  source: "cv" | "manual";
};

export type Country = {
  code: string;
  name: string;
  flag: string;
  currency: string;
  timezone: string;
  sources: number;
};

export type MarketDetection = {
  country: Country;
  city: string;
  confidence: number; // 0..1
  signals: { label: string; value: string }[];
};

export type RemoteRegion =
  "worldwide" | "africa" | "emea" | "europe" | "americas" | "apac";

export type MarketChoice = {
  countryCode: string;
  city: string;
  includeRemote: boolean;
  remoteRegions: RemoteRegion[];
  timezoneOverlapHours: number;
  relocationCountries: string[];
};

export type Seniority = "intern" | "junior" | "mid" | "senior" | "lead";
export type WorkMode = "onsite" | "hybrid" | "remote";
export type OpportunityType =
  | "job"
  | "internship"
  | "graduate_trainee"
  | "fellowship"
  | "freelance"
  | "volunteer";

export type SearchProfileDraft = {
  name: string;
  titles: string[];
  seniority: Seniority[];
  workModes: WorkMode[];
  opportunityTypes: OpportunityType[];
  salaryFloor: number | null;
  salaryCurrency: string;
};

export type AutonomyLevel = "manual" | "review" | "threshold" | "autonomous";

/** How closely a job must match before the agent picks it by itself. */
export type Pick = "any" | "broad" | "balanced" | "close" | "exact";

export type AutonomySettings = {
  level: AutonomyLevel;
  threshold: number; // match score 0–100, used when level = threshold
  /** forms: read them and get the answers ready. submitForms: also fill them in and send them. answerAll: with AI's answers to what the profile doesn't say. */
  channels: { email: boolean; forms: boolean; submitForms?: boolean; answerAll?: boolean };
  dailyCap: number;
  /** Empty until chosen, which is the same as balanced. */
  pick?: Pick | "";
};

export type RoleSuggestions = { titles: string[]; skills: string[] };

/** GET /onboarding: the server keeps progress, so onboarding resumes on any device. */
export type OnboardingState = {
  step: OnboardingStep;
  completed: OnboardingStep[];
  profile: Profile | null;
  market: MarketChoice | null;
  searchProfile: SearchProfileDraft | null;
  autonomy: AutonomySettings | null;
};

export type ManualProfileInput = {
  fullName: string;
  headline: string;
  phone: string;
  city: string;
  skills: string[];
  story: string;
};
