export type GuestIssueCode = 'required'|'date'|'pastDate'|'email'|'phone'|'documentType'|'occupants';
export type GuestIssueMap = Record<string, GuestIssueCode>;
export function primaryIssues(primary?: object): GuestIssueMap;
export function companionIssues(guest?: object, booking?: object): GuestIssueMap;
