import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { t } from './src/i18n';
import type { Routes } from './src/nav';
import { AllocationForm } from './src/screens/AllocationForm';
import { EntryForm } from './src/screens/EntryForm';
import { Fabric } from './src/screens/Fabric';
import { FabricFilter } from './src/screens/FabricFilter';
import { FabricForm } from './src/screens/FabricForm';
import { Fabrics } from './src/screens/Fabrics';
import { Project } from './src/screens/Project';
import { ProjectForm } from './src/screens/ProjectForm';
import { Projects } from './src/screens/Projects';
import { Settings } from './src/screens/Settings';
import { SewingDays } from './src/screens/SewingDays';
import { AdjustFabric, Complete, ExpenseForm, SupplyForm, TimeForm } from './src/screens/smallForms';
import { Statistics } from './src/screens/Statistics';
import { load, useStore } from './src/store/store';
import { T } from './src/ui/basics';
import { DialogHost } from './src/ui/dialog';
import { Calendar, Chart, Layers, Shirt } from './src/ui/icons';
import { C } from './src/ui/theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<Routes>();

function Tabs() {
  useStore(s => s.data.settings.lang); // redraw the tab names when the language changes
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: C.madder, tabBarInactiveTintColor: C.soft, tabBarLabelPosition: 'below-icon', tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, ...(Platform.OS === 'web' ? { height: 62, paddingBottom: 6 } : null) }, tabBarLabelStyle: { fontSize: 11, fontWeight: '600' } }}>
      <Tab.Screen name="Projects" component={Projects} options={{ title: t('Projects'), tabBarIcon: p => <Shirt {...p} /> }} />
      <Tab.Screen name="Sewing Days" component={SewingDays} options={{ title: t('Craft Days'), tabBarIcon: p => <Calendar {...p} /> }} />
      <Tab.Screen name="Fabrics" component={Fabrics} options={{ title: t('Supplies|tab'), tabBarIcon: p => <Layers {...p} /> }} />
      <Tab.Screen name="Statistics" component={Statistics} options={{ title: t('Statistics'), tabBarIcon: p => <Chart {...p} /> }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const ready = useStore(s => s.ready), saveFailed = useStore(s => s.saveFailed);
  useEffect(() => { load(); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.tint }}>
      <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 460 : undefined, alignSelf: 'center', backgroundColor: C.bg }}>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          {ready ? (
            <NavigationContainer theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, primary: C.madder, text: C.ink, card: C.card, border: C.line } }} documentTitle={{ enabled: false }}>
              <Stack.Navigator screenOptions={{ headerShown: false }}>
                <Stack.Screen name="Tabs" component={Tabs} />
                <Stack.Screen name="Project" component={Project} />
                <Stack.Screen name="Fabric" component={Fabric} />
                <Stack.Group screenOptions={{ presentation: 'modal' }}>
                  <Stack.Screen name="ProjectForm" component={ProjectForm} />
                  <Stack.Screen name="FabricForm" component={FabricForm} />
                  <Stack.Screen name="EntryForm" component={EntryForm} />
                  <Stack.Screen name="AllocationForm" component={AllocationForm} />
                  <Stack.Screen name="ExpenseForm" component={ExpenseForm} />
                  <Stack.Screen name="SupplyForm" component={SupplyForm} />
                  <Stack.Screen name="TimeForm" component={TimeForm} />
                  <Stack.Screen name="Complete" component={Complete} />
                  <Stack.Screen name="AdjustFabric" component={AdjustFabric} />
                  <Stack.Screen name="FabricFilter" component={FabricFilter} />
                  <Stack.Screen name="Settings" component={Settings} />
                </Stack.Group>
              </Stack.Navigator>
            </NavigationContainer>
          ) : null}
          {saveFailed ? <View style={{ backgroundColor: C.danger, padding: 10 }}><T kind="small" color="#fff" style={{ textAlign: 'center' }}>{t('Your changes aren’t being saved on this device. They will be lost when you close this.')}</T></View> : null}
        </SafeAreaProvider>
        <DialogHost />
      </View>
    </View>
  );
}
