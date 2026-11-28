export type User = {
  id: string;
  username: string;
  fullName: string;
  roles: UserRoleKey[];
  mustChangePassword?: boolean;
};

export type UserProfile = {
  id: string;
  username: string;
  fullName: string;
  recoveryEmail: string | null;
  profilePhone: string | null;
  profileLocation: string | null;
  aboutMe: string | null;
  hasAvatar: boolean;
  updatedAt: string;
};

export type UserRoleKey = "ADMIN" | "SUPERVISOR" | "POS_USER" | "REPAIRER";

export type Repair = {
  id: string;
  publicRef: string;
  repairNumber: number | null;
  customerId?: string | null;
  productType: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  streetAddress: string | null;
  city: string | null;
  itemName: string | null;
  brand?: string | null;
  model?: string | null;
  problemDescription: string | null;
  intakeAnswers?: RepairIntakeAnswer[] | null;
  status: string;
  outcome: "YES" | "PARTIAL" | "NO" | null;
  material: string | null;
  technicianNotes: string | null;
  updatedAt: string;
  assignedToUserId: string | null;
  assignedToUser?: { id: string; fullName: string; username: string } | null;
  createdDate: string | null;
  completedAt: string | null;
  successful: boolean | null;
  safetyTested: boolean | null;
  notified: boolean | null;
  fixDescription: string | null;
  photos: Array<{
    id: string;
    originalFileName: string;
    caption: string | null;
  }>;
};

export type RepairChangeHistoryEntry = {
  id: string;
  changeType: string;
  changedFields: string[];
  previousData: Record<string, unknown> | null;
  nextData: Record<string, unknown> | null;
  createdAt: string;
  changedBy?: { id: string; fullName: string; username: string } | null;
};

export type Assignee = {
  id: string;
  username: string;
  fullName: string;
};

export type DashboardMetrics = {
  totalRepairs: number;
  completedRepairs: number;
  openRepairs: number;
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
  assigneeBreakdown: Array<{
    assigneeId: string | null;
    assigneeName: string;
    count: number;
  }>;
};

export type RepairsPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type RepairsSort = {
  sortBy: string;
  sortDir: "asc" | "desc";
};

export type RepairerAdmin = {
  id: string;
  username: string;
  fullName: string;
  recoveryEmail: string | null;
  isActive: boolean;
  roles: UserRoleKey[];
};

export type Supplier = {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  _count?: { items: number };
};

export type InventoryItem = {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  unitCost: number | null;
  unitLabel: string;
  supplierId: string | null;
  isActive: boolean;
  notes: string | null;
  supplier?: { id: string; name: string } | null;
};

export type RepairMaterial = {
  id: string;
  repairId: string;
  inventoryItemId: string | null;
  description: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  billedToCustomer: boolean;
  receiptStorageKey: string | null;
  receiptOriginalName: string | null;
  notes: string | null;
  createdAt: string;
  inventoryItem?: { id: string; name: string; sku: string | null; category: string | null } | null;
  addedBy?: { id: string; fullName: string } | null;
};

// ── Feedback ──

export type FeedbackCategory = "BUG" | "FEATURE" | "IMPROVEMENT" | "GENERAL";
export type FeedbackStatus = "OPEN" | "UNDER_REVIEW" | "PLANNED" | "DONE" | "CLOSED";

export type FeedbackItem = {
  id: string;
  title: string;
  body: string;
  category: FeedbackCategory;
  status: FeedbackStatus;
  author: { id: string; fullName: string; username: string };
  voteCount: number;
  commentCount: number;
  hasVoted: boolean;
  comments: FeedbackComment[];
  createdAt: string;
  updatedAt: string;
};

export type FeedbackComment = {
  id: string;
  body: string;
  author: { id: string; fullName: string; username: string };
  createdAt: string;
};

// ── Analytics ──

