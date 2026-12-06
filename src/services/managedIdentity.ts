import Auth0 from 'react-native-auth0';
import settings from './auth0.config.json';
export const auth=settings.domain&&settings.clientId?new Auth0({domain:settings.domain,clientId:settings.clientId}):null;
