import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Car,
  Clock,
  DollarSign,
  Home,
  PlusCircle,
  Shield,
  User,
  Users,
  Zap,
} from 'lucide-react-native';

import { DriverTabParamList, PassengerTabParamList, RootStackParamList } from './types';
import { BottomFooterBar, FooterTabKey } from '../components/common/BottomFooterBar';
import { LandingScreen } from '../screens/public/LandingScreen';
import { ProfileScreen } from '../screens/public/ProfileScreen';
import { SafetyScreen } from '../screens/public/SafetyScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { BookRideScreen } from '../screens/passenger/BookRideScreen';
import { CarpoolSearchScreen } from '../screens/passenger/CarpoolSearchScreen';
import { RideHistoryScreen } from '../screens/passenger/RideHistoryScreen';
import { DriverDashboardScreen } from '../screens/driver/DriverDashboardScreen';
import { DriverIntercityScreen } from '../screens/driver/DriverIntercityScreen';
import { OfferRideScreen } from '../screens/driver/OfferRideScreen';
import { EarningsScreen } from '../screens/driver/EarningsScreen';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { useTranslation } from '../i18n/translations';
import { useAuthStore } from '../stores/useAuthStore';
import { COLORS } from '../theme/tokens';

const Stack = createNativeStackNavigator<RootStackParamList>();
const PassengerTab = createBottomTabNavigator<PassengerTabParamList>();
const DriverTab = createBottomTabNavigator<DriverTabParamList>();

const PASSENGER_ROUTE_TO_FOOTER: Record<string, FooterTabKey> = {
  BookRide: 'city',
  CarpoolSearch: 'intercity',
  SafetyTab: 'safety',
  ProfileTab: 'profile',
  RideHistory: 'profile',
};

const FOOTER_TO_PASSENGER_ROUTE: Record<FooterTabKey, keyof PassengerTabParamList> = {
  city: 'BookRide',
  intercity: 'CarpoolSearch',
  safety: 'SafetyTab',
  profile: 'ProfileTab',
};

const PassengerTabFooter: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const currentRoute = state.routes[state.index]?.name ?? 'BookRide';
  const activeTab = PASSENGER_ROUTE_TO_FOOTER[currentRoute] ?? 'city';

  return (
    <BottomFooterBar
      activeTab={activeTab}
      onSelectTab={(key) => {
        navigation.navigate(FOOTER_TO_PASSENGER_ROUTE[key]);
      }}
    />
  );
};

const PassengerTabs: React.FC = () => {
  const { t } = useTranslation();

  return (
    <PassengerTab.Navigator
      tabBar={(props) => <PassengerTabFooter {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <PassengerTab.Screen
        name="BookRide"
        component={BookRideScreen}
        options={{
          title: t.tabCityRide,
          tabBarIcon: ({ color, size }) => <Zap size={size} color={color} />,
        }}
      />
      <PassengerTab.Screen
        name="CarpoolSearch"
        component={CarpoolSearchScreen}
        options={{
          title: t.tabCarpool,
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
      <PassengerTab.Screen
        name="RideHistory"
        component={RideHistoryScreen}
        options={{
          title: t.tabMyTrips,
          tabBarIcon: ({ color, size }) => <Clock size={size} color={color} />,
        }}
      />
      <PassengerTab.Screen
        name="SafetyTab"
        component={SafetyScreen}
        options={{
          title: t.tabSafety,
          tabBarIcon: ({ color, size }) => <Shield size={size} color={color} />,
        }}
      />
      <PassengerTab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: t.tabProfile,
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </PassengerTab.Navigator>
  );
};

const DriverTabs: React.FC = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);

  return (
    <DriverTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.brand.navyAccent,
        tabBarInactiveTintColor: COLORS.slate[400],
        tabBarStyle: {
          backgroundColor: COLORS.slate[950],
          borderTopColor: COLORS.slate[800],
          height: 58 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
        },
      }}
    >
      <DriverTab.Screen
        name="DriverDashboard"
        component={DriverDashboardScreen}
        options={{
          title: t.footerCityRides,
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <DriverTab.Screen
        name="DriverIntercity"
        component={DriverIntercityScreen}
        options={{
          title: t.footerIntercityPool,
          tabBarIcon: ({ color, size }) => <Car size={size} color={color} />,
        }}
      />
      <DriverTab.Screen
        name="OfferRide"
        component={OfferRideScreen}
        options={{
          title: t.tabOfferCarpool,
          tabBarIcon: ({ color, size }) => <PlusCircle size={size} color={color} />,
        }}
      />
      <DriverTab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{
          title: t.tabEarnings,
          tabBarIcon: ({ color, size }) => <DollarSign size={size} color={color} />,
        }}
      />
    </DriverTab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  const { hasHydrated, isAuthenticated, role, token } = useAuthStore();

  if (!hasHydrated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#12141A',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={COLORS.brand.yellow} />
      </View>
    );
  }

  const initialRouteName: keyof RootStackParamList =
    isAuthenticated && token
      ? role === 'driver'
        ? 'DriverTabs'
        : role === 'admin'
          ? 'AdminDashboard'
          : 'PassengerTabs'
      : 'Landing';

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Landing" component={LandingScreen} />
        <Stack.Screen name="IntercityPool" component={CarpoolSearchScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Safety" component={SafetyScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="PassengerTabs" component={PassengerTabs} />
        <Stack.Screen name="DriverTabs" component={DriverTabs} />
        <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