export type AnalyticsOverview = {
  totalRepairs: number;
  repairsLast30: number;
  repairsLast7: number;
  completedLast30: number;
  avgResolutionHours: number | null;
  research?: {
    runs: number;
    rated: number;
    helpful: number;
    causeRated: number;
    causeConfirmed: number;
    questions: number;
  } | null;
  statusBreakdown: Array<{ status: string; count: number }>;
  outcomeBreakdown: Array<{ outcome: string | null; count: number }>;
  articleTypeBreakdown: Array<{ type: string; count: number }>;
  assigneeWorkload: Array<{
    assigneeId: string | null;
    assigneeName: string;
    activeCount: number;
  }>;
};

export type AnalyticsTrend = {
  day: string;
  created: number;
  completed: number;
};

export type PrinterProfile = {
  id: string;
  name: string;
  connectionType: "SPOOL" | "TCP";
  host: string | null;
  port: number | null;
  charsPerLine: number;
  hasActiveAgent?: boolean;
  canGeneratePairCode?: boolean;
  printerStatus?: "ONLINE" | "OFFLINE" | "UNKNOWN";
  lastSuccessfulPrintAt?: string | null;
};

export type RepairFieldTranslation = {
  text: string;
  sourceLang: "de" | "en" | "other";
  targetLang: "de" | "en";
};

export type RepairTranslations = {
  itemName: RepairFieldTranslation | null;
  problemDescription: RepairFieldTranslation | null;
};

// ---- AI repair research (Research tab) ----
export type RepairResearchLText = { de: string; en: string };
export type RepairResearchLevel = "high" | "medium" | "low";

export type RepairResearchResult = {
  summary: RepairResearchLText;
  device: { brand: string | null; model: string | null; confidence: RepairResearchLevel };
  safetyWarnings: RepairResearchLText[];
  likelyCauses: Array<{
    title: RepairResearchLText;
    explanation: RepairResearchLText;
    likelihood: RepairResearchLevel;
    checks: RepairResearchLText[];
  }>;
  knownIssues: RepairResearchLText[];
  ownExperience?: RepairResearchLText[];
  openingTips: RepairResearchLText[];
  partsAndTools: Array<{ name: RepairResearchLText; partNumber: string | null; note: RepairResearchLText | null }>;
  questionsForCustomer: RepairResearchLText[];
  repairability: { rating: "easy" | "moderate" | "difficult" | "unlikely"; note: RepairResearchLText };
  sources: Array<{ title: string; url: string; note: RepairResearchLText | null }>;
};

export type RepairResearchRun = {
  id: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  trigger: string;
  model: string | null;
  result: RepairResearchResult | null;
  errorMessage: string | null;
  searchCount: number | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  requestedBy: { id: string; fullName: string; username: string } | null;
  feedbackHelpful?: boolean | null;
  feedbackCauseIndex?: number | null;
  feedbackNote?: string | null;
  feedbackAt?: string | null;
  questions?: RepairResearchQuestion[];
  pastRepairs?: Array<{ id: string; ref: string; item: string; outcome: string | null }>;
};

export type RepairResearchQuestion = {
  id: string;
  question: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  answer: { text: RepairResearchLText; sources: Array<{ title: string; url: string }> } | null;
  createdAt: string;
  askedBy: { id: string; fullName: string; username: string } | null;
};

export type RepairResearchFeedback = { helpful: boolean | null; causeIndex: number | null; note: string | null };

export type RepairResearchResponse = {
  enabled: boolean;
  canRun: boolean;
  research: RepairResearchRun | null;
  runCount: number;
  outdated: boolean;
};

// ---- Intake helpers (type-plate photo, follow-up questions) ----
export type RepairIntakeAnswer = { question: RepairResearchLText; answer: string };
export type TypePlateReading = { readable: boolean; brand: string | null; model: string | null; details: string | null };
export type CreateRepairOptions = {
  printLabel?: boolean;
  intakeAnswers?: RepairIntakeAnswer[];
  typePlatePhoto?: File | null;
};
