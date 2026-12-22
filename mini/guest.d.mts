export type GuestIssueCode = 'required'|'date'|'pastDate'|'email'|'phone'|'documentType'|'occupants'|'composition';
export type GuestIssueMap = Record<string, GuestIssueCode>;
export function primaryIssues(primary?: object): GuestIssueMap;
export function companionIssues(guest?: object, booking?: object): GuestIssueMap;
export function groupIssues(guest?: object): GuestIssueMap;
export function marriagePolicy(guest?: object): 'required_demo'|'optional_demo'|'not_requested'|'undetermined';
export function groupSummary(guest?: object): {composition:string;certificatePolicy:string;certificateReceived:boolean};
