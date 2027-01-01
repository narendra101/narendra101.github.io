export interface FakeField {
  key: string;
  label: string;
}

export const FAKE_FIELDS: FakeField[] = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "company", label: "Company" },
  { key: "job", label: "Job title" },
  { key: "city", label: "City" },
  { key: "address", label: "Address" },
];

const FIRST = ["Aarav", "Ada", "Amara", "Anika", "Carlos", "Chloe", "Daniel", "Dev", "Elena", "Farah", "Grace", "Hugo", "Isha", "James", "Kiran", "Leo", "Lina", "Maya", "Meera", "Noah", "Nora", "Omar", "Priya", "Rohan", "Sara", "Theo", "Uma", "Victor", "Wei", "Zara"];
const LAST = ["Ahmed", "Anyam", "Bennett", "Carter", "Chen", "Das", "Diaz", "Evans", "Fischer", "Garcia", "Gupta", "Hughes", "Iyer", "Jain", "Khan", "Kim", "Kumar", "Lopez", "Mehta", "Miller", "Nair", "Novak", "Patel", "Rao", "Reddy", "Reyes", "Shah", "Singh", "Tanaka", "Wilson"];
const COMPANIES = ["Acme Labs", "Brightline", "Cloudpeak", "DataForge", "Echo Works", "Fern Systems", "Gridwise", "Harbor Tech", "Indigo AI", "Juniper Soft", "Kite Analytics", "Lumen Digital", "Maple Cloud", "Northstar", "Orbit Systems"];
const JOBS = ["Data Engineer", "Software Engineer", "Product Designer", "Data Analyst", "Machine Learning Engineer", "DevOps Engineer", "Product Manager", "Frontend Developer", "Backend Developer", "QA Engineer", "Technical Writer", "Solutions Architect", "Cloud Consultant", "Platform Engineer", "Business Analyst"];
const CITIES = ["Bangalore", "Berlin", "Chennai", "Dublin", "Hyderabad", "London", "Melbourne", "Mumbai", "New York", "Paris", "Pune", "Singapore", "Sydney", "Tokyo", "Toronto"];
const STREETS = ["Lake Road", "Mill Street", "Oak Avenue", "Park Lane", "Pine Street", "River Road", "School Street", "Station Road", "Sunset Drive", "Victoria Street", "Maple Avenue", "Church Street", "Hill Road", "Garden Lane"];
const DOMAINS = ["example.com", "mail.example", "test.example.org", "inbox.example.net"];

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function digits(count: number): string {
  let out = "";
  for (let i = 0; i < count; i++) out += Math.floor(Math.random() * 10);
  return out;
}

export function makeRow(fields: string[]): Record<string, string> {
  const first = pick(FIRST);
  const last = pick(LAST);
  const row: Record<string, string> = {};
  for (const key of fields) {
    switch (key) {
      case "name":
        row.name = `${first} ${last}`;
        break;
      case "email":
        row.email = `${first.toLowerCase()}.${last.toLowerCase()}${10 + Math.floor(Math.random() * 90)}@${pick(DOMAINS)}`;
        break;
      case "phone":
        row.phone = `+1 555 ${digits(3)} ${digits(4)}`;
        break;
      case "company":
        row.company = pick(COMPANIES);
        break;
      case "job":
        row.job = pick(JOBS);
        break;
      case "city":
        row.city = pick(CITIES);
        break;
      case "address":
        row.address = `${1 + Math.floor(Math.random() * 980)} ${pick(STREETS)}, ${pick(CITIES)}`;
        break;
    }
  }
  return row;
}

export function makeRows(count: number, fields: string[]): Record<string, string>[] {
  return Array.from({ length: Math.max(0, Math.floor(count)) }, () => makeRow(fields));
}
