export type ReasonCode =
  | "CUSTOMER_NOT_REACHABLE"
  | "ADDRESS_ISSUE"
  | "FUTURE_DELIVERY_REQUESTED"
  | "CUSTOMER_REFUSED"
  | "COD_NOT_READY"
  | string;

export type Slot = "morning" | "afternoon" | "evening";

export type Language = "en" | "hi" | "hinglish" | "ta";

export type ConversationStatus =
  | "open"
  | "awaiting_confirm"
  | "resolved"
  | "handed_to_ops"
  | "opted_out"
  | "closed"
  | "human_takeover";

export type AgentAction =
  | "reattempt"
  | "address_update"
  | "prepaid"
  | "rto"
  | "opt_out"
  | "close_politely"
  | "redirect"
  | "no_promise"
  | "no_reply"
  | "none";

export type TmsNdr = {
  ndr_id: string;
  awb: string;
  brand: string;
  reason_code: ReasonCode;
  courier_remark?: string;
  attempt_no?: number;
  attempted_at?: string;
  payment_mode?: string;
  cod_amount?: number;
  customer: {
    name?: string;
    phone?: string;
    preferred_language?: string | null;
  };
  address: {
    line1?: string;
    city?: string;
    pincode?: string;
  };
  items?: { sku?: string; name?: string; qty?: number }[];
};

export type ChatMessage = {
  id: string;
  role: "agent" | "customer" | "ops";
  text: string;
  at: string;
};

export type TimelineEvent = {
  at: string;
  type: string;
  detail: string;
  tms?: boolean;
};

export type PendingOutcome = {
  action: AgentAction;
  date?: string;
  slot?: Slot;
  day_offset?: number;
  line1?: string;
  landmark?: string;
  city?: string;
  pincode?: string;
  reason?: string;
};

export type Conversation = {
  id: string;
  awb: string;
  tmsApiKey: string;
  ndr: TmsNdr;
  language: Language;
  status: ConversationStatus;
  messages: ChatMessage[];
  timeline: TimelineEvent[];
  pending?: PendingOutcome | null;
  reminderSent: boolean;
  lastCustomerAt?: string;
  openedAt: string;
  resolvedAt?: string;
  rescued?: boolean;
  outcome?: AgentAction;
  humanTakeover: boolean;
  writeKeys: Record<string, string>;
};

export type Metrics = {
  contacted: number;
  resolved: number;
  rescued: number;
  rescuedPct: number;
  medianMinutesToResolve: number | null;
  costInr: number;
  costPerRescueInr: number | null;
  financeBarInr: number;
};
