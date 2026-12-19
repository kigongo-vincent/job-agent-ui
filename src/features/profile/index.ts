// Public API of the profile feature (data layer + the pieces other features reuse). Route components live in ./pages.ts (lazy-loaded).
export {
  DOC_KINDS,
  type DocKind,
  type DocumentFile,
  type DocumentPatch,
  type DocumentsOverview,
  type Preferences,
} from "./api/types";
export { profileKeys } from "./api/keys";
export {
  profileQuery,
  documentsQuery,
  preferencesQuery,
  useDocuments,
  useProfile,
  useReadCv,
  useUploadDocument,
} from "./api/queries";
export { DOC_META, ACCEPT, checkFile, formatBytes } from "./model/docs";
export { ImproveButton } from "./components/improve-button";
export { UploadButton } from "./components/upload-button";
export { pickFromDrive } from "./lib/drive-picker";
export { newEducation, newExperience, period, upsert } from "./model/history";
export { EducationModal, ExperienceModal } from "./components/history-modals";
