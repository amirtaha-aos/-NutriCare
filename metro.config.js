const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const fs=require('fs');
const dependencies=fs.realpathSync(__dirname+'/node_modules');
const defaults=getDefaultConfig(__dirname);
module.exports=mergeConfig(defaults,{watchFolders:[dependencies],resolver:{sourceExts:[...defaults.resolver.sourceExts,'cjs'],nodeModulesPaths:[dependencies]}});
