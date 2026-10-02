export interface DiscoveryCriteria {
  query: string | null;
  locations: readonly string[];
  remoteOnly: boolean;
  limit: number;
}
