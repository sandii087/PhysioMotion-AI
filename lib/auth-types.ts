export type SessionUser = {
  id: string;
  email: string | null;
  displayName: string | null;
  educationStage: string | null;
  preferredLanguage: "en" | "hi";
  role: string | null;
};
