import { NavigatorScreenParams } from '@react-navigation/native';

export type PassengerTabParamList = {
  BookRide: undefined;
  CarpoolSearch: undefined;
  RideHistory: undefined;
  SafetyTab: undefined;
  ProfileTab: undefined;
};

export type DriverTabParamList = {
  DriverDashboard: undefined;
  DriverIntercity: undefined;
  OfferRide: undefined;
  Earnings: undefined;
};

export type RootStackParamList = {
  Landing: undefined;
  IntercityPool: undefined;
  Profile: undefined;
  Safety: undefined;
  Login: undefined;
  Register: undefined;
  PassengerTabs: NavigatorScreenParams<PassengerTabParamList> | undefined;
  DriverTabs: NavigatorScreenParams<DriverTabParamList> | undefined;
  AdminDashboard: undefined;
};
