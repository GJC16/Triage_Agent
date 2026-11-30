export type Slot = {
  slot_id: string;
  doctor_id: string;
  doctor_name: string;
  date: string;
  start_time: string;
  end_time: string;
};

export type TriageResponse = {
  status: "need_more_info" | "triage_complete" | "emergency";
  message: string;
  urgency: string;
  specialty: string;
  age: string;
  symptoms_summary: string;
  red_flags?: string[];
  guidance?: string[];
  slots?: Slot[]; // missing on non-complete responses
};

export type BookingResponse = {
  status: "booked";
  appointment_id: string;
  doctor_name: string;
  date: string;
  start_time: string;
  end_time: string;
  meet_link: string;
};