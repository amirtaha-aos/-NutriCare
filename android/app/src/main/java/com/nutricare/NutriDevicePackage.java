package com.nutricare;
import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.*;
import com.facebook.react.uimanager.ViewManager;
import java.util.*;
public class NutriDevicePackage implements ReactPackage {
 public List<NativeModule> createNativeModules(ReactApplicationContext context){return Arrays.<NativeModule>asList(new NutriDeviceModule(context),new PoseCoachModule(context));}
 public List<ViewManager> createViewManagers(ReactApplicationContext context){return Collections.emptyList();}
}
