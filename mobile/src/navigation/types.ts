import type { Service } from "../lib/api";

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type ExploreStackParamList = {
  Explore: undefined;
  ServiceDetail: { service: Service };
};

export type CustomerTabParamList = {
  Explore: undefined;
  Bookings: undefined;
  Profile: undefined;
};

export type ProviderTabParamList = {
  Available: undefined;
  MyJobs: undefined;
  Profile: undefined;
};
