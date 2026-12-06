import React, { useEffect, useState, useMemo } from 'react';
import { AppState, View, ActivityIndicator } from 'react-native';
import { format } from 'date-fns';
import { setSelectedDate } from '../store/slices/nutritionSlice';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { MainNavigator } from './MainNavigator';
import ChatScreen from '../screens/chat/ChatScreen';
import VoiceChatScreen from '../screens/chat/VoiceChatScreen';
import { useAppDispatch } from '../store/hooks';
import { getCurrentUser } from '../store/slices/authSlice';

import {Provider} from 'react-redux';
import {createAppStore} from '../store';
import AccessScreen from '../screens/access/AccessScreen';
import CareScreen from '../screens/care/CareScreen';
import {savedCareAccount,onCareSessionChange} from '../services/care.service';

const Stack = createStackNavigator();
const AdminWorkspace=()=> <CareScreen initialSection="overview"/>;

export const RootNavigator: React.FC = () => {
 const [account,setAccount]=useState<any>(undefined);
 const accountStore=useMemo(()=>createAppStore(),[account?.id]);
 useEffect(()=>{const refresh=()=>{savedCareAccount().then(setAccount).catch(()=>setAccount(null));};refresh();return onCareSessionChange(refresh);},[]);
 if(account===undefined)return <View style={{flex:1,justifyContent:'center'}}><ActivityIndicator/></View>;
 if(!account)return <AccessScreen/>;
 if(account.role==='clinician')return <NavigationContainer key={account.id}><Stack.Navigator screenOptions={{headerShown:false}}><Stack.Screen name="ClinicalWorkspace" component={AdminWorkspace}/></Stack.Navigator></NavigationContainer>;
 return <Provider key={account.id} store={accountStore}><PatientNavigator/></Provider>;
};
const PatientNavigator: React.FC = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(getCurrentUser());
    const refresh=()=>dispatch(setSelectedDate(format(new Date(),'yyyy-MM-dd')));
    refresh();
    const listener=AppState.addEventListener('change',state=>{if(state==='active')refresh()});
    const timer=setInterval(refresh,60000);
    return ()=>{listener.remove();clearInterval(timer)};
  }, [dispatch]);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Main" component={MainNavigator} />
        <Stack.Screen
          name="Chat"
          component={ChatScreen}
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="VoiceChat"
          component={VoiceChatScreen}
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
